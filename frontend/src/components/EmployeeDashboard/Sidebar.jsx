  import React, { useEffect, useState } from "react";
  import axios from "axios";
 import { NavLink } from "react-router-dom";
 import {FaTachometerAlt, FaBuilding, FaCalendarCheck, FaBell, FaCogs, FaMoneyBillWave, FaUsers} from 'react-icons/fa';
 import { useAuth } from "../../context/authContext";
 
 const Sidebar=({ isOpen, onClose })=>{

    const{user}=useAuth()
     const [unreadCount, setUnreadCount] = useState(0)

     useEffect(() => {
         if (user?.role !== "employee") return undefined

         let active = true
         const loadUnreadCount = async () => {
             try {
                 const response = await axios.get("http://localhost:5000/api/notifications?limit=1", {
                     headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                 })
                 if (active) setUnreadCount(response.data.unreadCount || 0)
             } catch (error) {
                 console.error("Could not load unread notification count:", error)
             }
         }

         loadUnreadCount()
         window.addEventListener("notifications:updated", loadUnreadCount)
         const interval = window.setInterval(loadUnreadCount, 30000)
         return () => {
             active = false
             window.removeEventListener("notifications:updated", loadUnreadCount)
             window.clearInterval(interval)
         }
     }, [user?.role])

 return(
 <>
 {isOpen && (
     <button
         type="button"
         aria-label="Close navigation menu"
         className="fixed inset-0 z-30 bg-black/50 lg:hidden"
         onClick={onClose}
     />
 )}
 <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-gray-800 text-white transition-[transform,visibility] duration-200 lg:w-64 ${
     isOpen ? "visible translate-x-0" : "invisible -translate-x-full lg:visible lg:translate-x-0"
 }`}>
     <div className="flex h-12 shrink-0 items-center justify-center bg-teal-600">
         <h3 className="text-center text-2xl font-pacific">Human Resource MS</h3>
     </div>
     <nav className="flex flex-col gap-2 p-2">
      <NavLink to="/employee-dashboard"
   onClick={onClose}
   className={({isActive}) => `${isActive ? "bg-teal-500" : ""} flex items-center gap-4 rounded px-4 py-3 hover:bg-gray-700`}
   end
   >
         <FaTachometerAlt />
         <span>Dashboard</span>
          
      </NavLink>

      <NavLink to="/employee-dashboard/attendance" onClick={onClose} className={({isActive}) => `${isActive ? "bg-teal-500" : ""} flex items-center gap-4 rounded px-4 py-3 hover:bg-gray-700`}>
         <FaCalendarCheck/>
         <span>Attendance</span>
      </NavLink>
 
      <NavLink to="/employee-dashboard/leaves" onClick={onClose} className={({isActive}) => `${isActive ? "bg-teal-500" : ""} flex items-center gap-4 rounded px-4 py-3 hover:bg-gray-700`}>
         <FaBuilding/>
             <span>Leaves</span>
          
      </NavLink>
      <NavLink to={`/employee-dashboard/salary/${user?._id}`} onClick={onClose} className={({isActive}) => `${isActive ? "bg-teal-500" : ""} flex items-center justify-between gap-4 rounded px-4 py-3 hover:bg-gray-700`}
    >
         <span className="flex items-center space-x-4"><FaMoneyBillWave/><span>Salary</span></span>
          
      </NavLink>
     
          
       
      <NavLink to="/employee-dashboard/notifications" onClick={onClose} className={({isActive}) => `${isActive ? "bg-teal-500" : ""} flex items-center justify-between gap-4 rounded px-4 py-3 hover:bg-gray-700`}>
         <span className="flex items-center space-x-4"><FaBell/><span>Notifications</span></span>
         {unreadCount > 0 && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </NavLink>
      <NavLink to={`/employee-dashboard/profile/${user?._id}`} onClick={onClose} className={({isActive}) => `${isActive ? "bg-teal-500" : ""} flex items-center gap-4 rounded px-4 py-3 hover:bg-gray-700`}>
         <FaUsers/>
         <span>My Profile</span>
      </NavLink>
      <NavLink to="/employee-dashboard/setting" onClick={onClose} className={({isActive}) => `${isActive ? "bg-teal-500" : ""} flex items-center gap-4 rounded px-4 py-3 hover:bg-gray-700`}>
         <FaCogs/>
         <span>Settings</span>
      </NavLink>
     </nav>
 </aside>
 </>
 
 )
 
 }
 export default Sidebar