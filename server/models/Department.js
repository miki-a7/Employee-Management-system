import mongoose from "mongoose";

const departmentScehma=new mongoose.Schema({
    dep_name:{type:String, required:true},
    description:{type:String},
    createdAt:{type:Date, default:Date.now},
    updatedAt:{type:Date, default:Date.now}
})

const Department=mongoose.model("Department", departmentScehma)
export default Department