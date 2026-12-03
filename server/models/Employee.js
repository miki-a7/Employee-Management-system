
import { Schema } from "mongoose";
import mongoose  from "mongoose";

const employeeSchema= new Schema({
         userId: {type:Schema.Types.ObjectId, ref:'User', required:true},
    employeeId: {type:String, required:true, unique:true }, 
    email: {type:String, required:true, trim:true, lowercase:true},
       dob: {type:Date},
     gender: {type:String},
     maritalStatus: {type:String},
      designation: {type:String},
    department: {type:Schema.Types.ObjectId, ref:'Department', required:true},
      Salary: {type:Number, required:true},
      createdAt: {type:Date, default:Date.now},
      updatedAt: {type:Date, default:Date.now},
})


const Employee=mongoose.model("Employee", employeeSchema)
export default  Employee;