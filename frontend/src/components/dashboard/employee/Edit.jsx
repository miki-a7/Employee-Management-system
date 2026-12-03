  import { fetchdepartments } from '../../../utils/EmployeeHelper'
 import React,{ useState , useEffect} from 'react'
 import axios from 'axios'
 import { useParams } from 'react-router-dom'
 import { useNavigate } from 'react-router-dom'
 
 const  Edit = () => {
      
     const [employee, setEmployee] = useState(null)
     const [loading, setLoading] = useState(false)
     const navigate = useNavigate()
     const[departments,setDepartments]=useState(null)
     const {id}=useParams()
     
  useEffect(() => {
         const getDepartments = async () => {
             const departmentsData = await fetchdepartments()
             setDepartments(departmentsData || [])
         }
         getDepartments()
     }, [])
     useEffect(() => {
           
      

        const fetchEmployee = async () => {
             
            try {
                const response = await axios.get(`http://localhost:5000/api/employee/${id}`, {
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                if (response.data.success) {
                    const employee=response.data.employee
                    setEmployee({
                        name:employee.userId?.name || '',
                        employeeId:employee.employeeId || '',
                        maritalStatus:employee.maritalStatus || '',
                        designation:employee.designation || '',
                        Salary:employee.Salary ?? '',
                        department:employee.department?._id || ''
                    });
                }
            } catch (error) {
                if (error.response && !error.response.data.success) {
                    alert(error.response.data.error);
                }
            }  
        };
         fetchEmployee();
    }, [id]);
    
      
 
     const handleChange = (e) => {
         const { name, value} = e.target
        
             setEmployee((prevData) => ({ ...prevData, [name]: value }))
         
     }
 
     const handleSubmit = async (e) => {
         e.preventDefault()
         setLoading(true)
         try {
             const response = await axios.put(`http://localhost:5000/api/employee/${id}`, employee, {
                 headers: {
                     "Authorization": `Bearer ${localStorage.getItem('token')}`,
                     "Content-Type": "application/json"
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
<>{departments && employee ? (

         <div className='mx-auto mt-5 w-full max-w-4xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8'>
             <h2 className='mb-6 text-xl font-bold sm:text-2xl'>Edit Employee</h2>
             <form onSubmit={handleSubmit}>
                 <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                     {/* Name */}
                     <div>
                         <label className='block text-sm font-medium text-gray-700'>Name</label>
                         <input 
                             type="text" 
                             name="name" 
                             value={employee.name}
                             onChange={handleChange}
                             placeholder='Insert Name'  
                             className='mt-1 p-2 block w-full border-gray-300 rounded-md border' 
                             required
                         />
                     </div>

                     {/* Employee ID */}
                     <div>
                         <label className='block text-sm font-medium text-gray-700'>Employee ID</label>
                         <input
                             type="text"
                             name="employeeId"
                             value={employee.employeeId}
                             onChange={handleChange}
                             placeholder="Employee ID"
                             className='mt-1 p-2 block w-full border-gray-300 rounded-md border'
                             required
                         />
                     </div>
                    
                     
                     {/* Marital Status */}
                     <div>
                         <label className='block text-sm font-medium text-gray-700'>Martial Status</label>
                         <select 
                             name="maritalStatus"  
                             onChange={handleChange}
                             value={employee.maritalStatus}
                             placeholder='Marital Status'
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
                             value={employee.designation}
                             placeholder='Designation' 
                             className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                             required
                         />
                     </div>
                    
                     
                     {/* Salary */}
                     <div>
                         <label className="block text-sm font-medium text-gray-700">Salary</label>
                         <input 
                             type="number" 
                             name="Salary" 
                             onChange={handleChange}
                             value={employee.Salary}
                             placeholder='Salary' 
                             className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                             required
                         />
                     </div>
                      
                     {/* Department */}
                     <div className='col-span-1 md:col-span-2'>
                         <label className="block text-sm font-medium text-gray-700">Department</label>
                         <select 
                             name="department"  
                             onChange={handleChange} 
                             value={employee.department}
                             className='mt-1 p-2 block w-full border border-gray-300 rounded-md' 
                             required
                         >
                             <option value="">Select Department</option>
                             {departments.map(dep => (
                                 <option key={dep._id} value={dep._id}>{dep.dep_name}</option>
                             ))}
                         </select>
                     </div>
                 </div>
                 
           
 
                 <button 
                     type="submit" 
                     disabled={loading}
                     className='w-full mt-6 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-md disabled:bg-gray-400'
                 >  {loading ? 'updating...' : 'Edit Employee'}
                 </button>
             </form>
         </div>
         ): <div>Loading ...</div>}</>
     )
 }
 
 export default  Edit;