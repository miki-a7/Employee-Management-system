import mongoose, { Schema } from "mongoose";

const holidaySchema = new Schema({
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    name: { type: String, required: true, trim: true, maxlength: 100 },
}, { _id: false });

const attendanceSettingsSchema = new Schema({
    key: { type: String, required: true, unique: true, default: "default" },
    timezone: { type: String, required: true, default: "Africa/Addis_Ababa" },
    startTime: { type: String, required: true, default: "09:00" },
    endTime: { type: String, required: true, default: "17:00" },
    graceMinutes: { type: Number, required: true, min: 0, max: 240, default: 15 },
    workDays: {
        type: [String],
        enum: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        required: true,
        default: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    },
    holidays: { type: [holidaySchema], default: [] },
    updatedByAdminId: { type: Schema.Types.ObjectId, ref: "User" },
    updatedAt: { type: Date, default: Date.now },
});

const AttendanceSettings = mongoose.model("AttendanceSettings", attendanceSettingsSchema);
export default AttendanceSettings;
