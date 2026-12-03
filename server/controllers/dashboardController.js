import Department from "../models/Department.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import Salary from "../models/Salary.js";

export const getDashboardSummary = async (req, res) => {
    try {
        const now = new Date();
        const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

        const [
            totalEmployees,
            totalDepartments,
            leaveApplied,
            leaveApproved,
            leavePending,
            leaveRejected,
            monthlySalaryResult,
        ] = await Promise.all([
            Employee.countDocuments(),
            Department.countDocuments(),
            Leave.countDocuments(),
            Leave.countDocuments({ status: "Approved" }),
            Leave.countDocuments({ status: "Pending" }),
            Leave.countDocuments({ status: "Rejected" }),
            Salary.aggregate([
                { $match: { payDate: { $gte: monthStart, $lt: nextMonthStart } } },
                { $group: { _id: null, total: { $sum: { $ifNull: ["$netSalary", 0] } } } },
            ]),
        ]);

        return res.status(200).json({
            success: true,
            summary: {
                totalEmployees,
                totalDepartments,
                monthlySalary: monthlySalaryResult[0]?.total || 0,
                leaveApplied,
                leaveApproved,
                leavePending,
                leaveRejected,
            },
        });
    } catch (error) {
        console.error("Get dashboard summary error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Failed to fetch dashboard summary" });
    }
};
