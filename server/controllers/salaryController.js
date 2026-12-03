import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import Employee from "../models/Employee.js";
import Notification from "../models/Notification.js";
import PayrollAudit from "../models/PayrollAudit.js";
import Salary from "../models/Salary.js";
import User from "../models/User.js";

class RequestError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const isSalaryPeriod = (value) => typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

const parseAmount = (value) => {
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
};

const roundCurrency = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;

const calculateNetSalary = ({ basicSalary, allowances, deductions }) =>
    roundCurrency(basicSalary + allowances - deductions);

const getPeriodLabel = (period) => {
    const [year, month] = period.split("-").map(Number);
    return new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, 1)));
};

const getEmployeeSalary = async (employeeId, session) => {
    if (!mongoose.isValidObjectId(employeeId)) {
        throw new RequestError(400, "Select a valid employee");
    }

    const employee = await Employee.findById(employeeId)
        .select("employeeId userId Salary")
        .session(session);
    if (!employee) {
        throw new RequestError(404, "Employee not found");
    }

    const user = await User.findById(employee.userId).select("role").session(session);
    if (!user || user.role !== "employee") {
        throw new RequestError(400, "The selected employee does not have an employee account");
    }

    const latestSalary = await Salary.findOne({ employeeId: employee._id })
        .sort({ createdAt: -1, _id: -1 })
        .select("allowances deductions")
        .session(session);

    return {
        employee,
        user,
        amounts: {
            basicSalary: Number(employee.Salary),
            allowances: Number(latestSalary?.allowances || 0),
            deductions: Number(latestSalary?.deductions || 0),
        },
    };
};

const validateAmounts = (amounts) => {
    const basicSalary = parseAmount(amounts.basicSalary);
    const allowances = parseAmount(amounts.allowances);
    const deductions = parseAmount(amounts.deductions);
    if (basicSalary === null || basicSalary <= 0 || allowances === null || deductions === null) {
        throw new RequestError(400, "Enter valid salary amounts");
    }

    const normalized = { basicSalary, allowances, deductions };
    const netSalary = calculateNetSalary(normalized);
    if (netSalary <= 0) {
        throw new RequestError(400, "Net salary must be greater than zero");
    }
    return { ...normalized, netSalary };
};

const parsePayDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new RequestError(400, "Select a valid pay date");
    }
    const payDate = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(payDate.getTime()) || payDate.toISOString().slice(0, 10) !== value) {
        throw new RequestError(400, "Select a valid pay date");
    }
    return payDate;
};

const getPayrollPreview = async (req, res) => {
    try {
        const { employee, amounts } = await getEmployeeSalary(req.params.employeeId);
        return res.status(200).json({
            success: true,
            employee: {
                _id: employee._id,
                employeeId: employee.employeeId,
            },
            salary: amounts,
        });
    } catch (error) {
        if (error instanceof RequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Payroll preview error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load employee salary" });
    }
};

const checkPayroll = async (req, res) => {
    const { employeeId, salaryPeriod } = req.query;
    if (!mongoose.isValidObjectId(employeeId) || !isSalaryPeriod(salaryPeriod)) {
        return res.status(400).json({ success: false, error: "Select a valid employee and salary period" });
    }

    try {
        const existingPayment = await Salary.findOne({
            employeeId,
            salaryPeriod,
            paymentStatus: "Credited",
        }).select("_id transactionReference");
        return res.status(200).json({
            success: true,
            alreadyProcessed: Boolean(existingPayment),
            transactionReference: existingPayment?.transactionReference || null,
        });
    } catch (error) {
        console.error("Payroll duplicate check error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not check the selected payroll period" });
    }
};

const processPayroll = async (req, res) => {
    const { employeeId, salaryPeriod, payDate, salaryAdjustment } = req.body;
    if (!mongoose.isValidObjectId(employeeId) || !isSalaryPeriod(salaryPeriod)) {
        return res.status(400).json({ success: false, error: "Select a valid employee and salary period" });
    }

    let parsedPayDate;
    try {
        parsedPayDate = parsePayDate(payDate);
    } catch (error) {
        return res.status(error.status).json({ success: false, error: error.message });
    }

    const session = await mongoose.startSession();
    try {
        let payment;
        await session.withTransaction(async () => {
            const { employee, user, amounts: savedAmounts } = await getEmployeeSalary(employeeId, session);
            const duplicate = await Salary.exists({
                employeeId: employee._id,
                salaryPeriod,
                paymentStatus: "Credited",
            }).session(session);
            if (duplicate) {
                throw new RequestError(409, "Payroll has already been processed for this employee and period");
            }

            const originalAmounts = validateAmounts(savedAmounts);
            const finalAmounts = salaryAdjustment === true
                ? validateAmounts(req.body)
                : originalAmounts;
            const creditedAt = new Date();
            const transactionReference = `PAY-${randomUUID().toUpperCase()}`;
            const salary = new Salary({
                employeeId: employee._id,
                ...finalAmounts,
                payDate: parsedPayDate,
                salaryPeriod,
                creditedAt,
                processedByAdminId: req.user._id,
                transactionReference,
                paymentStatus: "Credited",
                createdAt: creditedAt,
                updatedAt: creditedAt,
            });
            await salary.save({ session });

            const periodLabel = getPeriodLabel(salaryPeriod);
            const formattedAmount = new Intl.NumberFormat("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            }).format(finalAmounts.netSalary);
            const reason = salaryAdjustment === true
                ? "Payroll processed with an authorized salary adjustment"
                : "Payroll processed";

            await new PayrollAudit({
                salaryId: salary._id,
                employeeId: employee._id,
                adminId: req.user._id,
                action: "processed",
                reason,
                before: originalAmounts,
                after: finalAmounts,
                createdAt: creditedAt,
            }).save({ session });

            await new Notification({
                userId: user._id,
                recipientRole: "employee",
                title: "Salary credited",
                salaryId: salary._id,
                message: `Your salary of ETB ${formattedAmount} for ${periodLabel} has been credited successfully.`,
                category: "salary_credited",
                link: `/employee-dashboard/salary/${user._id}`,
                createdAt: creditedAt,
            }).save({ session });

            payment = salary;
        });

        return res.status(201).json({ success: true, payment });
    } catch (error) {
        if (error instanceof RequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                error: "Payroll has already been processed for this employee and period",
            });
        }
        console.error("Payroll processing error:", error.name || "Error", error.code || "");
        if (error.codeName === "IllegalOperation" && /transaction/i.test(error.message)) {
            return res.status(503).json({
                success: false,
                error: "MongoDB transactions are unavailable; configure a replica set before processing payroll",
            });
        }
        return res.status(500).json({ success: false, error: "Payroll processing failed; no payment was recorded" });
    } finally {
        await session.endSession();
    }
};

const getEmployeeSalaryHistory = async (req, res) => {
    try {
        const employee = await Employee.findOne({ userId: req.user._id }).select("_id");
        if (!employee) {
            return res.status(404).json({ success: false, error: "Employee record not found" });
        }
        const salary = await Salary.find({ employeeId: employee._id })
            .select("employeeId basicSalary allowances deductions netSalary payDate salaryPeriod creditedAt transactionReference paymentStatus reversedAt reversalReason reversalReference createdAt")
            .populate("employeeId", "employeeId")
            .sort({ creditedAt: -1, createdAt: -1 });
        return res.status(200).json({ success: true, salary });
    } catch (error) {
        console.error("Employee salary history error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load salary history" });
    }
};

const getAdminSalaryHistory = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, error: "Invalid employee ID" });
    }

    try {
        let employee = await Employee.findById(id).select("_id");
        if (!employee) {
            employee = await Employee.findOne({ userId: id }).select("_id");
        }
        if (!employee) {
            return res.status(404).json({ success: false, error: "Employee not found" });
        }

        const salary = await Salary.find({ employeeId: employee._id })
            .populate({
                path: "employeeId",
                select: "employeeId userId",
                populate: { path: "userId", select: "name" },
            })
            .sort({ creditedAt: -1, createdAt: -1 });
        const auditRecords = salary.length
            ? await PayrollAudit.find({ salaryId: { $in: salary.map((payment) => payment._id) } })
                .populate("adminId", "name")
                .sort({ createdAt: -1 })
            : [];
        const auditBySalaryId = new Map();
        for (const audit of auditRecords) {
            const key = String(audit.salaryId);
            if (!auditBySalaryId.has(key)) auditBySalaryId.set(key, []);
            auditBySalaryId.get(key).push(audit);
        }
        const salaryWithAudit = salary.map((payment) => ({
            ...payment.toObject(),
            audit: auditBySalaryId.get(String(payment._id)) || [],
        }));
        return res.status(200).json({ success: true, salary: salaryWithAudit });
    } catch (error) {
        console.error("Admin salary history error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load salary history" });
    }
};

const reversePayroll = async (req, res) => {
    const { id } = req.params;
    const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, error: "Invalid payroll transaction" });
    }
    if (!reason || reason.length > 500) {
        return res.status(400).json({ success: false, error: "Provide a reversal reason of 1 to 500 characters" });
    }

    const session = await mongoose.startSession();
    try {
        let reversedSalary;
        await session.withTransaction(async () => {
            const salary = await Salary.findById(id).session(session);
            if (!salary) {
                throw new RequestError(404, "Payroll transaction not found");
            }
            if (salary.paymentStatus !== "Credited") {
                throw new RequestError(409, "Only credited payroll transactions can be reversed");
            }

            const employee = await Employee.findById(salary.employeeId).select("userId").session(session);
            if (!employee) {
                throw new RequestError(404, "Employee record not found");
            }

            const reversedAt = new Date();
            const reversalReference = `REV-${randomUUID().toUpperCase()}`;
            salary.paymentStatus = "Reversed";
            salary.reversedAt = reversedAt;
            salary.reversedByAdminId = req.user._id;
            salary.reversalReason = reason;
            salary.reversalReference = reversalReference;
            salary.updatedAt = reversedAt;
            await salary.save({ session });

            const amounts = {
                basicSalary: salary.basicSalary,
                allowances: salary.allowances || 0,
                deductions: salary.deductions || 0,
                netSalary: salary.netSalary,
            };
            await new PayrollAudit({
                salaryId: salary._id,
                employeeId: salary.employeeId,
                adminId: req.user._id,
                action: "reversed",
                reason,
                before: amounts,
                after: amounts,
                createdAt: reversedAt,
            }).save({ session });

            const periodLabel = getPeriodLabel(salary.salaryPeriod);
            const formattedAmount = new Intl.NumberFormat("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            }).format(salary.netSalary);
            await new Notification({
                userId: employee.userId,
                recipientRole: "employee",
                title: "Payroll payment reversed",
                salaryId: salary._id,
                message: `Your ETB ${formattedAmount} payroll for ${periodLabel} was reversed. Reason: ${reason}`,
                category: "salary_reversed",
                link: `/employee-dashboard/salary/${employee.userId}`,
                createdAt: reversedAt,
            }).save({ session });

            reversedSalary = salary;
        });

        return res.status(200).json({ success: true, payment: reversedSalary });
    } catch (error) {
        if (error instanceof RequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Payroll reversal error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Payroll reversal failed; no changes were recorded" });
    } finally {
        await session.endSession();
    }
};

export {
    checkPayroll,
    getAdminSalaryHistory,
    getEmployeeSalaryHistory,
    getPayrollPreview,
    processPayroll,
    reversePayroll,
};
