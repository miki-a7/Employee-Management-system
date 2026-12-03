import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/authContext";

const NotificationHistory = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [announcement, setAnnouncement] = useState({ title: "", message: "", link: "" });
    const [sending, setSending] = useState(false);

    const loadNotifications = useCallback(async (skip = 0, append = false) => {
        if (append) setLoadingMore(true);
        try {
            const response = await axios.get("http://localhost:5000/api/notifications", {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                params: { limit: 50, skip },
            });
            const nextNotifications = response.data.notifications || [];
            setNotifications((current) => {
                if (!append) return nextNotifications;
                const currentIds = new Set(current.map((notification) => notification._id));
                return [...current, ...nextNotifications.filter((notification) => !currentIds.has(notification._id))];
            });
            setUnreadCount(response.data.unreadCount || 0);
            setHasMore(Boolean(response.data.hasMore));
            setErrorMessage("");
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not load notifications");
        } finally {
            if (append) setLoadingMore(false);
            else setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadNotifications();
    }, [loadNotifications]);

    const openNotification = async (notification) => {
        if (!notification.readAt) {
            try {
                await axios.put(
                    `http://localhost:5000/api/notifications/${notification._id}/read`,
                    {},
                    { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
                );
                setNotifications((current) => current.map((item) => (
                    item._id === notification._id
                        ? { ...item, readAt: new Date().toISOString() }
                        : item
                )));
                setUnreadCount((count) => Math.max(0, count - 1));
                window.dispatchEvent(new Event("notifications:updated"));
            } catch (error) {
                setErrorMessage(error.response?.data?.error || "Could not mark notification as read");
                return;
            }
        }
        if (notification.link?.startsWith("/") && !notification.link.startsWith("//")) {
            navigate(notification.link);
        }
    };

    const sendAnnouncement = async (event) => {
        event.preventDefault();
        setSending(true);
        setErrorMessage("");
        setSuccessMessage("");
        try {
            const response = await axios.post(
                "http://localhost:5000/api/notifications/announcement",
                announcement,
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            setSuccessMessage(`Announcement sent to ${response.data.notifiedEmployees} employees.`);
            setAnnouncement({ title: "", message: "", link: "" });
            await loadNotifications();
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not send announcement");
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="w-full min-w-0 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold sm:text-2xl">Notification History</h2>
                <span className="rounded-full bg-teal-100 px-3 py-1 text-sm font-medium text-teal-800">
                    {unreadCount} unread
                </span>
            </div>
            {errorMessage && <p className="mt-4 rounded bg-red-50 p-3 text-red-700" role="alert">{errorMessage}</p>}
            {successMessage && <p className="mt-4 rounded bg-green-50 p-3 text-green-700" role="status">{successMessage}</p>}

            {user?.role === "admin" && (
                <form onSubmit={sendAnnouncement} className="mt-5 min-w-0 space-y-3 rounded bg-white p-4 shadow-sm sm:p-5">
                    <h3 className="text-lg font-semibold">Send HR announcement</h3>
                    <input
                        value={announcement.title}
                        onChange={(event) => setAnnouncement((current) => ({ ...current, title: event.target.value }))}
                        placeholder="Announcement title"
                        maxLength="120"
                        required
                        className="box-border w-full min-w-0 rounded border p-2"
                    />
                    <textarea
                        value={announcement.message}
                        onChange={(event) => setAnnouncement((current) => ({ ...current, message: event.target.value }))}
                        placeholder="Message for employees"
                        maxLength="2000"
                        rows="3"
                        required
                        className="box-border w-full min-w-0 rounded border p-2"
                    />
                    <input
                        value={announcement.link}
                        onChange={(event) => setAnnouncement((current) => ({ ...current, link: event.target.value }))}
                        placeholder="Optional employee dashboard link"
                        className="box-border w-full min-w-0 rounded border p-2"
                    />
                    <button
                        type="submit"
                        disabled={sending}
                        className="rounded bg-teal-600 px-4 py-2 font-semibold text-white disabled:bg-gray-400"
                    >
                        {sending ? "Sending..." : "Send announcement"}
                    </button>
                </form>
            )}

            <section className="mt-5 min-w-0 rounded bg-white p-4 shadow-sm sm:p-5">
                {loading ? (
                    <p>Loading notifications...</p>
                ) : notifications.length === 0 ? (
                    <p className="text-gray-600">No notifications to display.</p>
                ) : (
                    <ul className="divide-y">
                        {notifications.map((notification) => (
                            <li key={notification._id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                                <div className="min-w-0">
                                    <h3 className={`font-semibold ${notification.readAt ? "text-gray-700" : "text-gray-950"}`}>
                                        {notification.title || "HRMS Notification"}
                                    </h3>
                                    <p className="mt-1 break-words text-sm text-gray-700">{notification.message}</p>
                                    <time className="mt-1 block text-xs text-gray-500">
                                        {new Date(notification.createdAt).toLocaleString()}
                                    </time>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {notification.readAt ? "Read" : "Unread"}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => openNotification(notification)}
                                    className="inline-flex items-center justify-center whitespace-nowrap rounded border border-teal-600 px-3 py-1.5 text-sm font-medium text-teal-700 transition-colors hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                                >
                                    {notification.link ? "Open" : notification.readAt ? "Opened" : "Mark read"}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                {!loading && hasMore && (
                    <button
                        type="button"
                        onClick={() => loadNotifications(notifications.length, true)}
                        disabled={loadingMore}
                        className="mt-4 rounded border px-4 py-2 text-sm disabled:opacity-60"
                    >
                        {loadingMore ? "Loading..." : "Load older notifications"}
                    </button>
                )}
            </section>
        </div>
    );
};

export default NotificationHistory;
