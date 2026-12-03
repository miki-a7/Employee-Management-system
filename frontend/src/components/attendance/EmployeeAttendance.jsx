import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";

const api = "http://localhost:5000/api";

const monthInTimezone = (timezone) => {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}`;
};

const formatTime = (value, timezone) => value
    ? new Intl.DateTimeFormat(undefined, {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).format(new Date(value))
    : "—";

const timeInputValue = (value, timezone) => value
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).format(new Date(value))
    : "";

const EmployeeAttendance = () => {
    const token = localStorage.getItem("token");
    const requestConfig = useMemo(() => ({
        headers: { Authorization: `Bearer ${token}` },
    }), [token]);
    const [today, setToday] = useState(null);
    const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
    const [history, setHistory] = useState([]);
    const [monthlySummary, setMonthlySummary] = useState(null);
    const [correctionId, setCorrectionId] = useState("");
    const [correction, setCorrection] = useState({ clockInTime: "", clockOutTime: "", reason: "" });
    const [loadingToday, setLoadingToday] = useState(true);
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [busy, setBusy] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const monthInitialized = useRef(false);

    const loadToday = useCallback(async () => {
        try {
            const response = await axios.get(`${api}/attendance/today`, requestConfig);
            setToday(response.data);
            if (!monthInitialized.current) {
                setMonth(monthInTimezone(response.data.timezone));
                monthInitialized.current = true;
            }
            setErrorMessage("");
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not load today's attendance");
        } finally {
            setLoadingToday(false);
        }
    }, [requestConfig]);

    const loadHistory = useCallback(async () => {
        if (!month) return;
        setLoadingHistory(true);
        try {
            const response = await axios.get(`${api}/attendance/history`, {
                ...requestConfig,
                params: { month },
            });
            setHistory(response.data.records || []);
            setMonthlySummary(response.data.summary);
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not load attendance history");
        } finally {
            setLoadingHistory(false);
        }
    }, [month, requestConfig]);

    useEffect(() => {
        loadToday();
        const interval = window.setInterval(loadToday, 30000);
        return () => window.clearInterval(interval);
    }, [loadToday]);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    const recordTime = async (action) => {
        setBusy(true);
        setErrorMessage("");
        setSuccessMessage("");
        try {
            const response = await axios.post(`${api}/attendance/${action}`, {}, requestConfig);
            setSuccessMessage(action === "clock-in" ? "Clock-in recorded successfully." : "Clock-out recorded successfully.");
            setToday((current) => current ? {
                ...current,
                attendance: response.data.attendance,
                status: action === "clock-in"
                    ? (response.data.status === "Late" ? "Late" : "Currently Working")
                    : (response.data.attendance.status === "Late" ? "Late" : "Completed"),
                canClockIn: false,
                canClockOut: action === "clock-in",
                workingHours: response.data.attendance.totalWorkingHours || 0,
            } : current);
            await Promise.all([loadToday(), loadHistory()]);
        } catch (error) {
            setErrorMessage(error.response?.data?.error || `Could not ${action}`);
        } finally {
            setBusy(false);
        }
    };

    const beginCorrection = (record) => {
        setCorrectionId(record._id);
        setCorrection({
            clockInTime: timeInputValue(record.clockIn, today?.timezone),
            clockOutTime: timeInputValue(record.clockOut, today?.timezone),
            reason: "",
        });
    };

    const submitCorrection = async (event) => {
        event.preventDefault();
        setBusy(true);
        setErrorMessage("");
        setSuccessMessage("");
        try {
            await axios.post(
                `${api}/attendance/${correctionId}/correction-request`,
                correction,
                requestConfig
            );
            setSuccessMessage("Correction request sent to an administrator. Official times have not been changed.");
            setCorrectionId("");
            await loadHistory();
        } catch (error) {
            setErrorMessage(error.response?.data?.error || "Could not submit attendance correction request");
        } finally {
            setBusy(false);
        }
    };

    const currentAttendance = today?.attendance;
    const timezone = today?.timezone || "Africa/Addis_Ababa";

    return (
        <div className="w-full min-w-0 space-y-6 p-4 sm:p-6">
            <header className="min-w-0">
                <h2 className="text-xl font-bold sm:text-2xl">My Attendance</h2>
                <p className="mt-1 text-sm text-gray-600">Attendance times are recorded by the server in {timezone}.</p>
            </header>
            {errorMessage && <p className="rounded bg-red-50 p-3 text-red-700" role="alert">{errorMessage}</p>}
            {successMessage && <p className="rounded bg-green-50 p-3 text-green-700" role="status">{successMessage}</p>}

            <section className="min-w-0 rounded bg-white p-4 shadow-sm sm:p-5">
                <h3 className="text-lg font-semibold">Today</h3>
                {loadingToday ? (
                    <p className="mt-3">Loading today's attendance...</p>
                ) : (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-5">
                        <div className="min-w-0">
                            <p className="text-2xl font-bold">{today?.status || "Unavailable"}</p>
                            <p className="text-sm text-gray-600">{today?.date}</p>
                            <p className="mt-2 text-sm">
                                Clock-in: {formatTime(currentAttendance?.clockIn, timezone)}
                                {" · "}
                                Clock-out: {formatTime(currentAttendance?.clockOut, timezone)}
                            </p>
                            <p className="text-sm">Working hours: {Number(today?.workingHours || 0).toFixed(2)}</p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <button
                                type="button"
                                disabled={busy || !today?.canClockIn}
                                onClick={() => recordTime("clock-in")}
                                className="rounded bg-teal-600 px-4 py-2 font-semibold text-white disabled:bg-gray-400"
                            >
                                {busy ? "Saving..." : "Clock In"}
                            </button>
                            <button
                                type="button"
                                disabled={busy || !today?.canClockOut}
                                onClick={() => recordTime("clock-out")}
                                className="rounded bg-gray-700 px-4 py-2 font-semibold text-white disabled:bg-gray-400"
                            >
                                {busy ? "Saving..." : "Clock Out"}
                            </button>
                        </div>
                    </div>
                )}
            </section>

            <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {[
                    ["Present days", monthlySummary?.presentDays],
                    ["Late arrivals", monthlySummary?.lateArrivals],
                    ["Absent days", monthlySummary?.absentDays],
                    ["Incomplete days", monthlySummary?.incompleteDays],
                    ["Total hours", monthlySummary?.totalWorkingHours],
                ].map(([label, value]) => (
                    <article key={label} className="min-w-0 rounded bg-white p-4 shadow-sm">
                        <p className="text-sm text-gray-600">{label}</p>
                        <p className="mt-1 text-2xl font-bold">{value === undefined ? "—" : value}</p>
                    </article>
                ))}
            </section>

            <section className="min-w-0 rounded bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold">Daily attendance history</h3>
                    <label className="flex flex-wrap items-center gap-2 text-sm sm:block">
                        Month
                        <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="min-w-0 rounded border p-2 sm:ml-2" />
                    </label>
                </div>
                <div className="mt-4 w-full min-w-0 max-w-full overflow-x-auto">
                    <table className="w-full min-w-[850px] text-left text-sm text-gray-700">
                        <thead className="bg-gray-50 text-xs uppercase text-gray-700">
                            <tr>
                                <th className="px-3 py-3">Date</th>
                                <th className="px-3 py-3">Clock-in</th>
                                <th className="px-3 py-3">Clock-out</th>
                                <th className="px-3 py-3">Hours</th>
                                <th className="px-3 py-3">Late minutes</th>
                                <th className="px-3 py-3">Status</th>
                                <th className="px-3 py-3">Correction</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loadingHistory ? (
                                <tr><td className="px-3 py-5 text-center" colSpan="7">Loading attendance history...</td></tr>
                            ) : history.length === 0 ? (
                                <tr><td className="px-3 py-5 text-center" colSpan="7">No attendance records for this month yet.</td></tr>
                            ) : history.map((record) => (
                                <React.Fragment key={record._id}>
                                    <tr className="border-b">
                                        <td className="px-3 py-3">{record.workDate}</td>
                                        <td className="px-3 py-3">{formatTime(record.clockIn, timezone)}</td>
                                        <td className="px-3 py-3">{formatTime(record.clockOut, timezone)}</td>
                                        <td className="px-3 py-3">{Number(record.totalWorkingHours || 0).toFixed(2)}</td>
                                        <td className="px-3 py-3">{record.lateMinutes || 0}</td>
                                        <td className="px-3 py-3">{record.status}</td>
                                        <td className="px-3 py-3">
                                            {record.correctionRequest?.status === "Pending" ? (
                                                <span>Pending review</span>
                                            ) : (
                                                <button type="button" onClick={() => beginCorrection(record)} className="rounded bg-teal-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
                                                    Request correction
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                    {correctionId === record._id && (
                                        <tr className="border-b bg-gray-50">
                                            <td colSpan="7" className="px-4 py-4">
                                                <form onSubmit={submitCorrection} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                                    <label className="min-w-0 text-sm">
                                                        Requested clock-in
                                                        <input type="time" value={correction.clockInTime} onChange={(event) => setCorrection((current) => ({ ...current, clockInTime: event.target.value }))} className="mt-1 block w-full min-w-0 rounded border p-2" />
                                                    </label>
                                                    <label className="min-w-0 text-sm">
                                                        Requested clock-out
                                                        <input type="time" value={correction.clockOutTime} onChange={(event) => setCorrection((current) => ({ ...current, clockOutTime: event.target.value }))} className="mt-1 block w-full min-w-0 rounded border p-2" />
                                                    </label>
                                                    <label className="min-w-0 text-sm sm:col-span-2">
                                                        Reason
                                                        <input required maxLength="500" value={correction.reason} onChange={(event) => setCorrection((current) => ({ ...current, reason: event.target.value }))} className="mt-1 block w-full min-w-0 rounded border p-2" />
                                                    </label>
                                                    <div className="flex flex-wrap gap-3 sm:col-span-2 xl:col-span-4">
                                                        <button type="submit" disabled={busy} className="rounded bg-teal-600 px-3 py-2 text-white disabled:bg-gray-400">Submit request</button>
                                                        <button type="button" onClick={() => setCorrectionId("")} className="rounded border px-3 py-2">Cancel</button>
                                                    </div>
                                                </form>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
};

export default EmployeeAttendance;
