import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { fetchdepartments } from "../../../utils/EmployeeHelper";

const currentPeriod = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(Number(amount) || 0);

const Add = () => {
    const [salary, setSalary] = useState({
        employeeId: "",
        basicSalary: "",
        allowances: "0",
        deductions: "0",
        salaryPeriod: currentPeriod(),
        payDate: "",
    });
    const [allEmployees, setAllEmployees] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [departmentFilter, setDepartmentFilter] = useState("");
    const [salaryAdjustment, setSalaryAdjustment] = useState(false);
    const [savedAmounts, setSavedAmounts] = useState({ basicSalary: "", allowances: "0", deductions: "0" });
    const [previewStatus, setPreviewStatus] = useState("idle");
    const [duplicateStatus, setDuplicateStatus] = useState("idle");
    const [loadingEmployees, setLoadingEmployees] = useState(true);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const token = localStorage.getItem("token");
    const requestConfig = useMemo(() => ({
        headers: { Authorization: `Bearer ${token}` },
    }), [token]);
    const employees = useMemo(() => allEmployees.filter((employee) => {
        if (!departmentFilter) return true;
        const employeeDepartmentId = employee.department?._id || employee.department;
        return employeeDepartmentId === departmentFilter;
    }), [allEmployees, departmentFilter]);

    useEffect(() => {
        let cancelled = false;
        const loadFormData = async () => {
            try {
                const [departmentData, employeeResponse] = await Promise.all([
                    fetchdepartments(),
                    axios.get("http://localhost:5000/api/employee", requestConfig),
                ]);
                if (!cancelled) {
                    setDepartments(departmentData || []);
                    setAllEmployees(employeeResponse.data.employees || []);
                }
            } catch (error) {
                if (!cancelled) {
                    setErrorMessage(error.response?.data?.error || "Could not load employees and departments");
                }
            } finally {
                if (!cancelled) setLoadingEmployees(false);
            }
        };
        loadFormData();
        return () => { cancelled = true; };
    }, [requestConfig]);

    useEffect(() => {
        if (!salary.employeeId) {
            setDuplicateStatus("idle");
            setPreviewStatus("idle");
            setLoadingPreview(false);
            return undefined;
        }

        let cancelled = false;
        setPreviewStatus("loading");
        setLoadingPreview(true);
        setErrorMessage("");
        axios.get(`http://localhost:5000/api/salary/payroll/employee/${salary.employeeId}`, requestConfig)
            .then((response) => {
                if (!cancelled) {
                    const amounts = {
                        basicSalary: String(response.data.salary.basicSalary),
                        allowances: String(response.data.salary.allowances),
                        deductions: String(response.data.salary.deductions),
                    };
                    setSavedAmounts(amounts);
                    setSalary((current) => ({
                        ...current,
                        ...amounts,
                    }));
                    setSalaryAdjustment(false);
                    setPreviewStatus("ready");
                }
            })
            .catch((error) => {
                if (!cancelled) {
                    setPreviewStatus("error");
                    setErrorMessage(error.response?.data?.error || "Could not load the employee's saved salary");
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingPreview(false);
            });
        return () => { cancelled = true; };
    }, [salary.employeeId, requestConfig]);

    useEffect(() => {
        if (!salary.employeeId || !salary.salaryPeriod) {
            setDuplicateStatus("idle");
            return undefined;
        }

        let cancelled = false;
        setDuplicateStatus("checking");
        axios.get("http://localhost:5000/api/salary/payroll/check", {
            ...requestConfig,
            params: { employeeId: salary.employeeId, salaryPeriod: salary.salaryPeriod },
        })
            .then((response) => {
                if (!cancelled) {
                    setDuplicateStatus(response.data.alreadyProcessed ? "duplicate" : "available");
                }
            })
            .catch((error) => {
                if (!cancelled) {
                    setDuplicateStatus("error");
                    setErrorMessage(error.response?.data?.error || "Could not check for an existing payroll payment");
                }
            });
        return () => { cancelled = true; };
    }, [salary.employeeId, salary.salaryPeriod, requestConfig]);

    const netSalary = Math.round((
        (Number(salary.basicSalary) || 0) +
        (Number(salary.allowances) || 0) -
        (Number(salary.deductions) || 0) +
        Number.EPSILON
    ) * 100) / 100;

    const handleChange = (event) => {
        const { name, value } = event.target;
        setSalary((current) => ({ ...current, [name]: value }));
        setErrorMessage("");
        setSuccessMessage("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setErrorMessage("");
        setSuccessMessage("");

        if (!salary.employeeId || !salary.salaryPeriod || !salary.payDate) {
            setErrorMessage("Select an employee, salary period, and pay date.");
            return;
        }
        if (duplicateStatus === "duplicate") {
            setErrorMessage("A completed payroll payment already exists for this employee and period.");
            return;
        }
        if (duplicateStatus !== "available") {
            setErrorMessage("Wait for the duplicate-payment check to finish before processing.");
            return;
        }
        if (previewStatus !== "ready") {
            setErrorMessage("Wait for the employee's saved salary to load before processing.");
            return;
        }

        const selectedEmployee = allEmployees.find((employee) => employee._id === salary.employeeId);
        const employeeName = selectedEmployee?.userId?.name || selectedEmployee?.name || "the selected employee";
        const [year, month] = salary.salaryPeriod.split("-");
        const periodLabel = new Intl.DateTimeFormat("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        }).format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
        const confirmed = window.confirm(
            `Process payroll for ${employeeName} for ${periodLabel}?\n\nNet salary: ${formatCurrency(netSalary)}`
        );
        if (!confirmed) return;

        setLoading(true);
        try {
            const response = await axios.post("http://localhost:5000/api/salary/process", {
                employeeId: salary.employeeId,
                salaryPeriod: salary.salaryPeriod,
                payDate: salary.payDate,
                salaryAdjustment,
                basicSalary: salary.basicSalary,
                allowances: salary.allowances,
                deductions: salary.deductions,
            }, requestConfig);
            setDuplicateStatus("completed");
            setSuccessMessage(
                `Payroll credited successfully. Transaction reference: ${response.data.payment.transactionReference}`
            );
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Payroll processing failed");
            if (error.response?.status === 409) setDuplicateStatus("duplicate");
        } finally {
            setLoading(false);
        }
    };

    const getEmployeeName = (employee) =>
        employee.userId?.name || employee.name || `Employee ${employee.employeeId}`;

    return (
        <div className="mx-auto mt-5 w-full max-w-4xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8">
            <h2 className="mb-2 text-xl font-bold sm:text-2xl">Process Payroll</h2>
            <p className="text-sm text-gray-600 mb-6">
                Saved employee salary and the latest saved allowances and deductions are loaded automatically.
            </p>

            {errorMessage && (
                <p className="mb-4 rounded bg-red-50 p-3 text-red-700" role="alert">{errorMessage}</p>
            )}
            {successMessage && (
                <p className="mb-4 rounded bg-green-50 p-3 text-green-700" role="status">{successMessage}</p>
            )}

            {loadingEmployees ? (
                <p>Loading employees...</p>
            ) : (
                <form onSubmit={handleSubmit}>
                    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="min-w-0">
                            <label className="block text-sm font-medium text-gray-700" htmlFor="departmentFilter">
                                Department filter
                            </label>
                            <select
                                id="departmentFilter"
                                value={departmentFilter}
                                onChange={(event) => setDepartmentFilter(event.target.value)}
                                className="mt-1 block w-full min-w-0 rounded-md border border-gray-300 p-2"
                            >
                                <option value="">All departments</option>
                                {departments.map((department) => (
                                    <option key={department._id} value={department._id}>{department.dep_name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="min-w-0">
                            <label className="block text-sm font-medium text-gray-700" htmlFor="employeeId">
                                Employee *
                            </label>
                            <select
                                id="employeeId"
                                name="employeeId"
                                value={salary.employeeId}
                                onChange={handleChange}
                                required
                                className="mt-1 block w-full min-w-0 rounded-md border border-gray-300 p-2"
                            >
                                <option value="">Select employee</option>
                                {employees.map((employee) => (
                                    <option key={employee._id} value={employee._id}>
                                        {getEmployeeName(employee)} — {employee.employeeId}
                                    </option>
                                ))}
                            </select>
                            {employees.length === 0 && <p className="mt-1 text-sm text-gray-500">No employees found.</p>}
                        </div>

                        <div className="min-w-0">
                            <label className="block text-sm font-medium text-gray-700" htmlFor="salaryPeriod">
                                Salary period *
                            </label>
                            <input
                                id="salaryPeriod"
                                type="month"
                                name="salaryPeriod"
                                value={salary.salaryPeriod}
                                onChange={handleChange}
                                required
                                className="mt-1 block w-full min-w-0 rounded-md border border-gray-300 p-2"
                            />
                        </div>

                        <div className="min-w-0">
                            <label className="block text-sm font-medium text-gray-700" htmlFor="payDate">
                                Pay date *
                            </label>
                            <input
                                id="payDate"
                                type="date"
                                name="payDate"
                                value={salary.payDate}
                                onChange={handleChange}
                                required
                                className="mt-1 block w-full min-w-0 rounded-md border border-gray-300 p-2"
                            />
                        </div>

                        {[
                            ["basicSalary", "Basic salary"],
                            ["allowances", "Allowances"],
                            ["deductions", "Deductions"],
                        ].map(([name, label]) => (
                            <div key={name} className="min-w-0">
                                <label className="block text-sm font-medium text-gray-700" htmlFor={name}>{label}</label>
                                <input
                                    id={name}
                                    type="number"
                                    name={name}
                                    value={salary[name]}
                                    onChange={handleChange}
                                    min={name === "basicSalary" ? "0.01" : "0"}
                                    step="0.01"
                                    readOnly={!salaryAdjustment}
                                    className={`mt-1 block w-full min-w-0 rounded-md border border-gray-300 p-2 ${salaryAdjustment ? "" : "bg-gray-100"}`}
                                />
                            </div>
                        ))}
                    </div>

                    <label className="mt-4 flex items-center gap-2 text-sm text-gray-700">
                        <input
                            type="checkbox"
                            checked={salaryAdjustment}
                            onChange={(event) => {
                                const isAdjustment = event.target.checked;
                                setSalaryAdjustment(isAdjustment);
                                if (!isAdjustment) {
                                    setSalary((current) => ({ ...current, ...savedAmounts }));
                                }
                            }}
                        />
                        Adjust salary amounts for this payroll (admin action; recorded in the audit trail)
                    </label>

                    <div className="mt-5 rounded-md bg-gray-50 p-4">
                        <h3 className="font-semibold text-gray-800">Salary summary</h3>
                        <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                            <dt>Basic salary</dt><dd>{formatCurrency(salary.basicSalary)}</dd>
                            <dt>Allowances</dt><dd>+ {formatCurrency(salary.allowances)}</dd>
                            <dt>Deductions</dt><dd>- {formatCurrency(salary.deductions)}</dd>
                            <dt className="font-bold">Net salary</dt>
                            <dd className="font-bold">{formatCurrency(netSalary)}</dd>
                        </dl>
                    </div>

                    {duplicateStatus === "duplicate" && (
                        <p className="mt-4 text-sm text-red-700" role="alert">
                            A completed payment already exists for this employee and salary period.
                        </p>
                    )}
                    {duplicateStatus === "checking" && <p className="mt-3 text-sm text-gray-600">Checking for a previous payment...</p>}

                    <button
                        type="submit"
                        disabled={loading || loadingPreview || previewStatus !== "ready" || duplicateStatus !== "available"}
                        className="w-full mt-6 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-md disabled:bg-gray-400"
                    >
                        {loading ? "Processing payroll..." : "Process Payroll"}
                    </button>
                </form>
            )}
        </div>
    );
};

export default Add;
