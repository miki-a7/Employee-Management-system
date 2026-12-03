import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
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
} from "../controllers/attendanceController.js";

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

router.get("/settings", authMiddleware, requireAdmin, getAttendanceSettingsForAdmin);
router.put("/settings", authMiddleware, requireAdmin, updateAttendanceSettings);
router.get("/admin", authMiddleware, requireAdmin, getAdminAttendance);
router.get("/:id/audit", authMiddleware, requireAdmin, getAttendanceAudit);
router.get("/today", authMiddleware, requireEmployee, getEmployeeTodayAttendance);
router.get("/history", authMiddleware, requireEmployee, getEmployeeAttendanceHistory);
router.post("/clock-in", authMiddleware, requireEmployee, clockIn);
router.post("/clock-out", authMiddleware, requireEmployee, clockOut);
router.post("/:id/correction-request", authMiddleware, requireEmployee, requestAttendanceCorrection);
router.patch("/:id/correction", authMiddleware, requireAdmin, reviewAttendanceCorrection);

export default router;
