import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import bcrypt from 'bcrypt';

const login= async (req, res)=>{
try{
   const {email, password}=req.body;
   if(typeof email!=="string" || typeof password!=="string" || !email.trim() || !password){
    return res.status(400).json({success:false, error:"Email and password are required"})
   }
   const normalizedEmail=email.trim().toLowerCase()
   const user=await User.findOne({
    $expr:{
        $eq:[
            {$toLower:{$trim:{input:"$email"}}},
            normalizedEmail
        ]
    }
   })
   if(!user){
    return res.status(404).json({success:false, error:"user not found"})
   }
   const isMatch=await bcrypt.compare(password, user.password)
   if(!isMatch){
        return res.status(401).json({success:false, error:"Wrong password"})
   }

   const token=jwt.sign({ _id:user._id, role:user.role},
   process.env.JWT_KEY,{expiresIn:"10d"}

);

res.status(200).json({success:true, token, user:{_id:user._id, name:user.name, role:user.role},
});
} catch(error){
       console.error("Login failed:", error.name || "Error")
       res.status(500).json({success:false, error:"Unable to sign in"})
    }
};
const verify=(req,res)=>{


 
      return res.status(200).json({success:true, user:req.user})
}

export {login,verify};