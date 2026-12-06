
import bcrypt from "bcrypt";
import Employee from "../models/Employee.js"
import User from "../models/User.js"
import Leave from "../models/Leave.js";
import Salary from "../models/Salary.js";
import Attendance from "../models/Attendance.js";
import multer from "multer";
import path from "path";
import { mkdirSync } from "node:fs";
import mongoose from "mongoose";
import Department from "../models/Department.js";
import { uploadsDirectory } from "../config/paths.js";
import { isCloudinaryConfigured, uploadEmployeeImage } from "../services/cloudinaryService.js";
    console.log("Cloudinary configured:", isCloudinaryConfigured);

if (!isCloudinaryConfigured) {
    mkdirSync(uploadsDirectory, { recursive: true });
}

const storage = isCloudinaryConfigured
    ? multer.memoryStorage()
    : multer.diskStorage({
        destination: uploadsDirectory,
        filename: (req, file, callback) => {
            callback(null, `${Date.now()}${path.extname(file.originalname)}`);
        },
    });

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, callback) => {
        if (!allowedImageTypes.has(file.mimetype)) {
            const error = new Error("Upload a JPG, PNG, or WebP image.");
            error.status = 400;
            callback(error);
            return;
        }
        callback(null, true);
    },
});

const storeEmployeeImage = async (req, res, next) => {
    console.log("Image received:", !!req.file);
    console.log("Image filename:", req.file?.originalname);
    console.log("Cloudinary active:", isCloudinaryConfigured);
    if (!req.file || !isCloudinaryConfigured) {
        next();
        return;
    }

    try {
        const uploadedImage = await uploadEmployeeImage(req.file.buffer);
        req.file.filename = uploadedImage.secure_url;
        req.file.path = uploadedImage.secure_url;
        next();
    } catch (error) {
        console.error("Cloudinary employee image upload failed:", error.name);
        res.status(502).json({ success: false, error: "Employee image upload failed" });
    }
};

const addEmployee=async ( req,res)=>{
let savedUser;
let reusedOrphanUser = false;
let previousUserValues;
try{


const{
name,
email,
employeeId,
dob,
gender,
maritalStatus,
designation,
department,
Salary,
password,
role='employee',



}=req.body;
const normalizedEmail=typeof email==="string" ? email.trim().toLowerCase() : ""
if(!normalizedEmail){
    return res.status(400).json({success:false, error:"A valid email is required"})
}

const existingEmployee=await Employee.exists({employeeId})
if(existingEmployee){
    return res.status(409).json({success:false, error:"Employee ID already exists"})
}

const hashPassword=await bcrypt.hash(password, 10)
const existingUser=await User.findOne({
    $expr:{
        $eq:[
            {$toLower:{$trim:{input:"$email"}}},
            normalizedEmail
        ]
    }
})
if(existingUser){
    if(existingUser.role !== "employee" || await Employee.exists({userId:existingUser._id})){
        return res.status(409).json({success:false, error:"User is already registered"})
    }

    previousUserValues={
        name:existingUser.name,
        email:existingUser.email,
        password:existingUser.password,
        role:existingUser.role,
        profileImage:existingUser.profileImage,
    }
    existingUser.name=name
    existingUser.email=normalizedEmail
    existingUser.password=hashPassword
    existingUser.role=role
    existingUser.profileImage=req.file ? req.file.filename : ""
    savedUser=await existingUser.save()
    reusedOrphanUser=true
}else{
    const newUser=new User({
        name,
        email:normalizedEmail,
        password:hashPassword,
        role,
        profileImage:req.file ? req.file.filename:""
    })
    savedUser=await newUser.save()
}

 const newEmployee=new Employee({
    userId:savedUser._id,
    employeeId,
    email:normalizedEmail,
    dob,
    gender,
    maritalStatus,
    designation,
department,
Salary


 })
 await newEmployee.save()
return res.status(200).json({success:true, message:"Employee created"})

} catch(error){
if(savedUser){
   try{
       if(reusedOrphanUser && previousUserValues){
           Object.assign(savedUser, previousUserValues)
           await savedUser.save()
       }else{
           const cleanupResult=await User.deleteOne({_id:savedUser._id})
           if(cleanupResult.deletedCount!==1){
               console.error("Failed to remove user after employee creation failed.")
           }
       }
   }catch(cleanupError){
       console.error("Failed to remove user after employee creation failed:", cleanupError.name || "Error")
   }
}
if(error.code===11000){
   return res.status(409).json({success:false, error:"Employee ID already exists"})
}
console.error("Add employee error:", error.name || "Error", error.code || "")
    return res.status(500).json({success:false, error:"server error in adding employee"})
}
}


const getEmployees=async (req,res)=>{
     try{
        const  employees=await Employee.find().populate('userId',{password:0}).populate("department")
        return res.status(200).json({success:true,  employees})
    }catch(error){
        return res.status(500).json({success:false,  error:"get  employees server error"})
    }
}
const getEmployee=async (req,res)=>{
    const {id}=req.params;
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, error: "Invalid employee ID" });
    }
     try{
        let employee;
           employee=await Employee.findById(id).populate('userId',{password:0}).populate("department")
        if(!employee){
 employee=await Employee.findOne({userId:id})
.populate('userId',{password:0})
.populate("department")
        }
        if (!employee) {
            return res.status(404).json({ success: false, error: "Employee not found" });
        }
        const employeeUserId = employee.userId?._id || employee.userId;
        if (req.user.role !== "admin" && String(employeeUserId) !== String(req.user._id)) {
            return res.status(403).json({ success: false, error: "Employee access required" });
        }
        return res.status(200).json({success:true,  employee})
    }catch(error){
        console.error("Get employee error:", error.name || "Error", error.code || "")
        return res.status(500).json({success:false,  error:"get  employees server error"})
    }
}

const updateEmployee=async (req,res)=>{
try{
const {id}=req.params;
const{
name,
employeeId,
maritalStatus,
designation,
department,
Salary,
 


}=req.body;

const employee=await Employee.findById({_id:id})
if(!employee){
            return res.status(404).json({success:false,  error:" employees    not found"})

}
const user=await User.findById({_id:employee.userId})
if(!user){
            return res.status(404).json({success:false,  error:" user    not found"})

}
const normalizedEmployeeId=typeof employeeId==="string" ? employeeId.trim() : employee.employeeId
if(!normalizedEmployeeId){
    return res.status(400).json({success:false, error:"Employee ID is required"})
}
const duplicateEmployee=await Employee.exists({
    employeeId:normalizedEmployeeId,
    _id:{$ne:employee._id}
})
if(duplicateEmployee){
    return res.status(409).json({success:false, error:"Employee ID already exists"})
}
if(name){
user.name=name;
await user.save();

}
const updateEmployee=await Employee.findByIdAndUpdate({_id:id},{
    employeeId:normalizedEmployeeId,
    email:user.email,
    maritalStatus,
    designation,
    Salary,
    department
},
{new:true, runValidators:true}
)

if(!updateEmployee){
            return res.status(404).json({success:false,  error:"  document    not found"})

}
return res.status(200).json({success:true, message:"employee update"})

}catch(error){
    console.error("Update employee error:", error.name || "Error", error.code || "")
    if(error.code===11000){
        return res.status(409).json({success:false, error:"Employee ID already exists"})
    }
        return res.status(500).json({success:false,  error:" server error in adding employee"})
}
}

const fetchEmployeesByDepId= async(req,res)=>{
const {id}=req.params;
     try{
        const  employees=await Employee.find({department:id}) 
        return res.status(200).json({success:true,  employees})
    }catch(error){
        return res.status(500).json({success:false,  error:"get  employeesbyDepId  server error"})
    }
}

const deleteEmployee = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, error: "Invalid employee ID" });
        }

        const employee = await Employee.findById(id);
        if (!employee) {
            return res.status(404).json({ success: false, error: "Employee not found" });
        }

        const hasPayrollHistory = await Salary.exists({
            employeeId: employee._id,
            paymentStatus: { $in: ["Credited", "Reversed"] },
        });
        const hasAttendanceHistory = await Attendance.exists({ employeeId: employee._id });
        if (hasAttendanceHistory) {
            return res.status(409).json({
                success: false,
                error: "Employees with attendance history cannot be deleted because attendance and audit records must be retained",
            });
        }
        if (hasPayrollHistory) {
            return res.status(409).json({
                success: false,
                error: "Employees with payroll history cannot be deleted because payment and audit records must be retained",
            });
        }

        await Leave.deleteMany({ employeeId: { $in: [employee._id, employee.userId] } });
        await Salary.deleteMany({ employeeId: employee._id });
        await Employee.deleteOne({ _id: employee._id });
        await User.deleteOne({ _id: employee.userId });

        return res.status(200).json({ success: true, message: "Employee deleted" });
    } catch (error) {
        console.error("Delete employee error:", error.name || "Error", error.code || "");
        return res.status(500).json({ success: false, error: "Failed to delete employee" });
    }
}

export {addEmployee, upload, storeEmployeeImage, getEmployees,getEmployee,updateEmployee,fetchEmployeesByDepId,deleteEmployee}