 import React, { useCallback, useEffect, useState } from "react";
import SummaryCard from "./SummaryCard";
import { FaUsers, FaBuilding, FaMoneyBillWave, FaHourglassHalf, FaCheckCircle, FaTimesCircle } from "react-icons/fa";
 import axios from "axios";

const AdminSummary = () => {
     const [summary, setSummary] = useState(null);
     const [error, setError] = useState("");

     const fetchSummary = useCallback(async () => {
         try {
             const response = await axios.get("http://localhost:5000/api/dashboard/summary", {
                 headers: {
                     Authorization: `Bearer ${localStorage.getItem("token")}`,
                 },
             });
             if (!response.data.success) {
                 throw new Error(response.data.error || "Failed to fetch dashboard summary.");
             }
             setSummary(response.data.summary);
             setError("");
         } catch (fetchError) {
             console.error("Failed to load dashboard summary:", fetchError);
             setError(fetchError.response?.data?.error || fetchError.message || "Failed to load dashboard summary.");
         }
     }, []);

     useEffect(() => {
         fetchSummary();
         const intervalId = window.setInterval(fetchSummary, 30000);
         window.addEventListener("focus", fetchSummary);
         return () => {
             window.clearInterval(intervalId);
             window.removeEventListener("focus", fetchSummary);
         };
     }, [fetchSummary]);

     const value = (key) => {
         if (summary) return summary[key];
         return error ? "Unavailable" : "Loading...";
     };

    return(
      <div className="p-4 sm:p-6">
         <h3 className="text-xl font-bold sm:text-2xl">Dashboard Overview</h3>
         {error && <p role="alert" className="mt-3 text-red-600">{error}</p>}
         <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 sm:mt-6">
             <SummaryCard icon={<FaUsers/>} text="Total Employees" number={value("totalEmployees")} color="bg-teal-600" />
             <SummaryCard icon={<FaBuilding/>} text="Total Departments" number={value("totalDepartments")} color="bg-yellow-600"/>
             <SummaryCard icon={<FaMoneyBillWave/>} text="Monthly Salary" number={summary ? `$${Number(summary.monthlySalary).toLocaleString()}` : value("monthlySalary")} color="bg-red-600"/>
        </div>
        <div className="mt-8 sm:mt-12">
            <h4 className="text-center text-xl font-bold sm:text-2xl">Leave Details</h4>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:mt-6 sm:gap-6">
                 <SummaryCard icon={<FaCheckCircle/>} text="Leave Applied" number={value("leaveApplied")} color="bg-teal-600" />
                 <SummaryCard icon={<FaCheckCircle/>} text="Leave Approved" number={value("leaveApproved")} color="bg-green-600" />
                 <SummaryCard icon={<FaHourglassHalf/>} text="Leave Pending" number={value("leavePending")} color="bg-yellow-600" />
                 <SummaryCard icon={<FaTimesCircle/>} text="Leave Rejected" number={value("leaveRejected")} color="bg-red-600" />
            </div>
        </div>
      </div>  
    )
}

export default AdminSummary;