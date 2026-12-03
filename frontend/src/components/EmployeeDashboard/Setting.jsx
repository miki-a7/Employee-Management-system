 
   import React,{ useState } from 'react'
     import { useNavigate } from 'react-router-dom'
   import { useAuth } from '../../context/authContext'
import axios from 'axios'

   
const Setting = () => {
const navigate=useNavigate();
const{user}=useAuth();
const [setting, setSetting]=useState({
userId:user._id,
oldPassword:"",
newPassword:"",
confirmPassword:"",

});
const [error,setError]=useState(null);


   
       const handleChange = (e) => {
           const { name, value } = e.target;
           setSetting({ ...setting, [name]:value});
       }
 
          const handleSubmit = async (e) => {
           e.preventDefault()
          if(setting.newPassword!==setting.confirmPassword){
            setError("password not matched")
          }else{
            try{
                const response=await axios.put(
                   "http://localhost:5000/api/setting/change-password" ,
                   setting,
                   {
  headers: {
                       "Authorization": `Bearer ${localStorage.getItem('token')}`,
                   },
                }
                )
                 if (response.data.success) {
                   navigate("/admin-dashboard/employees")
                   setError("")
               }


            }catch(error){
                if(error.response && !error.response.data.success){
                    setError(error.response.data.error)

                }
               }
            }
          }
   






    
       return ( 
          
                   <div className='mx-auto mt-5 w-full max-w-3xl rounded-md bg-white p-4 shadow-md sm:mt-10 sm:p-8'>
                       <h2 className='mb-6 text-xl font-bold sm:text-2xl'>Change password</h2>
                       <p className='text-red-500'>{error}</p>
                       <form onSubmit={handleSubmit}>
                           <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                               {/* Department */}
                               <div>
                                   <label className=" text-sm font-medium text-gray-700">Old Password</label>
                                    <input type="password"
                                    name="oldPassword"
                                    placeholder='Change password'
                                    onChange={handleChange}
                                    required
                                    className='mt-l w-full p-2 border border-gray-300 rounded-md'
                    
                                    />
                               </div>
                               <div>
                                   <label className=" text-sm font-medium text-gray-700"> New Password</label>
                                    <input type="password"
                                    name="newPassword"
                                    placeholder='Change password'
                                    onChange={handleChange}
                                    required
                                    className='mt-l w-full p-2 border border-gray-300 rounded-md'
                    
                                    />
                               </div>
                               <div>
                                   <label className=" text-sm font-medium text-gray-700">Confirm Password</label>
                                    <input type="password"
                                    name="confirmPassword"
                                    placeholder='Confirm password'
                                    onChange={handleChange}
                                    required
                                    className='mt-l w-full p-2 border border-gray-300 rounded-md'
                    
                                    />
                               </div>
                               </div>
   <button type="submit" className='w-full mt-6 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded'>Change Password</button>
                               
      
                                
                       </form>
                   </div>
               )  
          
       
   }
   export default Setting
    



