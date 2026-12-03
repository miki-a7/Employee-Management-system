import Notification from "../models/Notification.js";
import User from "../models/User.js";

const createNotification = async (notificationData, session) => {
    const notification = new Notification(notificationData);
    if (session) {
        await notification.save({ session });
    } else {
        await notification.save();
    }
    return notification;
};

const notifyAdmins = async ({ title, message, category, attendanceId, link, dedupeKey }, session) => {
    let adminsQuery = User.find({ role: "admin" }).select("_id");
    if (session) adminsQuery = adminsQuery.session(session);
    const admins = await adminsQuery;

    for (const admin of admins) {
        await createNotification({
            userId: admin._id,
            recipientRole: "admin",
            title,
            message,
            category,
            attendanceId,
            link,
            dedupeKey: dedupeKey ? `${dedupeKey}:admin:${admin._id}` : undefined,
        }, session);
    }
};

export { createNotification, notifyAdmins };
