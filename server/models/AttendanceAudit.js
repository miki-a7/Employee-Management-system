import mongoose, { Schema } from "mongoose";

const attendanceSnapshotSchema = new Schema({
    clockIn: { type: Date },
    clockOut: { type: Date },
    status: { type: String },
    lateMinutes: { type: Number },
    totalWorkingHours: { type: Number },
}, { _id: false });

const attendanceAuditSchema = new Schema({
    attendanceId: { type: Schema.Types.ObjectId, ref: "Attendance" },
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User" },
    actorRole: { type: String, enum: ["admin", "employee", "system"], required: true },
    action: {
        type: String,
        enum: [
            "clock_in",
            "clock_out",
            "absent_marked",
            "marked_incomplete",
            "correction_requested",
            "correction_approved",
            "correction_rejected",
        ],
        required: true,
    },
    reason: { type: String },
    before: { type: attendanceSnapshotSchema },
    after: { type: attendanceSnapshotSchema },
    createdAt: { type: Date, default: Date.now },
});

const AttendanceAudit = mongoose.model("AttendanceAudit", attendanceAuditSchema);
export default AttendanceAudit;
