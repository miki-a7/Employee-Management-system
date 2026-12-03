 import mongoose from "mongoose";
 import Leave from "../models/Leave.js";
import Employee from "../models/Employee.js";
 import { createNotification } from "../services/notificationService.js";

 class LeaveStatusError extends Error {
     constructor(status, message) {
         super(message);
         this.status = status;
     }
 }

export const addLeave = async (req, res) => {
    try {
        const { leaveType, startDate, endDate, reason } = req.body;
        const employee = await Employee.findOne({ userId: req.user._id });
        if (!employee) {
            return res.status(404).json({ success: false, error: "Employee record not found" });
        }

        const newLeave = new Leave({
            employeeId: employee._id,
            leaveType,
            startDate,
            endDate,
            reason
        });

        await newLeave.save();
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("Add leave error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "leave add server error" });
    }
};

export const getAllLeaves = async (req, res) => {
    try {
        const leaves = await Leave.find().sort({ appliedAt: -1 }).lean();
        const linkedIds = leaves.map((leave) => leave.employeeId);
        const employees = await Employee.find({
            $or: [
                { _id: { $in: linkedIds } },
                { userId: { $in: linkedIds } },
            ],
        })
            .populate("userId", "name profileImage")
            .populate("department", "dep_name")
            .lean();

        const employeesById = new Map(employees.map((employee) => [String(employee._id), employee]));
        const employeesByUserId = new Map(employees.map((employee) => [String(employee.userId?._id), employee]));
        const populatedLeaves = leaves.map((leave) => ({
            ...leave,
            employeeId: employeesById.get(String(leave.employeeId))
                || employeesByUserId.get(String(leave.employeeId))
                || null,
        }));

        return res.status(200).json({ success: true, leaves: populatedLeaves });
    } catch (error) {
        console.error("Get all leaves error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Failed to fetch leaves" });
    }
};

export const getLeaves = async (req, res) => {
    try {
        const { id } = req.params;
        let employee;
        if (req.user.role === "admin") {
            employee = await Employee.findOne({ $or: [{ _id: id }, { userId: id }] });
        } else {
            employee = await Employee.findOne({ userId: req.user._id });
        }
        if (!employee) {
            return res.status(404).json({ success: false, error: "Employee record not found" });
        }

        const leaves = await Leave.find({
            employeeId: { $in: [employee._id, employee.userId] },
        }).sort({ appliedAt: -1 });
        return res.status(200).json({ success: true, leaves });
    } catch (error) {
        console.error("Get leaves error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Failed to fetch leaves" });
    }
};

export const updateLeaveStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body || {};
    if (!["Approved", "Rejected"].includes(status)) {
        return res.status(400).json({ success: false, error: "Invalid leave status" });
    }

    let session;
    try {
        session = await mongoose.startSession();
        let updatedLeave;
        await session.withTransaction(async () => {
            const leave = await Leave.findOne({ _id: id, status: "Pending" }).session(session);
            if (!leave) {
                const existingLeave = await Leave.exists({ _id: id }).session(session);
                throw new LeaveStatusError(
                    existingLeave ? 409 : 404,
                    existingLeave ? "Only pending leave requests can be updated" : "Leave request not found"
                );
            }

            leave.status = status;
            leave.updatedAt = new Date();
            await leave.save({ session });

            const employee = await Employee.findOne({
                $or: [{ _id: leave.employeeId }, { userId: leave.employeeId }],
            }).select("userId employeeId").session(session);
            if (employee?.userId) {
                await createNotification({
                    userId: employee.userId,
                    recipientRole: "employee",
                    title: `Leave request ${status.toLowerCase()}`,
                    message: `Your ${leave.leaveType} request from ${new Date(leave.startDate).toLocaleDateString()} to ${new Date(leave.endDate).toLocaleDateString()} was ${status.toLowerCase()}.`,
                    category: "leave_status",
                    link: "/employee-dashboard/leaves",
                    dedupeKey: `leave:${leave._id}:status:${status}`,
                    createdAt: leave.updatedAt,
                }, session);
            }
            updatedLeave = leave;
        });
        return res.status(200).json({ success: true, leave: updatedLeave });
    } catch (error) {
        if (error instanceof LeaveStatusError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Update leave status error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Failed to update leave status" });
    } finally {
        if (session) await session.endSession();
    }
};

 