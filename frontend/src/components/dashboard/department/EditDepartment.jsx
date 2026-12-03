 import React from "react";
import {useState, useEffect } from "react";
import axios from "axios";
import {useParams, useNavigate } from "react-router-dom";

const EditDepartment = () => {
    const { id } = useParams();
    const [department, setDepartment] = useState({

    });
    const [depLoading, setDepLoading] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        if (!id) {
            console.error("No ID found in URL");
            navigate("/admin-dashboard/departments");
            return;
        }

        const fetchDepartment = async () => {
            setDepLoading(true);
            try {
                const response = await axios.get(`http://localhost:5000/api/department/${id}`, {
                    headers: {
                        "Authorization": `Bearer ${localStorage.getItem('token')}`,
                    },
                });
                if (response.data.success) {
                    setDepartment(response.data.department);
                }
            } catch (error) {
                if (error.response && !error.response.data.success) {
                    alert(error.response.data.error);
                }
            } finally {
                setDepLoading(false);
            }
        };
        fetchDepartment();
    }, [id, navigate]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setDepartment({ ...department, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const response = await axios.put(`http://localhost:5000/api/department/${id}`, department, {
                headers: {
                    "Authorization": `Bearer ${localStorage.getItem('token')}`
                }
            });
            if (response.data.success) {
                navigate("/admin-dashboard/departments");
            }
        } catch (error) {
            if (error.response && !error.response.data.success)
                alert(error.response.data.error);
        }
    };

    return (
        <>
            {depLoading ? <div>Loading...</div> :
                <div className="mx-auto mt-5 w-full max-w-3xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8">
                    <h2 className="mb-6 text-center text-xl font-bold sm:text-2xl">Edit Department</h2>
                    <form onSubmit={handleSubmit}>
                        <div>
                            <label htmlFor="dep_name" className="block text-sm font-medium text-gray-700">Department Name</label>
                            <input
                                type="text"
                                name="dep_name"
                                value={department.dep_name || ''}
                                placeholder="Enter Dep Name"
                                onChange={handleChange}
                                required
                                className="mt-1 w-full p-2 border border-gray-300 rounded-md"
                            />
                        </div>
                        <div className="mt-3">
                            <label htmlFor="description" className="block text-sm font-medium text-gray-700">Description</label>
                            <textarea
                                name="description"
                                onChange={handleChange}
                                placeholder="Description"
                                rows="4"
                                value={department.description || ''}
                                className="mt-1 p-2 block w-full border border-gray-300 rounded-md"
                            ></textarea>
                        </div>
                        <button className="w-full mt-4 bg-teal-600 text-white py-2 rounded-md hover:bg-teal-700">
                            Edit Department
                        </button>
                    </form>
                </div>
            }
        </>
    );
};

export default EditDepartment;