import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../../../context/authContext";

const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(Number(amount) || 0);

const formatDate = (value) => value ? new Date(value).toLocaleDateString() : "—";
const formatTime = (value) => value ? new Date(value).toLocaleTimeString() : "—";
const formatPayDate = (value) => value
    ? new Date(value).toLocaleDateString(undefined, { timeZone: "UTC" })
    : "—";

const View = () => {
    const { id } = useParams();
    const { user } = useAuth();
    const [salaries, setSalaries] = useState(null);
    const [search, setSearch] = useState("");
    const [expandedId, setExpandedId] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [reversingId, setReversingId] = useState("");

    const fetchSalaries = useCallback(async () => {
        const endpoint = user?.role === "employee"
            ? "http://localhost:5000/api/salary/history/me"
            : `http://localhost:5000/api/salary/${id}`;
        try {
            const response = await axios.get(endpoint, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            setSalaries(response.data.salary || []);
            setErrorMessage("");
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not load salary history");
            setSalaries([]);
        }
    }, [id, user?.role]);

    useEffect(() => {
        fetchSalaries();
    }, [fetchSalaries]);

    const filteredSalaries = useMemo(() => {
        if (!salaries) return null;
        const query = search.trim().toLowerCase();
        if (!query) return salaries;
        return salaries.filter((salary) =>
            salary.employeeId?.employeeId?.toLowerCase().includes(query)
        );
    }, [salaries, search]);

    const reversePayment = async (salary) => {
        const reason = window.prompt("Enter the reason for reversing this payroll payment:");
        if (!reason?.trim()) return;
        if (!window.confirm(`Reverse payroll transaction ${salary.transactionReference}?`)) return;

        setReversingId(salary._id);
        setErrorMessage("");
        try {
            await axios.post(
                `http://localhost:5000/api/salary/${salary._id}/reverse`,
                { reason: reason.trim() },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            await fetchSalaries();
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not reverse payroll transaction");
        } finally {
            setReversingId("");
        }
    };

    return (
        <div className="w-full min-w-0 p-4 sm:p-5">
            <div className="text-center">
                <h2 className="text-2xl font-bold">Salary History</h2>
            </div>
            <div className="my-3 flex justify-stretch sm:justify-end">
                <input
                    type="search"
                    placeholder="Search by employee ID"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full min-w-0 rounded-md border border-gray-300 px-3 py-2 sm:w-auto"
                />
            </div>
            {errorMessage && (
                <p className="mb-3 rounded bg-red-50 p-3 text-red-700" role="alert">{errorMessage}</p>
            )}
            {filteredSalaries === null ? (
                <p>Loading salary history...</p>
            ) : filteredSalaries.length === 0 ? (
                <p className="rounded bg-white p-5 text-center text-gray-600">
                    No salary payments to display yet.
                </p>
            ) : (
                <div className="w-full min-w-0 overflow-x-auto rounded bg-white">
                <table className="w-full min-w-[1100px] text-left text-sm text-gray-600">
                    <thead className="border border-gray-200 bg-gray-50 text-xs uppercase text-gray-700">
                        <tr>
                            <th className="px-4 py-3">SNO</th>
                            <th className="px-4 py-3">EMP ID</th>
                            <th className="px-4 py-3">SALARY</th>
                            <th className="px-4 py-3">ALLOWANCE</th>
                            <th className="px-4 py-3">DEDUCTION</th>
                            <th className="px-4 py-3">TOTAL</th>
                            <th className="px-4 py-3">PAY DATE</th>
                            <th className="px-4 py-3">CREDITED DATE</th>
                            <th className="px-4 py-3">CREDITED TIME</th>
                            <th className="px-4 py-3">STATUS</th>
                            <th className="px-4 py-3">RECORD</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredSalaries.map((salary, index) => {
                            const isExpanded = expandedId === salary._id;
                            const status = salary.paymentStatus || "Legacy / unverified";
                            return (
                                <React.Fragment key={salary._id}>
                                    <tr className="border-b bg-white">
                                        <td className="px-4 py-3">{index + 1}</td>
                                        <td className="px-4 py-3">{salary.employeeId?.employeeId || "N/A"}</td>
                                        <td className="px-4 py-3">{formatCurrency(salary.basicSalary)}</td>
                                        <td className="px-4 py-3">{formatCurrency(salary.allowances)}</td>
                                        <td className="px-4 py-3">{formatCurrency(salary.deductions)}</td>
                                        <td className="px-4 py-3">{formatCurrency(salary.netSalary)}</td>
                                        <td className="px-4 py-3">{formatPayDate(salary.payDate)}</td>
                                        <td className="px-4 py-3">{formatDate(salary.creditedAt)}</td>
                                        <td className="px-4 py-3">{formatTime(salary.creditedAt)}</td>
                                        <td className="px-4 py-3">{status}</td>
                                        <td className="px-4 py-3">
                                            <button
                                                type="button"
                                                className="rounded border border-teal-600 px-3 py-1 text-xs font-medium text-teal-700 transition-colors hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                                                aria-expanded={isExpanded}
                                                onClick={() => setExpandedId(isExpanded ? "" : salary._id)}
                                            >
                                                {isExpanded ? "Hide details" : "View details"}
                                            </button>
                                        </td>
                                    </tr>
                                    {isExpanded && (
                                        <tr className="border-b bg-gray-50">
                                            <td colSpan="11" className="px-6 py-4">
                                                <dl className="grid gap-2 sm:grid-cols-2">
                                                    <dt className="font-semibold">Salary period</dt>
                                                    <dd>{salary.salaryPeriod || "Not recorded for this legacy entry"}</dd>
                                                    <dt className="font-semibold">Transaction reference</dt>
                                                    <dd>{salary.transactionReference || "Not recorded"}</dd>
                                                    <dt className="font-semibold">Payment status</dt>
                                                    <dd>{status}</dd>
                                                    {salary.paymentStatus === "Reversed" && (
                                                        <>
                                                            <dt className="font-semibold">Reversed on</dt>
                                                            <dd>{`${formatDate(salary.reversedAt)} ${formatTime(salary.reversedAt)}`}</dd>
                                                            <dt className="font-semibold">Reversal reference</dt>
                                                            <dd>{salary.reversalReference || "Not recorded"}</dd>
                                                            <dt className="font-semibold">Reversal reason</dt>
                                                            <dd>{salary.reversalReason}</dd>
                                                        </>
                                                    )}
                                                </dl>
                                                {user?.role === "admin" && salary.audit?.length > 0 && (
                                                    <section className="mt-4 border-t pt-3">
                                                        <h3 className="font-semibold">Payroll audit trail</h3>
                                                        <ul className="mt-2 space-y-3">
                                                            {salary.audit.map((entry) => (
                                                                <li key={entry._id} className="rounded border bg-white p-3">
                                                                    <p className="font-medium">
                                                                        {entry.action} by {entry.adminId?.name || "admin"} — {formatDate(entry.createdAt)} {formatTime(entry.createdAt)}
                                                                    </p>
                                                                    <p className="text-sm">{entry.reason}</p>
                                                                    {entry.before && (
                                                                        <p className="mt-1 text-xs text-gray-600">
                                                                            Before: {formatCurrency(entry.before.basicSalary)} basic,{" "}
                                                                            {formatCurrency(entry.before.allowances)} allowances,{" "}
                                                                            {formatCurrency(entry.before.deductions)} deductions
                                                                        </p>
                                                                    )}
                                                                    {entry.after && (
                                                                        <p className="text-xs text-gray-600">
                                                                            After: {formatCurrency(entry.after.basicSalary)} basic,{" "}
                                                                            {formatCurrency(entry.after.allowances)} allowances,{" "}
                                                                            {formatCurrency(entry.after.deductions)} deductions
                                                                        </p>
                                                                    )}
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </section>
                                                )}
                                                {user?.role === "admin" && salary.paymentStatus === "Credited" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => reversePayment(salary)}
                                                        disabled={reversingId === salary._id}
                                                        className="mt-4 rounded bg-red-600 px-3 py-2 text-white disabled:bg-gray-400"
                                                    >
                                                        {reversingId === salary._id ? "Reversing..." : "Reverse payment"}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                </table>
                </div>
            )}
        </div>
    );
};

export default View;
