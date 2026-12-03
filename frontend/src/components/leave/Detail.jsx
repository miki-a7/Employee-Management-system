 import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'

const Detail = () => {
    const { id } = useParams()
    const [leave, setLeave] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const navigate = useNavigate()

    useEffect(() => {
        const fetchLeave = async () => {
            setLoading(true)
            setError(null)
            try {
                // Try to fetch leave detail
                const response = await axios.get(`http://localhost:5000/api/leave/detail/${id}`, {
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                
                if (response.data.success) {
                    setLeave(response.data.leave);
                } else {
                    setError(response.data.error || "Failed to fetch leave details")
                }
            } catch (error) {
                console.error("Error fetching leave:", error);
                if (error.response && error.response.status === 404) {
                    setError("Leave details endpoint not found. Please check backend routes.");
                } else if (error.response && !error.response.data.success) {
                    setError(error.response.data.error);
                } else {
                    setError("Failed to load leave details.");
                }
            } finally {
                setLoading(false)
            }
        };
        fetchLeave();
    }, [id]);

    // Safe data access functions
    const getEmployeeName = () => {
        if (!leave || !leave.employeeId || !leave.employeeId.userId) return 'N/A';
        return leave.employeeId.userId.name || 'N/A';
    };

    const getEmployeeId = () => {
        if (!leave || !leave.employeeId || !leave.employeeId.userId) return 'N/A';
        return leave.employeeId.userId.employeeId || 'N/A';
    };

    const getDepartmentName = () => {
        if (!leave || !leave.employeeId || !leave.employeeId.department) return 'N/A';
        return leave.employeeId.department.dep_name || 'N/A';
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
                    <p className="mt-2 text-gray-600">Loading leave details...</p>
                </div>
            </div>
        );
    }

    if (error || !leave) {
        return (
            <div className="mx-auto mt-5 w-full max-w-3xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8">
                <div className="text-center text-red-600">
                    <h2 className="text-2xl font-bold mb-4">Error</h2>
                    <p>{error || "Leave not found"}</p>
                    <button 
                        onClick={() => navigate('/admin-dashboard/leaves')} 
                        className="mt-4 px-4 py-2 bg-teal-600 text-white rounded hover:bg-teal-700"
                    >
                        Back to Leaves
                    </button>
                </div>
            </div>
        );
    }

    const startDate = new Date(leave.startDate);
    const endDate = new Date(leave.endDate);
    const durationDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;

    return (
        <div className='mx-auto mt-5 w-full max-w-3xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8'>
            <h2 className='mb-8 text-center text-xl font-bold sm:text-2xl'>Leave Details</h2>
            
            <div className='space-y-4'>
                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                    <div>
                        <p className='text-lg font-bold text-gray-700'>Employee Name:</p>
                        <p className='font-medium text-gray-900'>{getEmployeeName()}</p>
                    </div>
                    <div>
                        <p className='text-lg font-bold text-gray-700'>Employee ID:</p>
                        <p className='font-medium text-gray-900'>{getEmployeeId()}</p>
                    </div>
                </div>
                
                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                    <div>
                        <p className='text-lg font-bold text-gray-700'>Department:</p>
                        <p className='font-medium text-gray-900'>{getDepartmentName()}</p>
                    </div>
                    <div>
                        <p className='text-lg font-bold text-gray-700'>Leave Type:</p>
                        <p className='font-medium text-gray-900'>{leave.leaveType}</p>
                    </div>
                </div>
                
                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                    <div>
                        <p className='text-lg font-bold text-gray-700'>Start Date:</p>
                        <p className='font-medium text-gray-900'>{startDate.toLocaleDateString()}</p>
                    </div>
                    <div>
                        <p className='text-lg font-bold text-gray-700'>End Date:</p>
                        <p className='font-medium text-gray-900'>{endDate.toLocaleDateString()}</p>
                    </div>
                </div>
                
                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                    <div>
                        <p className='text-lg font-bold text-gray-700'>Duration:</p>
                        <p className='font-medium text-gray-900'>{durationDays} day{durationDays > 1 ? 's' : ''}</p>
                    </div>
                    <div>
                        <p className='text-lg font-bold text-gray-700'>Status:</p>
                        <span className={`px-4 py-2 rounded-full text-sm font-medium ${
                            leave.status === 'Approved' ? 'bg-green-100 text-green-800' :
                            leave.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                            leave.status === 'DepartmentApproved' ? 'bg-blue-100 text-blue-800' :
                            leave.status === 'GMApproved' ? 'bg-purple-100 text-purple-800' :
                            'bg-yellow-100 text-yellow-800'
                        }`}>
                            {leave.status.toUpperCase()}
                        </span>
                    </div>
                </div>
                
                <div>
                    <p className='text-lg font-bold text-gray-700'>Reason:</p>
                    <p className='font-medium text-gray-900 mt-2'>{leave.reason}</p>
                </div>
                
                <div>
                    <p className='text-lg font-bold text-gray-700'>Applied On:</p>
                    <p className='font-medium text-gray-900'>
                        {leave.appliedAt ? new Date(leave.appliedAt).toLocaleDateString() : 'N/A'}
                    </p>
                </div>
            </div>
            
            {/* Back Button */}
           <div className="mt-8 pt-6 border-t border-gray-200">
              <button 
                    onClick={() => navigate('/admin-dashboard/leaves')} 
                    className="px-6 py-3 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors duration-200 font-medium"
                >
                  ← Back to Leaves
                </button>
            </div>
        </div>
    )
}

export default Detail; 
 