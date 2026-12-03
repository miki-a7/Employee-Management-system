import mongoose, { Schema } from "mongoose";

const correctionRequestSchema = new Schema({
    clockInTime: { type: String },
    clockOutTime: { type: String },
    requestedClockIn: { type: Date },
    requestedClockOut: { type: Date },
    reason: { type: String, required: true },
    status: { type: String, enum: ["Pending", "Approved", "Rejected"], required: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    requestedAt: { type: Date, required: true },
    reviewedByAdminId: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    reviewNote: { type: String },
}, { _id: false });

const attendanceSchema = new Schema({
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    workDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    clockIn: { type: Date },
    clockOut: { type: Date },
    status: { type: String, enum: ["Present", "Late", "Absent", "Incomplete"], required: true },
    lateMinutes: { type: Number, default: 0 },
    totalWorkingHours: { type: Number, default: 0 },
    correctionRequest: { type: correctionRequestSchema },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
});

attendanceSchema.index({ employeeId: 1, workDate: 1 }, { unique: true, name: "one_attendance_per_employee_workday" });
attendanceSchema.index({ workDate: 1, status: 1 });

const Attendance = mongoose.model("Attendance", attendanceSchema);
export default Attendance;
