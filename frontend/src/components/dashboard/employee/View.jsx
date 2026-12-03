 import React, {useEffect,useState} from 'react'
import { useParams } from 'react-router-dom'
import axios from "../../../utils/apiClient.js";
import { getImageUrl } from "../../../utils/apiClient.js";

const View = () => {

    const {id}=useParams()
const [employee, setEmployee]=useState(null)

     useEffect(() => {
      

        const fetchEmployee = async () => {
             
            try {
                const response = await axios.get(`/api/employee/${id}`, {
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                if (response.data.success) {
                    setEmployee(response.data.employee);
                }
            } catch (error) {
                if (error.response && !error.response.data.success) {
                    alert(error.response.data.error);
                }
            }  
        };
         fetchEmployee();
    }, [id]);
    
  return (
    <>{employee ? (
    <div className='mx-auto mt-5 w-full max-w-3xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8'>
      <h2 className='mb-8 text-center text-xl font-bold sm:text-2xl'>Employee Details</h2>
      <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
<div>
    {employee.userId?.profileImage && <img src={getImageUrl(employee.userId.profileImage)} alt="Profile" className="mx-auto h-48 w-48 max-w-full rounded-full object-cover sm:h-64 sm:w-64"/>}
</div>
<div>
<div className='mb-5 flex flex-wrap gap-x-3'>
<p className='text-lg font-bold'>Name:</p>
<p className='font-medium'>{employee.userId.name}</p>
</div>
<div className='mb-5 flex flex-wrap gap-x-3'>
<p className='text-lg font-bold'>Employee ID:</p>
<p className='font-medium'>{employee.employeeId || "Not assigned"}</p>
</div>
<div className='mb-5 flex flex-wrap gap-x-3'>
<p className='text-lg font-bold'>Date of Birth:</p>
<p className='font-medium'>{new Date(employee.dob).toLocaleDateString()}</p>
</div>
<div className='mb-5 flex flex-wrap gap-x-3'>
<p className='text-lg font-bold'>Gender:</p>
<p className='font-medium'>{employee.gender}</p>
</div>

<div className='mb-5 flex flex-wrap gap-x-3'>
<p className='text-lg font-bold'>Department:</p>
<p className='font-medium'>{employee.department?.dep_name || "Not assigned"}</p>
</div>
<div className='mb-5 flex flex-wrap gap-x-3'>
<p className='text-lg font-bold'> Martial Status:</p>
<p className='font-medium'>{employee.maritalStatus}</p>
</div>
</div>
</div>

    </div>
    ) : <div>Loading  ...</div>}</>
  )
}

export default View