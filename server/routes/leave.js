   import express from 'express'
import authMiddleware from "../middleware/authMiddleware.js"
   import { addLeave, getAllLeaves, getLeaves, updateLeaveStatus } from '../controllers/leaveController.js'
  
const router=express.Router()

   const requireAdmin = (req, res, next) => {
       if (req.user.role !== "admin") {
           return res.status(403).json({ success: false, error: "Admin access required" });
       }
       next();
   };

   router.post('/add', authMiddleware, addLeave)
   router.get('/', authMiddleware, requireAdmin, getAllLeaves)
   router.patch('/:id/status', authMiddleware, requireAdmin, updateLeaveStatus)
   router.get('/:id', authMiddleware, getLeaves)
  
export default router;