import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { fetchdepartments } from "../../utils/EmployeeHelper";

const api = "http://localhost:5000/api";
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const statuses = ["All", "Present", "Absent", "Late", "Incomplete", "On Leave", "Not Clocked In", "Non-working day", "Upcoming"];

const dateInTimezone = (timezone) => {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
};

const formatTime = (value, timezone) => value
    ? new Intl.DateTimeFormat(undefined, {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).format(new Date(value))
    : "—";

const AdminAttendance = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = localStorage.getItem("token");
    const requestConfig = useMemo(() => ({
        headers: { Authorization: `Bearer ${token}` },
    }), [token]);
    const [filters, setFilters] = useState({
        date: searchParams.get("date") || "",
        employeeId: searchParams.get("employeeId") || "",
        departmentId: "",
        status: "All",
    });
    const [settings, setSettings] = useState(null);
    const [schedule, setSchedule] = useState(null);
    const [employees, setEmployees] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [summary, setSummary] = useState(null);
    const [records, setRecords] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [audit, setAudit] = useState({});
    const [holidayDate, setHolidayDate] = useState("");
    const [holidayName, setHolidayName] = useState("");
    const [loading, setLoading] = useState(true);
    const [savingSettings, setSavingSettings] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const loadNotifications = useCallback(async () => {
        try {
            const response = await axios.get(`${api}/notifications`, {
                ...requestConfig,
                params: { limit: 10, category: "attendance" },
            });
            setNotifications(response.data.notifications || []);
            setUnreadCount(response.data.unreadCount || 0);
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not load attendance notifications");
        }
    }, [requestConfig]);

    const loadAttendance = useCallback(async () => {
        if (!filters.date) return;
        setLoading(true);
        try {
            const params = {
                date: filters.date,
                employeeId: filters.employeeId || undefined,
                departmentId: filters.departmentId || undefined,
                status: filters.status === "All" ? undefined : filters.status,
            };
            const response = await axios.get(`${api}/attendance/admin`, { ...requestConfig, params });
            setSummary(response.data.summary);
            setRecords(response.data.records || []);
            setSettings((current) => current ? { ...current, timezone: response.data.timezone } : current);
            setErrorMessage("");
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not load attendance records");
        } finally {
            setLoading(false);
        }
    }, [filters.date, filters.departmentId, filters.employeeId, filters.status, requestConfig]);

    useEffect(() => {
        let active = true;
        const loadPageData = async () => {
            try {
                const settingsResponse = await axios.get(`${api}/attendance/settings`, requestConfig);
                if (active) {
                    const savedSettings = settingsResponse.data.settings;
                    const nextSettings = {
                        timezone: savedSettings.timezone,
                        startTime: savedSettings.startTime,
                        endTime: savedSettings.endTime,
                        graceMinutes: savedSettings.graceMinutes,
                        workDays: savedSettings.workDays || [],
                        holidays: savedSettings.holidays || [],
                    };
                    setSettings(nextSettings);
                    setSchedule(nextSettings);
                    setFilters((current) => ({
                        ...current,
                        date: current.date || dateInTimezone(savedSettings.timezone),
                    }));
                }
            } catch (error) {
                if (active) setErrorMessage(error.response?.data?.error || "Could not load attendance schedule");
            }

            try {
                const [employeeResponse, departmentData] = await Promise.all([
                    axios.get(`${api}/employee`, requestConfig),
                    fetchdepartments(),
                ]);
                if (active) {
                    setEmployees(employeeResponse.data.employees || []);
                    setDepartments(departmentData || []);
                }
            } catch (error) {
                if (active) setErrorMessage(error.response?.data?.error || "Could not load employee filters");
            }
        };
        loadPageData();
        loadNotifications();
        return () => { active = false; };
    }, [loadNotifications, requestConfig]);

    useEffect(() => {
        loadAttendance();
        const interval = window.setInterval(() => {
            loadAttendance();
            loadNotifications();
        }, 30000);
        return () => window.clearInterval(interval);
    }, [loadAttendance, loadNotifications]);

    useEffect(() => {
        window.addEventListener("notifications:updated", loadNotifications);
        return () => window.removeEventListener("notifications:updated", loadNotifications);
    }, [loadNotifications]);

    useEffect(() => {
        const date = searchParams.get("date");
        const employeeId = searchParams.get("employeeId");
        if (date || employeeId) {
            setFilters((current) => ({
                ...current,
                ...(date ? { date } : {}),
                ...(employeeId ? { employeeId } : {}),
            }));
        }
    }, [searchParams]);

    const selectedDateIsToday = settings && filters.date === dateInTimezone(settings.timezone);
    const summaryCards = [
        ["Total Employees", summary?.totalEmployees ?? "—"],
        [selectedDateIsToday ? "Present Today" : "Present on selected date", summary?.presentToday ?? "—"],
        [selectedDateIsToday ? "Absent Today" : "Absent on selected date", summary?.absentToday ?? "—"],
        ["Late Arrivals", summary?.lateArrivals ?? "—"],
        ["Employees Currently Working", summary?.currentlyWorking ?? "—"],
        ["Attendance Records Requiring Review", summary?.requiringReview ?? "—"],
    ];

    const saveSchedule = async (event) => {
        event.preventDefault();
        setSavingSettings(true);
        setErrorMessage("");
        setSuccessMessage("");
        try {
            const response = await axios.put(`${api}/attendance/settings`, schedule, requestConfig);
            const saved = response.data.settings;
            const nextSettings = {
                timezone: saved.timezone,
                startTime: saved.startTime,
                endTime: saved.endTime,
                graceMinutes: saved.graceMinutes,
                workDays: saved.workDays,
                holidays: saved.holidays,
            };
            setSettings(nextSettings);
            setSchedule(nextSettings);
            setSuccessMessage("Attendance schedule and holidays saved.");
            await loadAttendance();
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not save attendance settings");
        } finally {
            setSavingSettings(false);
        }
    };

    const addHoliday = (event) => {
        event.preventDefault();
        if (!holidayDate || !holidayName.trim()) return;
        if (schedule.holidays.some((holiday) => holiday.date === holidayDate)) {
            setErrorMessage("A holiday is already configured for that date.");
            return;
        }
        setSchedule((current) => ({
            ...current,
            holidays: [...current.holidays, { date: holidayDate, name: holidayName.trim() }]
                .sort((left, right) => left.date.localeCompare(right.date)),
        }));
        setHolidayDate("");
        setHolidayName("");
    };

    const openNotification = async (notification) => {
        try {
            if (!notification.readAt) {
                await axios.put(`${api}/notifications/${notification._id}/read`, {}, requestConfig);
                setNotifications((current) => current.map((item) => (
                    item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item
                )));
                setUnreadCount((count) => Math.max(0, count - 1));
                window.dispatchEvent(new Event("notifications:updated"));
            }
            if (notification.link?.startsWith("/") && !notification.link.startsWith("//")) {
                navigate(notification.link);
            }
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not open notification");
        }
    };

    const reviewCorrection = async (record, decision) => {
        const reviewNote = decision === "Rejected"
            ? window.prompt("Optional note for the employee:") || ""
            : "";
        try {
            await axios.patch(
                `${api}/attendance/${record.attendanceId}/correction`,
                { decision, reviewNote },
                requestConfig
            );
            setSuccessMessage(`Attendance correction ${decision.toLowerCase()}.`);
            await loadAttendance();
            await loadNotifications();
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not review correction request");
        }
    };

    const toggleAudit = async (record) => {
        if (audit[record.attendanceId]) {
            setAudit((current) => ({ ...current, [record.attendanceId]: null }));
            return;
        }
        try {
            const response = await axios.get(`${api}/attendance/${record.attendanceId}/audit`, requestConfig);
            setAudit((current) => ({ ...current, [record.attendanceId]: response.data.audit || [] }));
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not load attendance audit trail");
        }
    };

    const updateFilter = (name, value) => setFilters((current) => ({ ...current, [name]: value }));

    return (
        <div className="box-border w-full min-w-0 max-w-full space-y-6 overflow-x-hidden p-4 sm:p-6">
            <header className="min-w-0">
                <h2 className="text-2xl font-bold">Attendance Monitoring</h2>
                <p className="mt-1 break-words text-sm text-gray-600">
                    Attendance schedule: {settings?.timezone || "Loading timezone"}; alerts wait until the configured grace period ends.
                </p>
            </header>
            {errorMessage && <p className="break-words rounded bg-red-50 p-3 text-red-700" role="alert">{errorMessage}</p>}
            {successMessage && <p className="break-words rounded bg-green-50 p-3 text-green-700" role="status">{successMessage}</p>}

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {summaryCards.map(([label, value]) => (
                    <article key={label} className="min-w-0 rounded bg-white p-4 shadow-sm">
                        <p className="text-sm text-gray-600">{label}</p>
                        <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
                    </article>
                ))}
            </section>

            <section className="min-w-0 max-w-full rounded bg-white p-4 shadow-sm sm:p-5">
                <h3 className="text-lg font-semibold">Attendance records</h3>
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <label className="min-w-0 text-sm">
                        Date
                        <input type="date" value={filters.date} onChange={(event) => updateFilter("date", event.target.value)} className="box-border mt-1 block w-full min-w-0 rounded border p-2" />
                    </label>
                    <label className="min-w-0 text-sm">
                        Employee
                        <select value={filters.employeeId} onChange={(event) => updateFilter("employeeId", event.target.value)} className="box-border mt-1 block w-full min-w-0 rounded border p-2">
                            <option value="">All employees</option>
                            {employees.map((employee) => (
                                <option key={employee._id} value={employee._id}>
                                    {employee.userId?.name || "Unknown"} — {employee.employeeId}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="min-w-0 text-sm">
                        Department
                        <select value={filters.departmentId} onChange={(event) => updateFilter("departmentId", event.target.value)} className="box-border mt-1 block w-full min-w-0 rounded border p-2">
                            <option value="">All departments</option>
                            {departments.map((department) => (
                                <option key={department._id} value={department._id}>{department.dep_name}</option>
                            ))}
                        </select>
                    </label>
                    <label className="min-w-0 text-sm">
                        Status
                        <select value={filters.status} onChange={(event) => updateFilter("status", event.target.value)} className="box-border mt-1 block w-full min-w-0 rounded border p-2">
                            {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
                        </select>
                    </label>
                </div>
                <div className="mt-4 w-full min-w-0 max-w-full overflow-x-auto">
                    <table className="w-full min-w-[1050px] text-left text-sm text-gray-700">
                        <thead className="bg-gray-50 text-xs uppercase text-gray-700">
                            <tr>
                                <th className="px-3 py-3">Employee ID</th>
                                <th className="px-3 py-3">Employee</th>
                                <th className="px-3 py-3">Department</th>
                                <th className="px-3 py-3">Date</th>
                                <th className="px-3 py-3">Clock-in</th>
                                <th className="px-3 py-3">Clock-out</th>
                                <th className="px-3 py-3">Hours</th>
                                <th className="px-3 py-3">Status</th>
                                <th className="px-3 py-3">Review</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td className="px-3 py-5 text-center" colSpan="9">Loading attendance...</td></tr>
                            ) : records.length === 0 ? (
                                <tr><td className="px-3 py-5 text-center" colSpan="9">No attendance records match these filters.</td></tr>
                            ) : records.map((record) => (
                                <React.Fragment key={`${record.employeeRecordId}-${record.date}`}>
                                    <tr className="border-b">
                                        <td className="px-3 py-3">{record.employeeId}</td>
                                        <td className="px-3 py-3">{record.employeeName}</td>
                                        <td className="px-3 py-3">{record.department}</td>
                                        <td className="px-3 py-3">{record.date}</td>
                                        <td className="px-3 py-3">{formatTime(record.clockIn, settings?.timezone || "Africa/Addis_Ababa")}</td>
                                        <td className="px-3 py-3">{formatTime(record.clockOut, settings?.timezone || "Africa/Addis_Ababa")}</td>
                                        <td className="px-3 py-3">{Number(record.totalWorkingHours || 0).toFixed(2)}</td>
                                        <td className="px-3 py-3">{record.status}{record.lateMinutes > 0 ? ` (${record.lateMinutes}m late)` : ""}</td>
                                        <td className="space-y-1 px-3 py-3">
                                            {record.correctionRequest?.status === "Pending" && record.attendanceId ? (
                                                <div className="flex flex-col gap-1">
                                                    <span title={record.correctionRequest.reason}>Correction requested</span>
                                                    <button type="button" onClick={() => reviewCorrection(record, "Approved")} className="w-fit rounded bg-green-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-green-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600">Approve</button>
                                                    <button type="button" onClick={() => reviewCorrection(record, "Rejected")} className="w-fit rounded bg-red-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600">Reject</button>
                                                </div>
                                            ) : record.attendanceId ? (
                                                <button type="button" onClick={() => toggleAudit(record)} className="w-fit rounded border border-teal-600 px-3 py-1 text-xs font-medium text-teal-700 transition-colors hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
                                                    {audit[record.attendanceId] ? "Hide audit" : "View audit"}
                                                </button>
                                            ) : "—"}
                                        </td>
                                    </tr>
                                    {record.attendanceId && audit[record.attendanceId] && (
                                        <tr className="border-b bg-gray-50">
                                            <td colSpan="9" className="px-5 py-3">
                                                <ul className="space-y-2">
                                                    {audit[record.attendanceId].map((entry) => (
                                                        <li key={entry._id} className="text-xs">
                                                            <strong>{entry.action}</strong> by {entry.actorUserId?.name || "System"} at {new Date(entry.createdAt).toLocaleString()}
                                                            {entry.reason ? ` — ${entry.reason}` : ""}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <section className="min-w-0 max-w-full rounded bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold">Attendance notifications</h3>
                    <button type="button" onClick={() => navigate("/admin-dashboard/notifications")} className="inline-flex items-center justify-center rounded bg-teal-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
                        View notification history ({unreadCount} unread)
                    </button>
                </div>
                {notifications.length === 0 ? (
                    <p className="mt-3 text-sm text-gray-600">No attendance notifications yet.</p>
                ) : (
                    <ul className="mt-3 divide-y">
                        {notifications.map((notification) => (
                            <li key={notification._id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                                <div className="min-w-0 flex-1 break-words">
                                    <p className={notification.readAt ? "text-gray-700" : "font-semibold"}>
                                        {notification.title || "HRMS Notification"}
                                    </p>
                                    <p className="text-sm text-gray-600">{notification.message}</p>
                                    <time className="text-xs text-gray-500">{new Date(notification.createdAt).toLocaleString()}</time>
                                </div>
                                <button type="button" onClick={() => openNotification(notification)} className="inline-flex items-center justify-center whitespace-nowrap rounded bg-teal-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
                                    View Attendance
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <details className="rounded bg-white p-5 shadow-sm">
                <summary className="cursor-pointer text-lg font-semibold">Attendance schedule and holidays</summary>
                {!schedule ? <p className="mt-3">Loading schedule...</p> : (
                    <form onSubmit={saveSchedule} className="mt-4 space-y-4">
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                            <label className="min-w-0 text-sm">
                                Timezone
                                <input value={schedule.timezone} onChange={(event) => setSchedule((current) => ({ ...current, timezone: event.target.value }))} required className="box-border mt-1 block w-full min-w-0 rounded border p-2" />
                            </label>
                            <label className="min-w-0 text-sm">
                                Shift starts
                                <input type="time" value={schedule.startTime} onChange={(event) => setSchedule((current) => ({ ...current, startTime: event.target.value }))} required className="box-border mt-1 block w-full min-w-0 rounded border p-2" />
                            </label>
                            <label className="min-w-0 text-sm">
                                Shift ends
                                <input type="time" value={schedule.endTime} onChange={(event) => setSchedule((current) => ({ ...current, endTime: event.target.value }))} required className="box-border mt-1 block w-full min-w-0 rounded border p-2" />
                            </label>
                            <label className="min-w-0 text-sm">
                                Grace period (minutes)
                                <input type="number" min="0" max="240" value={schedule.graceMinutes} onChange={(event) => setSchedule((current) => ({ ...current, graceMinutes: Number(event.target.value) }))} required className="box-border mt-1 block w-full min-w-0 rounded border p-2" />
                            </label>
                        </div>
                        <fieldset>
                            <legend className="text-sm font-medium">Workdays</legend>
                            <div className="mt-2 flex flex-wrap gap-3">
                                {weekdays.map((day) => (
                                    <label key={day} className="flex items-center gap-1 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={schedule.workDays.includes(day)}
                                            onChange={(event) => setSchedule((current) => ({
                                                ...current,
                                                workDays: event.target.checked
                                                    ? [...current.workDays, day]
                                                    : current.workDays.filter((value) => value !== day),
                                            }))}
                                        />
                                        {day}
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        <div>
                            <h4 className="text-sm font-medium">Holidays</h4>
                            <div className="mt-2 flex flex-wrap gap-2">
                                <input type="date" value={holidayDate} onChange={(event) => setHolidayDate(event.target.value)} className="box-border min-w-0 max-w-full rounded border p-2" aria-label="Holiday date" />
                                <input value={holidayName} onChange={(event) => setHolidayName(event.target.value)} maxLength="100" placeholder="Holiday name" className="box-border min-w-0 max-w-full flex-1 rounded border p-2 sm:min-w-[180px]" aria-label="Holiday name" />
                                <button type="button" onClick={addHoliday} className="rounded bg-gray-700 px-3 py-2 text-white">Add holiday</button>
                            </div>
                            <ul className="mt-2 space-y-1 text-sm">
                                {schedule.holidays.map((holiday) => (
                                    <li key={holiday.date} className="flex min-w-0 items-center justify-between gap-2">
                                        <span className="min-w-0 break-words">{holiday.date} — {holiday.name}</span>
                                        <button type="button" onClick={() => setSchedule((current) => ({
                                            ...current,
                                            holidays: current.holidays.filter((item) => item.date !== holiday.date),
                                        }))} className="rounded border border-red-300 px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600">
                                            Remove
                                        </button>
                                    </li>
                                ))}
                                {schedule.holidays.length === 0 && <li className="text-gray-500">No holidays configured.</li>}
                            </ul>
                        </div>
                        <button type="submit" disabled={savingSettings} className="rounded bg-teal-600 px-4 py-2 font-semibold text-white disabled:bg-gray-400">
                            {savingSettings ? "Saving..." : "Save schedule"}
                        </button>
                    </form>
                )}
            </details>
        </div>
    );
};

export default AdminAttendance;
