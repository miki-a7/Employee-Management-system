
import  axios from "axios";
import React, { useState } from "react";
 import {useAuth} from "../context/authContext.jsx"
import { useNavigate } from "react-router-dom";

const Login=()  => {
    const [email, setEmail]=useState('');
    const [password, setPassword]=useState('');
    const [error, setError]=useState(null);
    const {login}=useAuth()
const navigate=useNavigate()


    const handleSubmit= async (e)=>{
 
        e.preventDefault();
         
try{
const response=await axios.post(
    "http://localhost:5000/api/auth/login",{email,password}
);
 if(response.data.success){
   login(response.data.user)
   localStorage.setItem("token", response.data.token)
   if(response.data.user.role === "admin"){
navigate('/admin-dashboard')
   }else{
    navigate("/employee-dashboard")
   }

 }
}catch(error){
     if( error.response && error.response.data.error){
setError(error.response.data.error)
     }
     else{
        setError("server Error")
     }
}
    }
    return(
        <div className="flex min-h-dvh flex-col items-center justify-center space-y-6 bg-gradient-to-b from-teal-600 from-50% to-gray-100 to-50% px-4 py-8">
           

            <h2 className="text-center font-sevillana text-2xl text-white sm:text-4xl">Human Resource Management System</h2>
 <div className="w-full max-w-sm border bg-white p-5 shadow sm:p-6">
    <h2 className="text-2x1 font-bold mb-4">Login</h2>

    {error  && <p className="text-red-500">{error}</p>}
            <form onSubmit={handleSubmit}>
            
                <div className="mb-4">
                    <label htmlFor="email" className="block text-gray-700">Email</label>
                    <input type="email" className="w-full px-3 py-2 border" onChange={(e)=> setEmail(e.target.value)} required placeholder="Enter Email" />
                </div>
                <div className="mb-4">
                    <label htmlFor="password" className="block text-gray-700">Password</label>
                    <input type="password"  className="w-full px-3 py-2 border" required onChange={(e)=>  setPassword(e.target.value)} placeholder="********" />
                </div>
               <div className="mb-4 flex items-center justify-between">
    <label className="inline-flex items-center"> 
        <input type="checkbox" className="form-checkbox"/>
        <span className="ml-2 text-gray-700">Remember me</span>
    </label>
    <button
        type="button"
        disabled
        title="Password recovery is not available yet"
        className="rounded border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-500 disabled:cursor-not-allowed disabled:opacity-70"
    >
        Forgot password?
    </button>
</div>
                <div className="mb-4">
                <button type="submit" className="w-full bg-teal-600 text-white py-2">Login</button>
                </div>
            </form>
        </div>
        </div>
    )
}
export default Login;