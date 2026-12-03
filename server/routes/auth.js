import express from 'express'
import { rateLimit } from "express-rate-limit";
import {login,verify} from '../controllers/authController.js'
import authMiddleware from '../middleware/authMiddleware.js'
const router =express.Router()

const loginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, error: "Too many login attempts. Please try again later." },
});

router.post('/login', loginRateLimit, login)
router.get('/verify', authMiddleware, verify)

export default router;