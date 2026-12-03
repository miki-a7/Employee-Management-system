import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
    createAnnouncement,
    getNotifications,
    markNotificationRead,
} from "../controllers/notificationController.js";

const router = express.Router();

const requireHrmsUser = (req, res, next) => {
    if (!["admin", "employee"].includes(req.user.role)) {
        return res.status(403).json({ success: false, error: "Notification access required" });
    }
    next();
};

const requireAdmin = (req, res, next) => {
    if (req.user.role !== "admin") {
        return res.status(403).json({ success: false, error: "Admin access required" });
    }
    next();
};

router.get("/", authMiddleware, requireHrmsUser, getNotifications);
router.put("/:id/read", authMiddleware, requireHrmsUser, markNotificationRead);
router.post("/announcement", authMiddleware, requireAdmin, createAnnouncement);

export default router;
