import mongoose, { Schema } from "mongoose";

const amountsSchema = new Schema({
    basicSalary: { type: Number, required: true },
    allowances: { type: Number, required: true },
    deductions: { type: Number, required: true },
    netSalary: { type: Number, required: true },
}, { _id: false });

const payrollAuditSchema = new Schema({
    salaryId: { type: Schema.Types.ObjectId, ref: "Salary", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, enum: ["processed", "reversed"], required: true },
    reason: { type: String, required: true },
    before: { type: amountsSchema },
    after: { type: amountsSchema },
    createdAt: { type: Date, default: Date.now },
});

const PayrollAudit = mongoose.model("PayrollAudit", payrollAuditSchema);
export default PayrollAudit;
