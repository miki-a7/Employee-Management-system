import mongoose, { Schema } from "mongoose";

const salarySchema = new Schema({
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    basicSalary: { type: Number, required: true },
    allowances: { type: Number, default: 0 },
    deductions: { type: Number, default: 0 },
    netSalary: { type: Number },
    payDate: { type: Date, required: true },
    salaryPeriod: { type: String },
    creditedAt: { type: Date },
    processedByAdminId: { type: Schema.Types.ObjectId, ref: "User" },
    transactionReference: { type: String },
    paymentStatus: { type: String, enum: ["Credited", "Reversed"] },
    reversedAt: { type: Date },
    reversedByAdminId: { type: Schema.Types.ObjectId, ref: "User" },
    reversalReason: { type: String },
    reversalReference: { type: String },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
});

salarySchema.index(
    { employeeId: 1, salaryPeriod: 1 },
    {
        unique: true,
        partialFilterExpression: {
            paymentStatus: "Credited",
            salaryPeriod: { $type: "string" },
        },
        name: "one_credited_payroll_per_employee_period",
    }
);
salarySchema.index({ transactionReference: 1 }, { unique: true, sparse: true });
salarySchema.index({ reversalReference: 1 }, { unique: true, sparse: true });

const Salary = mongoose.model("Salary", salarySchema);
export default Salary;
