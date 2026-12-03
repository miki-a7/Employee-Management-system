import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import AttendanceAudit from "../models/AttendanceAudit.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import {
    calculateLateMinutes,
    calculateWorkingHours,
    getAttendanceSettings,
    getLocalMinutes,
    getWeekday,
    getWorkDate,
    isScheduledWorkday,
    isValidDate,
    localDateTimeToUtc,
    snapshotAttendance,
    timeToMinutes,
} from "../services/attendanceService.js";
import { createNotification, notifyAdmins } from "../services/notificationService.js";

class AttendanceRequestError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const validTime = (value) => typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const validTimeZone = (value) => {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
        return true;
    } catch {
        return false;
    }
};

const getEmployeeForUser = async (userId) => {
    const employee = await Employee.findOne({ userId }).select("_id userId employeeId").populate("userId", "name");
    if (!employee) throw new AttendanceRequestError(404, "Employee record not found");
    return employee;
};

const getDateForRequest = async (value, timezone) => {
    if (value) {
        if (!isValidDate(value)) throw new AttendanceRequestError(400, "Provide a valid attendance date");
        return value;
    }
    return getWorkDate(new Date(), timezone);
};

const isLeaveDate = async (employee, workDate, session) => {
    const date = new Date(`${workDate}T00:00:00.000Z`);
    const userId = employee.userId?._id || employee.userId;
    let query = Leave.exists({
        employeeId: { $in: [employee._id, userId] },
        status: "Approved",
        startDate: { $lte: date },
        endDate: { $gte: date },
    });
    if (session) query = query.session(session);
    return query;
};

const getSummary = (rows, totalEmployees) => ({
    totalEmployees,
    presentToday: rows.filter((row) => row.status === "Present").length,
    absentToday: rows.filter((row) => row.status === "Absent").length,
    lateArrivals: rows.filter((row) => row.status === "Late").length,
    currentlyWorking: rows.filter((row) => row.clockIn && !row.clockOut).length,
    requiringReview: rows.filter((row) =>
        row.status === "Absent"
        || row.status === "Incomplete"
        || row.correctionRequest?.status === "Pending"
    ).length,
});

const getAdminAttendance = async (req, res) => {
    try {
        const settings = await getAttendanceSettings();
        const workDate = await getDateForRequest(req.query.date, settings.timezone);
        const employees = await Employee.find()
            .populate("userId", "name")
            .populate("department", "dep_name")
            .sort({ employeeId: 1 })
            .lean();
        const employeeIds = employees.map((employee) => employee._id);
        const userIds = employees.map((employee) => employee.userId?._id).filter(Boolean);
        const day = new Date(`${workDate}T00:00:00.000Z`);
        const [attendance, approvedLeaves] = await Promise.all([
            Attendance.find({ employeeId: { $in: employeeIds }, workDate }).lean(),
            Leave.find({
                employeeId: { $in: [...employeeIds, ...userIds] },
                status: "Approved",
                startDate: { $lte: day },
                endDate: { $gte: day },
            }).select("employeeId").lean(),
        ]);
        const attendanceByEmployee = new Map(attendance.map((record) => [String(record.employeeId), record]));
        const employeesByReference = new Map();
        for (const employee of employees) {
            employeesByReference.set(String(employee._id), employee);
            if (employee.userId?._id) employeesByReference.set(String(employee.userId._id), employee);
        }
        const onLeave = new Set(
            approvedLeaves
                .map((leave) => employeesByReference.get(String(leave.employeeId))?._id)
                .filter(Boolean)
                .map(String)
        );
        const today = getWorkDate(new Date(), settings.timezone);
        const minutesNow = getLocalMinutes(new Date(), settings.timezone);
        const clockInDeadline = timeToMinutes(settings.startTime) + settings.graceMinutes;

        const rows = employees.map((employee) => {
            const record = attendanceByEmployee.get(String(employee._id));
            let status = record?.status;
            if (!status) {
                if (onLeave.has(String(employee._id))) status = "On Leave";
                else if (!isScheduledWorkday(workDate, settings)) status = "Non-working day";
                else if (workDate > today) status = "Upcoming";
                else if (workDate === today && minutesNow < clockInDeadline) status = "Not Clocked In";
                else status = "Absent";
            }
            const clockIn = record?.clockIn || null;
            const clockOut = record?.clockOut || null;
            const workingHours = clockIn && !clockOut
                ? calculateWorkingHours(new Date(clockIn), new Date())
                : (record?.totalWorkingHours || 0);
            return {
                attendanceId: record?._id || null,
                employeeId: employee.employeeId,
                employeeRecordId: employee._id,
                employeeName: employee.userId?.name || "Unknown",
                department: employee.department?.dep_name || "Not assigned",
                departmentId: employee.department?._id || null,
                date: workDate,
                clockIn,
                clockOut,
                totalWorkingHours: Math.max(0, workingHours),
                lateMinutes: record?.lateMinutes || 0,
                status,
                correctionRequest: record?.correctionRequest || null,
            };
        });
        const summary = getSummary(rows, employees.length);
        const allowedStatuses = [
            "Present", "Absent", "Late", "Incomplete", "On Leave",
            "Not Clocked In", "Non-working day", "Upcoming",
        ];
        if (req.query.status && !allowedStatuses.includes(req.query.status)) {
            return res.status(400).json({ success: false, error: "Invalid attendance status filter" });
        }
        if (req.query.employeeId && !mongoose.isValidObjectId(req.query.employeeId)) {
            return res.status(400).json({ success: false, error: "Invalid employee filter" });
        }
        if (req.query.departmentId && !mongoose.isValidObjectId(req.query.departmentId)) {
            return res.status(400).json({ success: false, error: "Invalid department filter" });
        }
        const filteredRows = rows.filter((row) =>
            (!req.query.employeeId || String(row.employeeRecordId) === req.query.employeeId)
            && (!req.query.departmentId || String(row.departmentId) === req.query.departmentId)
            && (!req.query.status || row.status === req.query.status)
        );

        return res.status(200).json({
            success: true,
            date: workDate,
            timezone: settings.timezone,
            summary,
            records: filteredRows,
        });
    } catch (error) {
        if (error instanceof AttendanceRequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Get admin attendance error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load attendance monitoring data" });
    }
};

const getAttendanceSettingsForAdmin = async (req, res) => {
    try {
        const settings = await getAttendanceSettings();
        return res.status(200).json({ success: true, settings });
    } catch (error) {
        console.error("Get attendance settings error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load attendance settings" });
    }
};

const updateAttendanceSettings = async (req, res) => {
    const body = req.body || {};
    const { timezone, startTime, endTime, graceMinutes, workDays, holidays } = body;
    if (!validTimeZone(timezone) || !validTime(startTime) || !validTime(endTime)) {
        return res.status(400).json({ success: false, error: "Provide a valid timezone and shift times" });
    }
    if (!Number.isInteger(graceMinutes) || graceMinutes < 0 || graceMinutes > 240) {
        return res.status(400).json({ success: false, error: "Grace period must be between 0 and 240 minutes" });
    }
    if (
        timeToMinutes(endTime) <= timeToMinutes(startTime)
        || timeToMinutes(startTime) + graceMinutes >= 1440
        || timeToMinutes(endTime) + graceMinutes >= 1440
    ) {
        return res.status(400).json({ success: false, error: "Shift end and grace period must fit within the same workday" });
    }
    const validDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    if (!Array.isArray(workDays) || workDays.length === 0 || workDays.some((day) => !validDays.includes(day))) {
        return res.status(400).json({ success: false, error: "Select at least one valid workday" });
    }
    if (new Set(workDays).size !== workDays.length) {
        return res.status(400).json({ success: false, error: "Workdays must not contain duplicates" });
    }
    if (!Array.isArray(holidays) || holidays.length > 1000) {
        return res.status(400).json({ success: false, error: "Provide a valid holiday list" });
    }
    const uniqueHolidays = new Set();
    for (const holiday of holidays) {
        if (
            !holiday
            || !isValidDate(holiday.date)
            || typeof holiday.name !== "string"
            || !holiday.name.trim()
            || holiday.name.trim().length > 100
            || uniqueHolidays.has(holiday.date)
        ) {
            return res.status(400).json({ success: false, error: "Each holiday needs a unique valid date and a name up to 100 characters" });
        }
        uniqueHolidays.add(holiday.date);
    }

    try {
        const settings = await (await getAttendanceSettings()).set({
            timezone,
            startTime,
            endTime,
            graceMinutes,
            workDays,
            holidays: holidays.map((holiday) => ({ date: holiday.date, name: holiday.name.trim() })),
            updatedByAdminId: req.user._id,
            updatedAt: new Date(),
        }).save();
        return res.status(200).json({ success: true, settings });
    } catch (error) {
        console.error("Update attendance settings error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not save attendance settings" });
    }
};

const getEmployeeTodayAttendance = async (req, res) => {
    try {
        const [employee, settings] = await Promise.all([
            getEmployeeForUser(req.user._id),
            getAttendanceSettings(),
        ]);
        const now = new Date();
        const workDate = getWorkDate(now, settings.timezone);
        const [attendance, approvedLeave] = await Promise.all([
            Attendance.findOne({ employeeId: employee._id, workDate }),
            isLeaveDate(employee, workDate),
        ]);
        const scheduled = isScheduledWorkday(workDate, settings);
        const deadlinePassed = getLocalMinutes(now, settings.timezone)
            >= timeToMinutes(settings.startTime) + settings.graceMinutes;

        let status = "Not Clocked In";
        if (attendance?.status === "Incomplete") status = "Incomplete";
        else if (attendance?.clockOut) status = attendance.status === "Late" ? "Late" : "Completed";
        else if (attendance?.clockIn) status = "Currently Working";
        else if (approvedLeave) status = "On Leave";
        else if (!scheduled) status = "Non-working day";
        else if (deadlinePassed || attendance?.status === "Absent") status = "Absent";

        const canClockIn = scheduled && !approvedLeave && !attendance?.clockIn;
        const canClockOut = Boolean(attendance?.clockIn && !attendance?.clockOut);
        return res.status(200).json({
            success: true,
            date: workDate,
            timezone: settings.timezone,
            status,
            canClockIn,
            canClockOut,
            attendance,
            workingHours: attendance?.clockIn && !attendance?.clockOut
                ? calculateWorkingHours(attendance.clockIn, now)
                : (attendance?.totalWorkingHours || 0),
        });
    } catch (error) {
        if (error instanceof AttendanceRequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Get employee attendance error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load today's attendance" });
    }
};

const getEmployeeAttendanceHistory = async (req, res) => {
    const settings = await getAttendanceSettings().catch((error) => {
        console.error("Load attendance settings for history error:", error.name || "Error", error.code || "");
        return null;
    });
    if (!settings) {
        return res.status(500).json({ success: false, error: "Could not load attendance settings" });
    }
    const now = new Date();
    const defaultMonth = getWorkDate(now, settings.timezone).slice(0, 7);
    const month = req.query.month || defaultMonth;
    if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return res.status(400).json({ success: false, error: "Provide a valid month in YYYY-MM format" });
    }

    try {
        const employee = await getEmployeeForUser(req.user._id);
        const [year, monthNumber] = month.split("-").map(Number);
        const dayCount = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
        const nextMonth = monthNumber === 12
            ? `${year + 1}-01`
            : `${year}-${String(monthNumber + 1).padStart(2, "0")}`;
        const records = await Attendance.find({
            employeeId: employee._id,
            workDate: { $gte: `${month}-01`, $lt: `${nextMonth}-01` },
        }).sort({ workDate: -1 });
        const summary = {
            presentDays: records.filter((record) => ["Present", "Late"].includes(record.status)).length,
            lateArrivals: records.filter((record) => record.status === "Late").length,
            absentDays: records.filter((record) => record.status === "Absent").length,
            incompleteDays: records.filter((record) => record.status === "Incomplete").length,
            totalWorkingHours: Math.round((
                records.reduce((sum, record) => sum + (record.totalWorkingHours || 0), 0) + Number.EPSILON
            ) * 100) / 100,
            workdaysInMonth: Array.from({ length: dayCount }, (_, index) => {
                const date = `${month}-${String(index + 1).padStart(2, "0")}`;
                return isScheduledWorkday(date, settings);
            }).filter(Boolean).length,
        };
        return res.status(200).json({ success: true, month, timezone: settings.timezone, summary, records });
    } catch (error) {
        if (error instanceof AttendanceRequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Get employee attendance history error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load attendance history" });
    }
};

const clockIn = async (req, res) => {
    let session;
    try {
        const [employee, settings] = await Promise.all([
            getEmployeeForUser(req.user._id),
            getAttendanceSettings(),
        ]);
        const now = new Date();
        const workDate = getWorkDate(now, settings.timezone);
        if (!isScheduledWorkday(workDate, settings)) {
            return res.status(409).json({ success: false, error: "Attendance is not scheduled for today" });
        }
        const lateMinutes = calculateLateMinutes(now, settings);
        const status = lateMinutes > 0 ? "Late" : "Present";
        session = await mongoose.startSession();
        let savedAttendance;
        await session.withTransaction(async () => {
            if (await isLeaveDate(employee, workDate, session)) {
                throw new AttendanceRequestError(409, "You are on approved leave today");
            }
            let attendance = await Attendance.findOne({ employeeId: employee._id, workDate }).session(session);
            if (attendance?.clockIn) {
                throw new AttendanceRequestError(409, "You have already clocked in today");
            }
            const before = snapshotAttendance(attendance);
            if (!attendance) {
                attendance = new Attendance({ employeeId: employee._id, workDate });
            }
            attendance.clockIn = now;
            attendance.clockOut = undefined;
            attendance.status = status;
            attendance.lateMinutes = lateMinutes;
            attendance.totalWorkingHours = 0;
            attendance.updatedAt = now;
            if (!attendance.createdAt) attendance.createdAt = now;
            await attendance.save({ session });
            await new AttendanceAudit({
                attendanceId: attendance._id,
                employeeId: employee._id,
                actorUserId: req.user._id,
                actorRole: "employee",
                action: "clock_in",
                reason: lateMinutes > 0 ? `${lateMinutes} minutes after the configured grace period` : undefined,
                before,
                after: snapshotAttendance(attendance),
                createdAt: now,
            }).save({ session });

            await createNotification({
                userId: req.user._id,
                recipientRole: "employee",
                title: lateMinutes > 0 ? "Late attendance recorded" : "Clock-in recorded",
                message: lateMinutes > 0
                    ? `Your clock-in for ${workDate} was ${lateMinutes} minutes after the configured grace period.`
                    : `Your clock-in for ${workDate} was recorded successfully.`,
                category: lateMinutes > 0 ? "attendance_late" : "attendance_clock_in",
                attendanceId: attendance._id,
                link: "/employee-dashboard/attendance",
                dedupeKey: `attendance:${employee._id}:${workDate}:clock-in:employee`,
                createdAt: now,
            }, session);
            if (lateMinutes > 0) {
                await notifyAdmins({
                    title: "Employee clocked in late",
                    message: `${employee.userId?.name || "Employee"} (${employee.employeeId}) clocked in ${lateMinutes} minutes after the configured grace period on ${workDate}.`,
                    category: "attendance_late",
                    attendanceId: attendance._id,
                    link: `/admin-dashboard/attendance?date=${workDate}&employeeId=${employee._id}`,
                    dedupeKey: `attendance:${employee._id}:${workDate}:late`,
                }, session);
            }
            savedAttendance = attendance;
        });
        return res.status(201).json({ success: true, attendance: savedAttendance, status });
    } catch (error) {
        if (error instanceof AttendanceRequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        if (error.code === 11000) {
            return res.status(409).json({ success: false, error: "You have already clocked in today" });
        }
        console.error("Attendance clock-in error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not record clock-in" });
    } finally {
        if (session) await session.endSession();
    }
};

const clockOut = async (req, res) => {
    let session;
    try {
        const [employee, settings] = await Promise.all([
            getEmployeeForUser(req.user._id),
            getAttendanceSettings(),
        ]);
        const now = new Date();
        const workDate = getWorkDate(now, settings.timezone);
        session = await mongoose.startSession();
        let savedAttendance;
        await session.withTransaction(async () => {
            const attendance = await Attendance.findOne({ employeeId: employee._id, workDate }).session(session);
            if (!attendance || !attendance.clockIn) {
                throw new AttendanceRequestError(409, "Clock in before clocking out");
            }
            if (attendance.clockOut) {
                throw new AttendanceRequestError(409, "You have already clocked out today");
            }
            if (now.getTime() <= attendance.clockIn.getTime()) {
                throw new AttendanceRequestError(400, "Clock-out time must be after clock-in time");
            }
            const before = snapshotAttendance(attendance);
            attendance.clockOut = now;
            attendance.totalWorkingHours = calculateWorkingHours(attendance.clockIn, now);
            attendance.status = attendance.lateMinutes > 0 ? "Late" : "Present";
            attendance.updatedAt = now;
            await attendance.save({ session });
            await new AttendanceAudit({
                attendanceId: attendance._id,
                employeeId: employee._id,
                actorUserId: req.user._id,
                actorRole: "employee",
                action: "clock_out",
                before,
                after: snapshotAttendance(attendance),
                createdAt: now,
            }).save({ session });
            await createNotification({
                userId: req.user._id,
                recipientRole: "employee",
                title: "Clock-out recorded",
                message: `Your clock-out for ${workDate} was recorded. Total working time: ${attendance.totalWorkingHours} hours.`,
                category: "attendance_clock_out",
                attendanceId: attendance._id,
                link: "/employee-dashboard/attendance",
                dedupeKey: `attendance:${employee._id}:${workDate}:clock-out:employee`,
                createdAt: now,
            }, session);
            savedAttendance = attendance;
        });
        return res.status(200).json({ success: true, attendance: savedAttendance });
    } catch (error) {
        if (error instanceof AttendanceRequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Attendance clock-out error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not record clock-out" });
    } finally {
        if (session) await session.endSession();
    }
};

const requestAttendanceCorrection = async (req, res) => {
    const { id } = req.params;
    const body = req.body || {};
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, error: "Invalid attendance record" });
    }
    if (!reason || reason.length > 500) {
        return res.status(400).json({ success: false, error: "Provide a correction reason of 1 to 500 characters" });
    }
    const clockInTime = typeof body.clockInTime === "string" && body.clockInTime ? body.clockInTime : undefined;
    const clockOutTime = typeof body.clockOutTime === "string" && body.clockOutTime ? body.clockOutTime : undefined;
    if (!clockInTime && !clockOutTime) {
        return res.status(400).json({ success: false, error: "Provide a corrected clock-in or clock-out time" });
    }

    let session;
    try {
        const [employee, settings] = await Promise.all([
            getEmployeeForUser(req.user._id),
            getAttendanceSettings(),
        ]);
        session = await mongoose.startSession();
        let updatedAttendance;
        await session.withTransaction(async () => {
            const attendance = await Attendance.findOne({ _id: id, employeeId: employee._id }).session(session);
            if (!attendance) throw new AttendanceRequestError(404, "Attendance record not found");
            if (attendance.correctionRequest?.status === "Pending") {
                throw new AttendanceRequestError(409, "A correction request is already awaiting review");
            }

            const requestedClockIn = clockInTime
                ? localDateTimeToUtc(attendance.workDate, clockInTime, settings.timezone)
                : attendance.clockIn;
            const requestedClockOut = clockOutTime
                ? localDateTimeToUtc(attendance.workDate, clockOutTime, settings.timezone)
                : attendance.clockOut;
            if (!requestedClockIn) {
                throw new AttendanceRequestError(400, "A corrected clock-in time is required");
            }
            if (requestedClockOut && requestedClockOut <= requestedClockIn) {
                throw new AttendanceRequestError(400, "Clock-out must be later than clock-in");
            }
            if (requestedClockIn > new Date() || requestedClockOut > new Date()) {
                throw new AttendanceRequestError(400, "Correction times cannot be in the future");
            }

            const now = new Date();
            const before = snapshotAttendance(attendance);
            attendance.correctionRequest = {
                clockInTime: clockInTime || undefined,
                clockOutTime: clockOutTime || undefined,
                requestedClockIn: clockInTime ? requestedClockIn : undefined,
                requestedClockOut: clockOutTime ? requestedClockOut : undefined,
                reason,
                status: "Pending",
                requestedBy: req.user._id,
                requestedAt: now,
            };
            attendance.updatedAt = now;
            await attendance.save({ session });
            await new AttendanceAudit({
                attendanceId: attendance._id,
                employeeId: employee._id,
                actorUserId: req.user._id,
                actorRole: "employee",
                action: "correction_requested",
                reason,
                before,
                after: snapshotAttendance(attendance),
                createdAt: now,
            }).save({ session });
            await notifyAdmins({
                title: "Attendance correction requested",
                message: `${employee.userId?.name || "Employee"} (${employee.employeeId}) requested an attendance correction for ${attendance.workDate}: ${reason}`,
                category: "attendance_correction",
                attendanceId: attendance._id,
                link: `/admin-dashboard/attendance?date=${attendance.workDate}&employeeId=${employee._id}`,
                dedupeKey: `attendance:${employee._id}:${attendance.workDate}:correction:${now.getTime()}`,
            }, session);
            updatedAttendance = attendance;
        });
        return res.status(201).json({ success: true, attendance: updatedAttendance });
    } catch (error) {
        if (error instanceof AttendanceRequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Attendance correction request error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not submit attendance correction request" });
    } finally {
        if (session) await session.endSession();
    }
};

const reviewAttendanceCorrection = async (req, res) => {
    const { id } = req.params;
    const { decision } = req.body || {};
    const reviewNote = typeof req.body?.reviewNote === "string" ? req.body.reviewNote.trim().slice(0, 500) : "";
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, error: "Invalid attendance record" });
    }
    if (!["Approved", "Rejected"].includes(decision)) {
        return res.status(400).json({ success: false, error: "Decision must be Approved or Rejected" });
    }

    let session;
    try {
        const settings = await getAttendanceSettings();
        session = await mongoose.startSession();
        let reviewedAttendance;
        await session.withTransaction(async () => {
            const attendance = await Attendance.findById(id).session(session);
            if (!attendance) throw new AttendanceRequestError(404, "Attendance record not found");
            if (attendance.correctionRequest?.status !== "Pending") {
                throw new AttendanceRequestError(409, "There is no pending correction request");
            }
            const employee = await Employee.findById(attendance.employeeId).select("userId employeeId").session(session);
            if (!employee) throw new AttendanceRequestError(404, "Employee record not found");

            const now = new Date();
            const before = snapshotAttendance(attendance);
            if (decision === "Approved") {
                const correction = attendance.correctionRequest;
                const clockIn = correction.requestedClockIn || attendance.clockIn;
                const clockOut = correction.requestedClockOut || attendance.clockOut;
                if (!clockIn || (clockOut && clockOut <= clockIn)) {
                    throw new AttendanceRequestError(400, "The requested times are not a valid attendance interval");
                }
                attendance.clockIn = clockIn;
                attendance.clockOut = clockOut;
                attendance.lateMinutes = calculateLateMinutes(clockIn, settings);
                attendance.totalWorkingHours = clockOut ? calculateWorkingHours(clockIn, clockOut) : 0;
                if (clockOut) {
                    attendance.status = attendance.lateMinutes > 0 ? "Late" : "Present";
                } else {
                    const workDateNow = getWorkDate(now, settings.timezone);
                    const endDeadline = timeToMinutes(settings.endTime) + settings.graceMinutes;
                    const afterEnd = workDateNow > attendance.workDate
                        || (workDateNow === attendance.workDate && getLocalMinutes(now, settings.timezone) >= endDeadline);
                    attendance.status = afterEnd
                        ? "Incomplete"
                        : attendance.lateMinutes > 0 ? "Late" : "Present";
                }
            }
            attendance.correctionRequest.status = decision;
            attendance.correctionRequest.reviewedByAdminId = req.user._id;
            attendance.correctionRequest.reviewedAt = now;
            attendance.correctionRequest.reviewNote = reviewNote || undefined;
            attendance.updatedAt = now;
            await attendance.save({ session });
            await new AttendanceAudit({
                attendanceId: attendance._id,
                employeeId: employee._id,
                actorUserId: req.user._id,
                actorRole: "admin",
                action: decision === "Approved" ? "correction_approved" : "correction_rejected",
                reason: reviewNote || attendance.correctionRequest.reason,
                before,
                after: snapshotAttendance(attendance),
                createdAt: now,
            }).save({ session });
            await createNotification({
                userId: employee.userId,
                recipientRole: "employee",
                title: `Attendance correction ${decision.toLowerCase()}`,
                message: reviewNote
                    ? `Your attendance correction for ${attendance.workDate} was ${decision.toLowerCase()}: ${reviewNote}`
                    : `Your attendance correction for ${attendance.workDate} was ${decision.toLowerCase()}.`,
                category: "attendance_correction_result",
                attendanceId: attendance._id,
                link: "/employee-dashboard/attendance",
                dedupeKey: `attendance:${attendance._id}:correction-result:${attendance.correctionRequest.requestedAt.getTime()}`,
                createdAt: now,
            }, session);
            reviewedAttendance = attendance;
        });
        return res.status(200).json({ success: true, attendance: reviewedAttendance });
    } catch (error) {
        if (error instanceof AttendanceRequestError) {
            return res.status(error.status).json({ success: false, error: error.message });
        }
        console.error("Review attendance correction error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not review attendance correction" });
    } finally {
        if (session) await session.endSession();
    }
};

const getAttendanceAudit = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, error: "Invalid attendance record" });
    }
    try {
        const attendance = await Attendance.findById(req.params.id).select("_id");
        if (!attendance) {
            return res.status(404).json({ success: false, error: "Attendance record not found" });
        }
        const audit = await AttendanceAudit.find({ attendanceId: attendance._id })
            .populate("actorUserId", "name role")
            .sort({ createdAt: -1 });
        return res.status(200).json({ success: true, audit });
    } catch (error) {
        console.error("Get attendance audit error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load attendance audit trail" });
    }
};

export {
    clockIn,
    clockOut,
    getAttendanceAudit,
    getAdminAttendance,
    getAttendanceSettingsForAdmin,
    getEmployeeAttendanceHistory,
    getEmployeeTodayAttendance,
    requestAttendanceCorrection,
    reviewAttendanceCorrection,
    updateAttendanceSettings,
};
