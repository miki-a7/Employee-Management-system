 import { fetchdepartments } from '../../../utils/EmployeeHelper'
import React,{ useState , useEffect} from 'react'
import axios from "../../../utils/apiClient.js";
import { useNavigate } from 'react-router-dom'

const Add = () => {
    const [formData, setFormData] = useState({})
    const [departments, setDepartments] = useState([])
    const [loading, setLoading] = useState(false)
    const navigate = useNavigate()

    useEffect(() => {
        const getDepartments = async () => {
            const departmentsData = await fetchdepartments()
            setDepartments(departmentsData || [])
        }
        getDepartments()
    }, [])

    const handleChange = (e) => {
        const { name, value, files } = e.target
        if (name === "image") {
            setFormData((prevData) => {
                const nextData = { ...prevData }
                if (files?.[0]) {
                    nextData.image = files[0]
                } else {
                    delete nextData.image
                }
                return nextData
            })
        } else {
            setFormData((prevData) => ({ ...prevData, [name]: value }))
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)

        const formDataObj = new FormData()

        Object.keys(formData).forEach((key) => {
            formDataObj.append(key, formData[key])
        })
        try {
            const response = await axios.post("/api/employee/add", formDataObj, {
                headers: {
                    "Authorization": `Bearer ${localStorage.getItem('token')}`,
                }
            })
            if (response.data.success) {
                navigate("/admin-dashboard/employees")
            }
        } catch (error) {
            if (error.response && !error.response.data.success) {
                alert(error.response.data.error)
            } else {
                alert("An error occurred")
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className='mx-auto mt-5 w-full max-w-4xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8'>
            <h2 className='mb-6 text-xl font-bold sm:text-2xl'>Add new Employee</h2>
            <form onSubmit={handleSubmit}>
                <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    {/* Name */}
                    <div>
                        <label className='block text-sm font-medium text-gray-700'>Name</label>
                        <input 
                            type="text" 
                            name="name" 
                            onChange={handleChange}
                            placeholder='Insert Name'  
                            className='mt-1 p-2 block w-full border-gray-300 rounded-md border' 
                            required
                        />
                    </div>
                    
                    {/* Email */}
                    <div>
                        <label className='block text-sm font-medium text-gray-700'>Email</label>
                        <input 
                            type="email" 
                            name="email" 
                            onChange={handleChange}
                            placeholder='Insert Email'  
                            className='mt-1 p-2 block w-full border-gray-300 rounded-md border' 
                            required
                        />
                    </div>
                    
                    {/* Employee ID */}
                    <div>
                        <label className='block text-sm font-medium text-gray-700'>Employee ID</label>
                        <input 
                            type="text" 
                            name='employeeId'
                            onChange={handleChange} 
                            placeholder='Employee ID' 
                            className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                            required
                        />
                    </div>
                    
                    {/* Date of Birth */}
                    <div>
                        <label className='block text-sm font-medium text-gray-700'>Date of Birth</label>
                        <input 
                            type="date" 
                            name="dob" 
                            onChange={handleChange}
                            placeholder='DOB' 
                            className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                            required
                        />
                    </div>
                    
                    {/* Gender */}
                    <div>
                        <label className='block text-sm font-medium text-gray-700'>Gender</label>
                        <select 
                            name="gender" 
                            onChange={handleChange}
                            className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                            required
                        >
                            <option value="">Select Gender</option>
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                        </select>
                    </div>
                    
                    {/* Marital Status */}
                    <div>
                        <label className='block text-sm font-medium text-gray-700'>Martial Status</label>
                        <select 
                            name="maritalStatus"  
                            onChange={handleChange}
                            className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                            required
                        >
                            <option value="">Select Status</option>
                            <option value="single">Single</option>
                            <option value="married">Married</option>
                        </select>
                    </div>
                    
                    {/* Designation */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Designation</label>
                        <input 
                            type="text" 
                            name="designation" 
                            onChange={handleChange}
                            placeholder='Designation' 
                            className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                            required
                        />
                    </div>
                    
                    {/* Department */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Department</label>
                        <select 
                            name="department"  
                            onChange={handleChange} 
                            className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                            required
                        >
                            <option value="">Select Department</option>
                            {departments.map(dep => (
                                <option key={dep._id} value={dep._id}>{dep.dep_name}</option>
                            ))}
                        </select>
                    </div>
                    
                    {/* Salary */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Salary</label>
                        <input 
                            type="number" 
                            name="Salary" 
                            onChange={handleChange}
                            placeholder='Salary' 
                            className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                            required
                        />
                    </div>
                </div>
                
                {/* Password */}
                <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700">Password</label>
                    <input 
                        type="password"  
                        name='password' 
                        onChange={handleChange}
                        placeholder='*****' 
                        className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                        required
                    />
                </div>

                {/* Role */}
                <div className="mt-4">
                    <label className='block text-sm font-medium text-gray-700'>Role</label>
                    <select 
                        name="role" 
                        onChange={handleChange}
                        className='mt-1 p-2 block w-full border border-gray-300 rounded-md'
                        required
                    >
                        <option value="">Select Role</option>
                        <option value="admin">Admin</option>
                        <option value="employee">Employee</option>
                    </select>
                </div>

                {/* Upload Image */}
                <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700">Upload Image</label>
                    <input 
                        type="file" 
                        name='image'  
                        onChange={handleChange}
                        accept='image/jpeg,image/png,image/webp'
                        className='mt-1 p-2 block w-full border border-gray-300 rounded-md'
                    />
                </div>

                <button 
                    type="submit" 
                    disabled={loading}
                    className='w-full mt-6 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-md disabled:bg-gray-400'
                >
                    {loading ? 'Adding Employee...' : 'Add Employee'}
                </button>
            </form>
        </div>
    )
}

export default Add;