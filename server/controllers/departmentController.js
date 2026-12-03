 import Department from "../models/Department.js";

const getDepartments=async (req,res)=>{
    try{
        const departments=await Department.find()
        return res.status(200).json({success:true, departments})
    }catch(error){
        return res.status(500).json({success:false,  error:"get department server error"})
    }
}

const addDepartment = async (req,res)=>{
try{
const{dep_name, description}=req.body;
 const newdep=new Department({
    dep_name,
    description
 })

 await newdep.save()
 return res.status(200).json({success:true, department:newdep}) // Fixed: newDep to newdep
}

catch(error){
return res.status(500).json({success:false,error:"add department server error"})
    }

}
const getDepartment=  async(req,res)=>{
try{
    const {id}=req.params;
    const department=await Department.findById(id)  
    if(!department){
        return res.status(404).json({success:false, error:"Department not found"})
    }
    return res.status(200).json({success:true, department}) // Fixed: departments to department
    }catch(error){
        return res.status(500).json({success:false,  error:"get department server error"})
    }

}

const updateDepartment =async(req,res)=>{
try{
    const {id}=req.params;
    const {dep_name,description}=req.body;
    const updateDep=await Department.findByIdAndUpdate(id,{ // Fixed: removed {_id:id}
        dep_name,
        description,
        updatedAt: new Date() // Add updated timestamp
    }, {new: true}) // Added {new: true} to return updated document

    if(!updateDep){
        return res.status(404).json({success:false, error:"Department not found"})
    }

    return res.status(200).json({success:true, department:updateDep}) // Fixed: updateDep to department
    }catch(error){
        return res.status(500).json({success:false,  error:"edit department server error"})
    }

}
const deleteDepartment=async (req,res)=>{
    try{
    const {id}=req.params;
    const deleteDep=await Department.findByIdAndDelete(id) // Fixed: removed {_id:id}
    
    if(!deleteDep){
        return res.status(404).json({success:false, error:"Department not found"})
    }

    return res.status(200).json({success:true, message:"Department deleted successfully"})
    }catch(error){
        return res.status(500).json({success:false,  error:"delete department server error"})
    }
}


export {addDepartment,getDepartments,getDepartment,updateDepartment, deleteDepartment }