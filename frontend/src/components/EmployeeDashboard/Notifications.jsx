import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";

const Notifications = () => {
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [errorMessage, setErrorMessage] = useState("");

    const loadNotifications = useCallback(async () => {
        try {
            const response = await axios.get("http://localhost:5000/api/notifications?limit=10", {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            setNotifications(response.data.notifications || []);
            setUnreadCount(response.data.unreadCount || 0);
            setErrorMessage("");
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not load notifications");
        }
    }, []);

    useEffect(() => {
        loadNotifications();
        const interval = window.setInterval(loadNotifications, 30000);
        return () => window.clearInterval(interval);
    }, [loadNotifications]);

    const markAsRead = async (notificationId) => {
        try {
            await axios.put(
                `http://localhost:5000/api/notifications/${notificationId}/read`,
                {},
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            setNotifications((current) => current.map((notification) =>
                notification._id === notificationId
                    ? { ...notification, readAt: new Date().toISOString() }
                    : notification
            ));
            setUnreadCount((count) => Math.max(0, count - 1));
            window.dispatchEvent(new Event("notifications:updated"));
            return true;
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not mark notification as read");
            return false;
        }
    };

    const openNotification = async (notification) => {
        if (!notification.readAt && !(await markAsRead(notification._id))) return;
        if (notification.link?.startsWith("/") && !notification.link.startsWith("//")) {
            navigate(notification.link);
        }
    };

    return (
        <section className="mx-4 mb-6 min-w-0 rounded bg-white p-4 shadow-sm sm:mx-6 sm:p-5" aria-labelledby="notifications-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="notifications-heading" className="text-lg font-semibold sm:text-xl">Notifications</h2>
                <span className="rounded-full bg-teal-100 px-3 py-1 text-sm font-medium text-teal-800">
                    {unreadCount} unread
                </span>
            </div>
            {errorMessage && <p className="mt-3 text-sm text-red-700" role="alert">{errorMessage}</p>}
            {notifications.length === 0 ? (
                <p className="mt-3 text-sm text-gray-600">No notifications yet.</p>
            ) : (
                <ul className="mt-3 divide-y">
                    {notifications.map((notification) => (
                        <li key={notification._id} className="flex min-w-0 items-start justify-between gap-3 py-3">
                            <button
                                type="button"
                                onClick={() => openNotification(notification)}
                                className="min-w-0 flex-1 break-words text-left"
                            >
                                <span className={`block ${notification.readAt ? "text-gray-700" : "font-semibold text-gray-900"}`}>
                                    {notification.title || "HRMS Notification"}
                                </span>
                                <span className="mt-1 block break-words text-sm text-gray-600">{notification.message}</span>
                                <time className="mt-1 block text-xs text-gray-500">
                                    {new Date(notification.createdAt).toLocaleString()}
                                </time>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <Link to="/employee-dashboard/notifications" className="mt-4 inline-flex items-center justify-center rounded bg-teal-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
                View notification history
            </Link>
        </section>
    );
};

export default Notifications;
