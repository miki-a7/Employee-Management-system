 import { useNavigate } from "react-router-dom"
import axios from "axios"

export const columns = [
    {
        name: "S No",
        selector: (row) => row.sno,
    },
    {
        name: "Department Name",
        selector: (row) => row.dep_name,
        sortable: true
    },
    {
        name: "Action",
        selector: (row) => row.action,
    },
]

export const DepartmentButtons = ({ ID, onDepartmentDelete }) => {
    const navigate = useNavigate()
    
    const handleDelete = async (id) => {
        const confirm = window.confirm("Do you want to delete?")
        if (confirm) {
            try {
                const response = await axios.delete(`http://localhost:5000/api/department/${id}`, {
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                if (response.data.success) {
                    onDepartmentDelete(id)
                }
            } catch (error) {
                if (error.response && !error.response.data.success) {
                    alert(error.response.data.error)
                }
            }
        }
    }
    
    return (
        <div className="flex flex-wrap gap-2 py-2">
            <button 
                className="min-h-10 rounded bg-teal-600 px-3 py-2 text-white" 
                onClick={() => navigate(`/admin-dashboard/department/${ID}`)}
            >
                Edit 
            </button>
            <button 
                className="min-h-10 rounded bg-red-600 px-3 py-2 text-white" 
                onClick={() => handleDelete(ID)}
            >
                Delete 
            </button>
        </div>
    )
}