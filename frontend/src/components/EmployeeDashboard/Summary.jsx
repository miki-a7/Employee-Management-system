import React, { useEffect, useState } from "react";
import { FaUser } from 'react-icons/fa'
import axios from "axios";
import { useAuth } from "../../context/authContext";
import Notifications from "./Notifications";

const SummaryCard=()=>{
    const {user}= useAuth()
    const [employeeId, setEmployeeId] = useState("");
    const [loadingEmployee, setLoadingEmployee] = useState(true);

    useEffect(() => {
        const fetchEmployee = async () => {
            try {
                const response = await axios.get(`http://localhost:5000/api/employee/${user._id}`, {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                });
                setEmployeeId(response.data.employee?.employeeId || "");
            } catch (error) {
                console.error("Failed to load employee ID:", error);
            } finally {
                setLoadingEmployee(false);
            }
        };

        if (user?._id) fetchEmployee();
        else setLoadingEmployee(false);
    }, [user?._id]);

return(
    <>
    <div className="p-4 sm:p-6">
    <div className="flex min-w-0 rounded bg-white">
         <div className={`text-3xl flex justify-center items-center bg-teal-600   text-white px-4`}>
<FaUser/>
         </div>
         <div className="min-w-0 py-2 pl-4 pr-3">
            <p className="text-lg font-semibold">Welcome Back</p>
            <p className="break-words text-lg font-bold sm:text-xl">{user.name}</p>
            <p className="break-words text-sm text-gray-600">
                Employee ID: {loadingEmployee ? "Loading..." : employeeId || "Not assigned"}
            </p>
         </div>
    </div>
</div>
{user?.role === "employee" && <Notifications />}
</>


)

}

export default SummaryCard