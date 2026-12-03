

import express from 'express'
import authMiddleware from "../middleware/authMiddleware.js"
import { addEmployee,upload,getEmployees,getEmployee,updateEmployee,fetchEmployeesByDepId,deleteEmployee } from '../controllers/employeeController.js'

const router=express.Router()

const requireAdmin = (req, res, next) => {
    if (req.user.role !== "admin") {
        return res.status(403).json({ success: false, error: "Admin access required" });
    }
    next();
};

router.get('/', authMiddleware, getEmployees)
router.post('/add', authMiddleware, upload.single('image'), addEmployee)
router.delete('/:id', authMiddleware, requireAdmin, deleteEmployee)
 router.get('/:id', authMiddleware,  getEmployee)
router.put('/:id', authMiddleware, requireAdmin, updateEmployee)
router.get('/department/:id', authMiddleware,  fetchEmployeesByDepId) 

export default router;