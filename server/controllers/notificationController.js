import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { createNotification } from "../services/notificationService.js";

const getNotifications = async (req, res) => {
    try {
        const requestedLimit = Number.parseInt(req.query.limit, 10);
        const limit = Number.isInteger(requestedLimit) && requestedLimit > 0
            ? Math.min(requestedLimit, 50)
            : 10;
        const skipValue = req.query.skip === undefined ? "0" : req.query.skip;
        if (typeof skipValue !== "string" || !/^\d+$/.test(skipValue)) {
            return res.status(400).json({ success: false, error: "Notification offset must be a non-negative integer" });
        }
        const skip = Number(skipValue);
        if (!Number.isSafeInteger(skip)) {
            return res.status(400).json({ success: false, error: "Notification offset is too large" });
        }
        const filter = { userId: req.user._id };
        if (req.user.role === "admin") {
            filter.recipientRole = "admin";
        } else {
            filter.$or = [
                { recipientRole: "employee" },
                { recipientRole: { $exists: false } },
            ];
        }
        if (req.query.category === "attendance") {
            filter.category = /^attendance_/;
        } else if (req.query.category !== undefined) {
            return res.status(400).json({ success: false, error: "Invalid notification category filter" });
        }
        const [notifications, unreadCount, totalCount] = await Promise.all([
            Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Notification.countDocuments({ ...filter, readAt: null }),
            Notification.countDocuments(filter),
        ]);
        return res.status(200).json({
            success: true,
            notifications,
            unreadCount,
            hasMore: skip + notifications.length < totalCount,
        });
    } catch (error) {
        console.error("Get notifications error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not load notifications" });
    }
};

const markNotificationRead = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, error: "Invalid notification ID" });
    }

    try {
        const filter = { _id: req.params.id, userId: req.user._id };
        if (req.user.role === "admin") {
            filter.recipientRole = "admin";
        } else {
            filter.$or = [
                { recipientRole: "employee" },
                { recipientRole: { $exists: false } },
            ];
        }
        const notification = await Notification.findOneAndUpdate(
            filter,
            { $set: { readAt: new Date() } },
            { new: true }
        );
        if (!notification) {
            return res.status(404).json({ success: false, error: "Notification not found" });
        }
        return res.status(200).json({ success: true, notification });
    } catch (error) {
        console.error("Mark notification read error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not update notification" });
    }
};

const createAnnouncement = async (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    const submittedLink = typeof req.body?.link === "string" ? req.body.link.trim() : "";
    if (!title || title.length > 120 || !message || message.length > 2000) {
        return res.status(400).json({ success: false, error: "Provide a title up to 120 characters and a message up to 2000 characters" });
    }
    if (submittedLink && !/^\/employee-dashboard(?:\/|$)/.test(submittedLink)) {
        return res.status(400).json({ success: false, error: "Announcement links must point to an employee dashboard page" });
    }

    let session;
    try {
        const employees = await User.find({ role: "employee" }).select("_id");
        if (employees.length === 0) {
            return res.status(409).json({ success: false, error: "There are no employee accounts to notify" });
        }
        const announcementId = randomUUID();
        const createdAt = new Date();
        session = await mongoose.startSession();
        await session.withTransaction(async () => {
            for (const employee of employees) {
                await createNotification({
                    userId: employee._id,
                    recipientRole: "employee",
                    title,
                    message,
                    category: "announcement",
                    link: submittedLink || "/employee-dashboard/notifications",
                    dedupeKey: `announcement:${announcementId}:${employee._id}`,
                    createdAt,
                }, session);
            }
        });
        return res.status(201).json({ success: true, notifiedEmployees: employees.length });
    } catch (error) {
        console.error("Create HR announcement error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Could not send HR announcement" });
    } finally {
        if (session) await session.endSession();
    }
};

export { createAnnouncement, getNotifications, markNotificationRead };
