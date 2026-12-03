import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";

const statuses = ["All", "Pending", "Approved", "Rejected"];

const Table = () => {
    const [leaves, setLeaves] = useState([]);
    const [status, setStatus] = useState("All");
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchParams, setSearchParams] = useSearchParams();
    const employeeFilter = searchParams.get("employeeId") || "";
    const [updatingLeaveId, setUpdatingLeaveId] = useState("");

    useEffect(() => {
        const fetchLeaves = async () => {
            try {
                const response = await axios.get("http://localhost:5000/api/leave", {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                });
                if (!response.data.success) {
                    throw new Error(response.data.error || "Failed to fetch leave requests.");
                }
                setLeaves(response.data.leaves || []);
            } catch (fetchError) {
                console.error("Failed to load leave requests:", fetchError);
                setError(fetchError.response?.data?.error || fetchError.message || "Failed to load leave requests.");
            } finally {
                setLoading(false);
            }
        };

        fetchLeaves();
    }, []);

    const filteredLeaves = useMemo(() => {
        const query = search.trim().toLowerCase();
        return leaves.filter((leave) => {
            const employee = leave.employeeId;
            const matchesStatus = status === "All" || leave.status === status;
            const matchesEmployee = !employeeFilter || String(employee?._id) === employeeFilter;
            const searchableText = [
                employee?.userId?.name,
                employee?.employeeId,
                employee?.department?.dep_name,
                leave.leaveType,
                leave.reason,
            ].filter(Boolean).join(" ").toLowerCase();
            return matchesStatus && matchesEmployee && (!query || searchableText.includes(query));
        });
    }, [employeeFilter, leaves, search, status]);

    const updateLeaveStatus = async (leaveId, nextStatus) => {
        setUpdatingLeaveId(leaveId);
        try {
            const response = await axios.patch(
                `http://localhost:5000/api/leave/${leaveId}/status`,
                { status: nextStatus },
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );
            if (!response.data.success) {
                throw new Error(response.data.error || "Failed to update leave status.");
            }
            setLeaves((currentLeaves) => currentLeaves.map((leave) => (
                leave._id === leaveId ? { ...leave, status: response.data.leave.status } : leave
            )));
        } catch (updateError) {
            console.error("Failed to update leave status:", updateError);
            alert(updateError.response?.data?.error || updateError.message || "Failed to update leave status.");
        } finally {
            setUpdatingLeaveId("");
        }
    };

    return (
        <div className="w-full min-w-0 p-4 sm:p-6">
            <div className="text-center">
                <h3 className="text-xl font-bold sm:text-2xl">Manage Leaves</h3>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search employee, ID, department, or leave"
                    className="w-full min-w-0 rounded border px-4 py-2 sm:w-auto"
                    aria-label="Search leave requests"
                />
                <div className="flex flex-wrap gap-2">
                    {statuses.map((leaveStatus) => (
                        <button
                            key={leaveStatus}
                            type="button"
                            onClick={() => setStatus(leaveStatus)}
                            aria-pressed={status === leaveStatus}
                            className={`px-3 py-1 text-white rounded ${
                                status === leaveStatus ? "bg-teal-800" : "bg-teal-600 hover:bg-teal-700"
                            }`}
                        >
                            {leaveStatus}
                        </button>
                    ))}
                </div>
            </div>
            {employeeFilter && (
                <button
                    type="button"
                    onClick={() => setSearchParams({})}
                    className="mt-3 inline-flex items-center justify-center rounded border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                >
                    Clear employee filter
                </button>
            )}

            {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}

            <div className="mt-6 w-full min-w-0 max-w-full overflow-x-auto rounded bg-white shadow">
                <table className="w-full min-w-[900px] text-left text-sm text-gray-700">
                    <thead className="text-xs uppercase bg-gray-50 border-b">
                        <tr>
                            <th className="px-4 py-3">Employee ID</th>
                            <th className="px-4 py-3">Employee</th>
                            <th className="px-4 py-3">Department</th>
                            <th className="px-4 py-3">Leave Type</th>
                            <th className="px-4 py-3">From</th>
                            <th className="px-4 py-3">To</th>
                            <th className="px-4 py-3">Reason</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td className="px-4 py-6 text-center" colSpan="9">Loading leave requests...</td></tr>
                        ) : filteredLeaves.length === 0 ? (
                            <tr><td className="px-4 py-6 text-center" colSpan="9">
                                {error ? "Unable to load leave requests." : "No leaves to display."}
                            </td></tr>
                        ) : filteredLeaves.map((leave) => (
                            <tr key={leave._id} className="border-b">
                                <td className="px-4 py-3">{leave.employeeId?.employeeId || "N/A"}</td>
                                <td className="px-4 py-3">{leave.employeeId?.userId?.name || "Unknown"}</td>
                                <td className="px-4 py-3">{leave.employeeId?.department?.dep_name || "Not assigned"}</td>
                                <td className="px-4 py-3">{leave.leaveType}</td>
                                <td className="px-4 py-3">{new Date(leave.startDate).toLocaleDateString()}</td>
                                <td className="px-4 py-3">{new Date(leave.endDate).toLocaleDateString()}</td>
                                <td className="px-4 py-3">{leave.reason}</td>
                                <td className="px-4 py-3">{leave.status}</td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                    {leave.status === "Pending" ? (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => updateLeaveStatus(leave._id, "Approved")}
                                                disabled={Boolean(updatingLeaveId)}
                                                className="mr-2 px-2 py-1 bg-green-600 text-white rounded disabled:opacity-50"
                                            >
                                                Approve
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => updateLeaveStatus(leave._id, "Rejected")}
                                                disabled={Boolean(updatingLeaveId)}
                                                className="px-2 py-1 bg-red-600 text-white rounded disabled:opacity-50"
                                            >
                                                Reject
                                            </button>
                                        </>
                                    ) : "—"}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default Table;
