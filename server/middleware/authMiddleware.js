import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const verifyUser=async (req, res, next)=>{
    try{
const authorization=req.headers.authorization;
if(!authorization || !authorization.startsWith('Bearer ')){
    return res.status(401).json({success:false, error: "token not provided"});
}
const token=authorization.slice(7);
if(!token){
    return res.status(401).json({success:false, error: "token not provided"});
}
const decoded =  jwt.verify(token, process.env.JWT_KEY);
const user=await User.findById({_id: decoded._id}).select('-password');
if(!user){
    return res.status(401).json({success:false, error: "user not found"});
}
req.user=user;
next()
    }catch(error){
    if(error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError){
        return res.status(401).json({success:false, error: "token not valid"});
    }
    return res.status(500).json({success:false, error: "server error"});
    }

};
export default  verifyUser;