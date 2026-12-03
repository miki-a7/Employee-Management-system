import express from 'express'
import authMiddleware from "../middleware/authMiddleware.js"
import { addDepartment, getDepartments, deleteDepartment, getDepartment,updateDepartment } from '../controllers/departmentController.js'

const router=express.Router()

const requireAdmin = (req, res, next) => {
    if (req.user.role !== "admin") {
        return res.status(403).json({ success: false, error: "Admin access required" });
    }
    next();
};

router.get('/', authMiddleware, requireAdmin, getDepartments)
router.post('/add', authMiddleware, requireAdmin, addDepartment)
router.get('/:id', authMiddleware, requireAdmin, getDepartment)
router.put('/:id', authMiddleware, requireAdmin, updateDepartment)
router.delete('/:id', authMiddleware, requireAdmin, deleteDepartment)
export default router;