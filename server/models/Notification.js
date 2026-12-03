import mongoose, { Schema } from "mongoose";

const notificationSchema = new Schema({
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    recipientRole: { type: String, enum: ["admin", "employee"], required: true, default: "employee" },
    title: { type: String, required: true, default: "HRMS Notification" },
    message: { type: String, required: true },
    category: { type: String, required: true, default: "general" },
    salaryId: { type: Schema.Types.ObjectId, ref: "Salary" },
    attendanceId: { type: Schema.Types.ObjectId, ref: "Attendance" },
    link: { type: String },
    dedupeKey: { type: String },
    readAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
});

notificationSchema.index({ userId: 1, recipientRole: 1, createdAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

const Notification = mongoose.model("Notification", notificationSchema);
export default Notification;
