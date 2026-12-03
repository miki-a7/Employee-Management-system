 import React  ,{ useCallback,useEffect,useState } from 'react'
 import { Link } from 'react-router-dom'
import { EmployeeButtons, columns } from '../../../utils/EmployeeHelper.jsx'
import DataTable from 'react-data-table-component'
import axios from "../../../utils/apiClient.js";
import { getImageUrl } from "../../../utils/apiClient.js";

const List = () => {

  const[employees,setEmployees]=useState([])
  const[emploading,setemploading]=useState(false)
  const[error,setError]=useState("")
const[filteredEmployee,setFilteredEmployees]=useState([])
  const handleDelete = useCallback(async (id) => {
      if (!window.confirm("Delete this employee and their related leave and salary records?")) return

      try {
          const response = await axios.delete(`/api/employee/${id}`, {
              headers: {
                  Authorization: `Bearer ${localStorage.getItem("token")}`,
              },
          })
          if (!response.data.success) {
              throw new Error(response.data.error || "Failed to delete employee.")
          }
          setEmployees((current) => current.filter((employee) => employee._id !== id)
              .map((employee, index) => ({ ...employee, sno: index + 1 })))
          setFilteredEmployees((current) => current.filter((employee) => employee._id !== id)
              .map((employee, index) => ({ ...employee, sno: index + 1 })))
      } catch (deleteError) {
          console.error("Failed to delete employee:", deleteError)
          alert(deleteError.response?.data?.error || deleteError.message || "Failed to delete employee.")
      }
  }, [])

  const fetchEmployees = useCallback(async () => {
             setemploading(true)
            try {
                const response = await axios.get('/api/employee', {
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                if (response.data.success) {
                    const data = response.data.employees.map((emp, index) => ({
                        _id: emp._id,
                        sno: index + 1,
                        employeeId: emp.employeeId || "N/A",
                        dep_name: emp.department?.dep_name || "Not assigned",
                        name: emp.userId?.name || "Unknown",
                        dob: emp.dob ? new Date(emp.dob).toDateString() : "N/A",
                        profileImage: emp.userId?.profileImage
                            ? <img width={40} className="w-12 h-12 object-cover rounded-md" src={getImageUrl(emp.userId.profileImage)} alt="" />
                            : "N/A",
                        action:(<EmployeeButtons Id={emp._id} onDelete={handleDelete} />),
                    }));
                    setEmployees(data);
                    setFilteredEmployees(data)
                    setError("")
                }
            } catch (error) {
                console.error("Failed to load employees:", error);
                setError(error.response?.data?.error || "Failed to load employees.");
            } finally {
                 setemploading(false)
            }
  }, [handleDelete])

  useEffect(() => {
      fetchEmployees()
  }, [fetchEmployees])

    const handleFilter=(e)=>{
        const query = e.target.value.toLowerCase()
        const records=employees.filter((emp)=>{
            return [emp.name, emp.employeeId, emp.dep_name]
                .some((value) => value.toLowerCase().includes(query))
        })
        setFilteredEmployees(records)
    }
  return (
    <div className='w-full min-w-0 p-4 sm:p-6'>
       <div className="text-center">
                    <h3 className="text-xl font-bold sm:text-2xl">Manage Employees</h3>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <input type="search" placeholder="Search by name, employee ID, or department" onChange={handleFilter} className="w-full min-w-0 rounded border px-4 py-2 sm:w-auto" />
                    <Link to="/admin-dashboard/add-employee" className="rounded bg-teal-600 px-4 py-2 text-white">
                        Add new employee
                    </Link>
                </div>
                <div className="mt-4 w-full min-w-0 overflow-x-auto">
                  <DataTable
                    columns={columns}
                    data={filteredEmployee}
                    pagination
                    progressPending={emploading}
                    noDataComponent={error || "No employees found."}
                  />
                </div>
    </div>
  )
}

export default List
