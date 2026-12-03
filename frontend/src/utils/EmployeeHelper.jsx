 import DepartmentList from "../components/dashboard/department/DepartmentList";
import axios from "axios";
import { useNavigate } from "react-router-dom";
 export const columns = [
    {
        name: "S No",
        selector: (row) => row.sno,
        width:"70px"
    },
     {
        name: " Image",
        selector: (row) => row.profileImage,
         width:"90px"
    },
    {
        name: "Name",
        selector: (row) => row.name,
        sortable: true,
        width:"100px"
    },
    {
        name: "Employee ID",
        selector: (row) => row.employeeId,
        sortable: true,
        width:"130px"
    },
    {
        name: "DOB",
        selector: (row) => row.dob,
        width:'130px',
        sortable:true
         
    },
    {
        name: "Department",
        selector: (row) => row.dep_name,
        width:'120px'
         
    },
   
    {
        name: "Action",
        selector: (row) => row.action,
        center:'true'
    },
]


  export const fetchdepartments = async () => {
            let  departments
            try {
                const response = await axios.get('http://localhost:5000/api/department', {
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                if (response.data.success) {
                    departments=response.data.departments
                }
            } catch (error) {
                if (error.response && !error.response.data.success) {
                    alert(error.response.data.error)
                }
            }  
            return departments
        };



export const getEmployees = async (id) => {
    try {
        const response = await axios.get(`http://localhost:5000/api/employee/department/${id}`, {
            headers: {
                "Authorization": `Bearer ${localStorage.getItem('token')}`,
            },
        });
        if (response.data.success) {
            return response.data.employees; // Return directly
        }
        return []; // Return empty array if not successful
    } catch (error) {
        console.error("Error fetching employees:", error);
        if (error.response && !error.response.data.success) {
            alert(error.response.data.error);
        }
        return []; // Always return an array
    }
};
  

        export const EmployeeButtons = ({ Id, onDelete }) => {
    const navigate = useNavigate()
          const buttonClassName = "inline-flex h-11 w-16 shrink-0 items-center justify-center rounded px-2 text-xs font-medium text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"

    return (
        <div className="flex flex-wrap gap-2 my-4">
            <button 
                      type="button"
                      className={`${buttonClassName} bg-teal-600 focus-visible:outline-teal-600`}
                onClick={() => navigate(`/admin-dashboard/employees/${Id}`)}
            >
                 View 
            </button>
            <button 
                      type="button"
                      className={`${buttonClassName} bg-blue-600 focus-visible:outline-blue-600`}
                 onClick={()=> navigate(`/admin-dashboard/employees/edit/${Id}`)}
            >
                 Edit 
            </button>
            <button 
                      type="button"
                      className={`${buttonClassName} bg-yellow-600 focus-visible:outline-yellow-600`}
                  onClick={()=> navigate(`/admin-dashboard/employees/salary/${Id}`)}
            >
                   Salary
            </button>
            <button 
                      type="button"
                      className={`${buttonClassName} bg-red-600 focus-visible:outline-red-600`}
                onClick={() => onDelete(Id)}
            >
                    Delete
            </button>
            <button
                      type="button"
                      className={`${buttonClassName} bg-purple-600 focus-visible:outline-purple-600`}
                onClick={() => navigate(`/admin-dashboard/leaves?employeeId=${encodeURIComponent(Id)}`)}
            >
                    Leave
            </button>
        </div>
    )
}