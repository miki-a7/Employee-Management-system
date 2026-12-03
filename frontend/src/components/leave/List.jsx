  import { useEffect, useState } from 'react'
  import { Link } from 'react-router-dom'
import DataTable from 'react-data-table-component'
import axios from 'axios'
import { useAuth } from '../../context/authContext'
 
const List = () => {
const {user}=useAuth()
const [leaves,setLeaves]=useState([])
   let sno=1;
  useEffect(() => {
       if (!user?._id) return;

        const fetchLeaves = async () => {
            try {
                const response = await axios.get(`http://localhost:5000/api/leave/${user._id}`, { 
                     
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                if (response.data.success) {
                    setLeaves(response.data.leaves);
 
                }
            } catch (error) {
                if (error.response && !error.response.data.success) {
                    alert(error.message);
                }
            }  
        };
        fetchLeaves();
    }, [user?._id]);



            
  return (
    <div className='w-full min-w-0 p-4 sm:p-6'>
       <div className="text-center">
                    <h3 className="text-xl font-bold sm:text-2xl">Manage Leaves</h3>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <input type="text" placeholder="Search By Dep Name" className="w-full min-w-0 rounded border px-4 py-2 sm:w-auto" />
                    <Link to="/employee-dashboard/add-leave" className="rounded bg-teal-600 px-4 py-2 text-white">
                        Add new   Leave
                    </Link>
               
 
                </div>

   <div className="mt-6 w-full min-w-0 overflow-x-auto rounded bg-white">
   <table className='w-full min-w-[650px] text-left text-sm text-gray-500'>
                            <thead className='text-xs text-gray-700 uppercase bg-gray-50 border border-gray-200'>
                                <tr>
                                    <th className='px-6 py-3'>SNO</th>
                                    <th className='px-6 py-3'>Leave Type</th>
                                    <th className='px-6 py-3'>From</th>
                                    <th className='px-6 py-3'>To</th>
                                    <th className='px-6 py-3'>Description</th>
                                    <th className='px-6 py-3'>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {leaves.map((leave) => (
                                    <tr key={leave._id} className='bg-white border-b dark:bg-gray-800 dark:border-gray-700'>
                                        <td className='px-6 py-3'>{sno++}</td>
                                        <td className='px-6 py-3'>{leave.leaveType}</td>
                                        <td className='px-6 py-3'>{new Date(leave.startDate).toLocaleDateString()}</td>
                                        <td className='px-6 py-3'>{new Date(leave.endDate).toLocaleDateString()}</td>
                                        <td className='px-6 py-3'>{leave.reason}</td>
                                        <td className='px-6 py-3'>{leave.status}</td>
 
                                    </tr>
                                ))}
                            </tbody>
                        </table>
   </div>

    </div>
  )
}

export default List
