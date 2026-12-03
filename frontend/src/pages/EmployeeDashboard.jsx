import { useEffect, useState } from "react";
import Sidebar from "../components/EmployeeDashboard/Sidebar";
import { Outlet } from "react-router-dom";
import Navbar from "../components/dashboard/Navbar";


const EmployeeDashboard= ()=>{
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        if (!menuOpen) return undefined;
        const closeOnEscape = (event) => {
            if (event.key === "Escape") setMenuOpen(false);
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [menuOpen]);

    return (
        <div className="min-h-dvh w-full overflow-x-clip">
            <Sidebar isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
            <div className="min-w-0 bg-gray-100 lg:ml-64">
                <Navbar onMenuClick={() => setMenuOpen((open) => !open)} menuOpen={menuOpen} />
                <main className="min-h-[calc(100dvh-3rem)] min-w-0">
                    <Outlet/>
                </main>
            </div>
        </div>
    )
}

export default EmployeeDashboard