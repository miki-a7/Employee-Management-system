 import React from "react";
import { Link } from "react-router-dom";
import DataTable from "react-data-table-component";
import { columns, DepartmentButtons } from "../../../utils/DepartmentHelper";
import { useCallback, useEffect, useState } from "react";
import axios from "../../../utils/apiClient.js";

const DepartmentList = () => {
    const [departments, setDepartments] = useState([])
    const [depLoading, setDepLoading] = useState(false)
    const [filteredDepartments, setFilteredDepartments] = useState([])

    const onDepartmentDelete = useCallback((id) => {
        setDepartments((current) => current.filter((department) => department._id !== id));
        setFilteredDepartments((current) => current.filter((department) => department._id !== id));
    }, []);

    useEffect(() => {
        const fetchdepartments = async () => {
            setDepLoading(true)
            try {
                const response = await axios.get('/api/department', {
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                if (response.data.success) {
                    let sno = 1;
                    const data = response.data.departments.map((dep) => ({
                        _id: dep._id,
                        sno: sno++,
                        dep_name: dep.dep_name,
                        action: <DepartmentButtons ID={dep._id} onDepartmentDelete={onDepartmentDelete} />,
                    }));
                    setDepartments(data);
                    setFilteredDepartments(data);
                }
            } catch (error) {
                if (error.response && !error.response.data.success) {
                    alert(error.response.data.error)
                }
            } finally {
                setDepLoading(false)
            }
        }
        fetchdepartments();
    }, [onDepartmentDelete])

    const filterDepartments = (e) => {
        const records = departments.filter((dep) =>
            dep.dep_name.toLowerCase().includes(e.target.value.toLowerCase()))
        setFilteredDepartments(records)
    }

    return (
        <>
            {depLoading ? <div>Loading</div> : true}
            <div className="w-full min-w-0 p-4 sm:p-5">
                <div className="text-center">
                    <h3 className="text-xl font-bold sm:text-2xl">Manage Departments</h3>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <input type="text" placeholder="Search By Dep Name" onChange={filterDepartments} className="w-full min-w-0 rounded border px-4 py-2 sm:w-auto" />
                    <Link to="/admin-dashboard/add-department" className="rounded bg-teal-600 px-4 py-2 text-white">
                        Add new Department
                    </Link>
                </div>
                <div className="mt-5 w-full min-w-0 overflow-x-auto">
                    <DataTable
                        columns={columns}
                        data={filteredDepartments}
                        pagination
                    />
                </div>
            </div>
        </>
    )
}

export default DepartmentList;