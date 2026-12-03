import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
    checkPayroll,
    getAdminSalaryHistory,
    getEmployeeSalaryHistory,
    getPayrollPreview,
    processPayroll,
    reversePayroll,
} from "../controllers/salaryController.js";

const router = express.Router();

const requireAdmin = (req, res, next) => {
    if (req.user.role !== "admin") {
        return res.status(403).json({ success: false, error: "Admin access required" });
    }
    next();
};

const requireEmployee = (req, res, next) => {
    if (req.user.role !== "employee") {
        return res.status(403).json({ success: false, error: "Employee access required" });
    }
    next();
};

router.get("/payroll/check", authMiddleware, requireAdmin, checkPayroll);
router.get("/payroll/employee/:employeeId", authMiddleware, requireAdmin, getPayrollPreview);
router.post("/process", authMiddleware, requireAdmin, processPayroll);
router.get("/history/me", authMiddleware, requireEmployee, getEmployeeSalaryHistory);
router.post("/:id/reverse", authMiddleware, requireAdmin, reversePayroll);
router.get("/:id", authMiddleware, requireAdmin, getAdminSalaryHistory);

export default router;
