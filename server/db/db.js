import mongoose from "mongoose";

const connectToDatabase= async ()=>{
    try{
return await mongoose.connect(process.env.MONGODB_URL)
    }catch(error){
       console.error("MongoDB connection failed:", error.name || "Error")
       throw error
    }
}

export default connectToDatabase;