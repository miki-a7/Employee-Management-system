import React from "react";
import { useAuth } from "../../context/authContext.jsx";
import { FaBars } from "react-icons/fa";

const Navbar=({ onMenuClick, menuOpen = false })=>{
    const {user,logout}=useAuth();
    return(

        <header className="sticky top-0 z-20 flex h-12 w-full min-w-0 shrink-0 items-center justify-between bg-teal-600 px-3 text-white shadow-sm sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
                {onMenuClick && (
                    <button
                        type="button"
                        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                        aria-expanded={menuOpen}
                        onClick={onMenuClick}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded hover:bg-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white lg:hidden"
                    >
                        <FaBars aria-hidden="true" />
                    </button>
                )}
                <p className="min-w-0 truncate">Welcome {user?.name}</p>
            </div>
            <button className="ml-3 min-h-10 shrink-0 rounded bg-teal-700 px-4 py-1 hover:bg-teal-800" onClick={logout}>Logout</button>
        </header>
    )
}
export default Navbar