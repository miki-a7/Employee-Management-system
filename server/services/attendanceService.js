import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import AttendanceAudit from "../models/AttendanceAudit.js";
import AttendanceSettings from "../models/AttendanceSettings.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import { createNotification, notifyAdmins } from "./notificationService.js";

const DEFAULT_ATTENDANCE_SETTINGS = {
    key: "default",
    timezone: "Africa/Addis_Ababa",
    startTime: "09:00",
    endTime: "17:00",
    graceMinutes: 15,
    workDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    holidays: [],
};

const getAttendanceSettings = async (session) => {
    let query = AttendanceSettings.findOneAndUpdate(
        { key: "default" },
        { $setOnInsert: DEFAULT_ATTENDANCE_SETTINGS },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    if (session) query = query.session(session);
    return query;
};

const getZonedParts = (date, timezone) => {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).formatToParts(date);
    return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
};

const getWorkDate = (date, timezone) => {
    const parts = getZonedParts(date, timezone);
    return `${parts.year}-${parts.month}-${parts.day}`;
};

const getWeekday = (workDate) => {
    const [year, month, day] = workDate.split("-").map(Number);
    return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" })
        .format(new Date(Date.UTC(year, month - 1, day)));
};

const getLocalMinutes = (date, timezone) => {
    const parts = getZonedParts(date, timezone);
    return Number(parts.hour) * 60 + Number(parts.minute);
};

const timeToMinutes = (value) => {
    const [hour, minute] = value.split(":").map(Number);
    return hour * 60 + minute;
};

const isScheduledWorkday = (workDate, settings) =>
    settings.workDays.includes(getWeekday(workDate))
    && !settings.holidays.some((holiday) => holiday.date === workDate);

const isValidDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const localDateTimeToUtc = (workDate, localTime, timezone) => {
    if (!isValidDate(workDate) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(localTime || "")) {
        throw new Error("Provide a valid local date and time");
    }

    const [year, month, day] = workDate.split("-").map(Number);
    const [hour, minute] = localTime.split(":").map(Number);
    const target = Date.UTC(year, month - 1, day, hour, minute);
    let candidate = target;
    for (let attempt = 0; attempt < 4; attempt += 1) {
        const parts = getZonedParts(new Date(candidate), timezone);
        const represented = Date.UTC(
            Number(parts.year),
            Number(parts.month) - 1,
            Number(parts.day),
            Number(parts.hour),
            Number(parts.minute)
        );
        const difference = target - represented;
        candidate += difference;
        if (difference === 0) break;
    }

    const verified = getZonedParts(new Date(candidate), timezone);
    if (
        Number(verified.year) !== year
        || Number(verified.month) !== month
        || Number(verified.day) !== day
        || Number(verified.hour) !== hour
        || Number(verified.minute) !== minute
    ) {
        throw new Error("The requested local time does not exist in the configured timezone");
    }
    return new Date(candidate);
};

const getApprovedLeave = async (employee, workDate, session) => {
    const date = new Date(`${workDate}T00:00:00.000Z`);
    const userId = employee.userId?._id || employee.userId;
    let query = Leave.findOne({
        employeeId: { $in: [employee._id, userId] },
        status: "Approved",
        startDate: { $lte: date },
        endDate: { $gte: date },
    });
    if (session) query = query.session(session);
    return query;
};

const calculateLateMinutes = (clockIn, settings) => {
    const scheduledDeadline = timeToMinutes(settings.startTime) + settings.graceMinutes;
    const actualMinutes = getLocalMinutes(clockIn, settings.timezone);
    return actualMinutes > scheduledDeadline ? actualMinutes - scheduledDeadline : 0;
};

const calculateWorkingHours = (clockIn, clockOut) =>
    Math.round(((clockOut.getTime() - clockIn.getTime()) / 3_600_000 + Number.EPSILON) * 100) / 100;

const snapshotAttendance = (attendance) => attendance ? {
    clockIn: attendance.clockIn,
    clockOut: attendance.clockOut,
    status: attendance.status,
    lateMinutes: attendance.lateMinutes,
    totalWorkingHours: attendance.totalWorkingHours,
} : undefined;

const runAttendanceAlertSweep = async (now = new Date()) => {
    const settings = await getAttendanceSettings();
    const workDate = getWorkDate(now, settings.timezone);
    if (!isScheduledWorkday(workDate, settings)) return { absent: 0, incomplete: 0 };

    const currentMinutes = getLocalMinutes(now, settings.timezone);
    const absenceDeadline = timeToMinutes(settings.startTime) + settings.graceMinutes;
    const incompleteDeadline = timeToMinutes(settings.endTime) + settings.graceMinutes;
    const shouldMarkAbsent = currentMinutes >= absenceDeadline;
    const shouldMarkIncomplete = currentMinutes >= incompleteDeadline;
    if (!shouldMarkAbsent && !shouldMarkIncomplete) return { absent: 0, incomplete: 0 };

    const employees = await Employee.find()
        .select("_id userId employeeId")
        .populate("userId", "name");
    let absentCount = 0;
    let incompleteCount = 0;

    for (const employee of employees) {
        const employeeUserId = employee.userId?._id || employee.userId;
        const session = await mongoose.startSession();
        try {
            await session.withTransaction(async () => {
                const approvedLeave = await getApprovedLeave(employee, workDate, session);
                let attendance = await Attendance.findOne({ employeeId: employee._id, workDate }).session(session);
                if (!attendance && shouldMarkAbsent && !approvedLeave) {
                    attendance = new Attendance({
                        employeeId: employee._id,
                        workDate,
                        status: "Absent",
                        createdAt: now,
                        updatedAt: now,
                    });
                    await attendance.save({ session });
                    await new AttendanceAudit({
                        attendanceId: attendance._id,
                        employeeId: employee._id,
                        actorRole: "system",
                        action: "absent_marked",
                        reason: "No clock-in was recorded before the configured attendance deadline",
                        after: snapshotAttendance(attendance),
                        createdAt: now,
                    }).save({ session });

                    const adminLink = `/admin-dashboard/attendance?date=${workDate}&employeeId=${employee._id}`;
                    await createNotification({
                        userId: employeeUserId,
                        recipientRole: "employee",
                        title: "Attendance marked absent",
                        message: `No clock-in was recorded for ${workDate} by the configured deadline.`,
                        category: "attendance_absent",
                        attendanceId: attendance._id,
                        link: "/employee-dashboard/attendance",
                        dedupeKey: `attendance:${employee._id}:${workDate}:absent:employee`,
                        createdAt: now,
                    }, session);
                    await notifyAdmins({
                        title: "Employee has not clocked in",
                        message: `${employee.userId?.name || "Employee"} (${employee.employeeId}) has no clock-in for ${workDate} after the configured grace period.`,
                        category: "attendance_absent",
                        attendanceId: attendance._id,
                        link: adminLink,
                        dedupeKey: `attendance:${employee._id}:${workDate}:absent`,
                    }, session);
                    absentCount += 1;
                }

                if (attendance && shouldMarkIncomplete && attendance.clockIn && !attendance.clockOut && attendance.status !== "Incomplete") {
                    const before = snapshotAttendance(attendance);
                    attendance.status = "Incomplete";
                    attendance.updatedAt = now;
                    await attendance.save({ session });
                    await new AttendanceAudit({
                        attendanceId: attendance._id,
                        employeeId: employee._id,
                        actorRole: "system",
                        action: "marked_incomplete",
                        reason: "No clock-out was recorded before the configured attendance deadline",
                        before,
                        after: snapshotAttendance(attendance),
                        createdAt: now,
                    }).save({ session });

                    const adminLink = `/admin-dashboard/attendance?date=${workDate}&employeeId=${employee._id}`;
                    await createNotification({
                        userId: employeeUserId,
                        recipientRole: "employee",
                        title: "Attendance record incomplete",
                        message: `Your attendance record for ${workDate} has no clock-out time.`,
                        category: "attendance_incomplete",
                        attendanceId: attendance._id,
                        link: "/employee-dashboard/attendance",
                        dedupeKey: `attendance:${employee._id}:${workDate}:incomplete:employee`,
                        createdAt: now,
                    }, session);
                    await notifyAdmins({
                        title: "Attendance record requires review",
                        message: `${employee.userId?.name || "Employee"} (${employee.employeeId}) has no clock-out for ${workDate}.`,
                        category: "attendance_incomplete",
                        attendanceId: attendance._id,
                        link: adminLink,
                        dedupeKey: `attendance:${employee._id}:${workDate}:incomplete`,
                    }, session);
                    incompleteCount += 1;
                }
            });
        } catch (error) {
            if (error.code !== 11000) {
                console.error("Attendance alert sweep failed:", error.name || "Error", error.code || "");
            }
        } finally {
            await session.endSession();
        }
    }

    return { absent: absentCount, incomplete: incompleteCount };
};

const startAttendanceAlertScheduler = () => {
    const run = () => {
        runAttendanceAlertSweep().catch((error) => {
            console.error("Attendance alert scheduler failed:", error.name || "Error", error.code || "");
        });
    };
    const interval = setInterval(run, 60_000);
    interval.unref();
    run();
    return () => clearInterval(interval);
};

export {
    calculateLateMinutes,
    calculateWorkingHours,
    getAttendanceSettings,
    getLocalMinutes,
    getWeekday,
    getWorkDate,
    isScheduledWorkday,
    isValidDate,
    localDateTimeToUtc,
    runAttendanceAlertSweep,
    snapshotAttendance,
    startAttendanceAlertScheduler,
    timeToMinutes,
};
