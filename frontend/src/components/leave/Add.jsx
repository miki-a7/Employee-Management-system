 import React, { useState } from 'react'; // Added React import
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/authContext';
import axios from 'axios';

const AddLeave = () => {
    const { user } = useAuth();
    const [leave, setLeave] = useState({
        userId: user._id,
        leaveType: "",
        startDate: "",
        endDate: "",
        reason: ""
    });

    const navigate = useNavigate();

    const handleChange = (e) => {
        const { name, value } = e.target;
        setLeave((prevState) => ({ ...prevState, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const response = await axios.post(`http://localhost:5000/api/leave/add`,  
                {
                userId: user._id,   
                leaveType: leave.leaveType,
                startDate: leave.startDate,
                endDate: leave.endDate,
                reason: leave.reason
            }, 
                
                
                {


                headers: {
                    "Authorization": `Bearer ${localStorage.getItem('token')}`,
                },
            });
            if (response.data.success) {
                alert('Leave request submitted successfully!');
                navigate('/employee-dashboard/leaves');
            }
        } catch (error) {
            console.error("Leave submission error:", error);
            if (error.response && !error.response.data.success) {
                alert(error.response.data.error);
            } else {
                alert('Failed to submit leave request. Please try again.');
            }
        }
    };

    return (
        <div className="mx-auto mt-5 w-full max-w-4xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8">
            <h2 className='mb-6 text-xl font-bold sm:text-2xl'>Request for Leave</h2>
            <form onSubmit={handleSubmit}>
                <div className='flex flex-col space-y-4'>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">
                            Leave type
                        </label>
                        <select name="leaveType" value={leave.leaveType} onChange={handleChange} className="mt-1 p-2 block w-full border border-gray-300 rounded-md" required>
                            <option value="">Select Leave Type</option>
                            <option value="Sick Leave">Sick Leave</option>
                            <option value="Casual Leave">Casual Leave</option>
                            <option value="Annual Leave">Annual Leave</option>
                        </select>
                    </div>
                    <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">From Date</label>
                            <input type="date" name="startDate" value={leave.startDate} onChange={handleChange} className='mt-1 p-2 block w-full border border-gray-300 rounded-md' required />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">To Date</label>
                            <input type="date" name="endDate" value={leave.endDate} onChange={handleChange} className='mt-1 p-2 block w-full border border-gray-300 rounded-md' required />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Description</label>
                        <textarea name="reason" placeholder='Reason' value={leave.reason} onChange={handleChange} className='w-full border border-gray-300 p-2 rounded-md' rows="4" required></textarea>
                    </div>
                </div>
                <button type="submit" className='w-full mt-6 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded'>
                    Request Leave
                </button>
            </form>
        </div>
    );
};

export default AddLeave;