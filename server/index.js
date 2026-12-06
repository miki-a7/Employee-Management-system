import express from "express";
import cors from "cors";
import multer from "multer";
import authRouter from './routes/auth.js'
import connectToDatabase from "./db/db.js";
import employeeRouter from "./routes/employee.js"
import departmentRouter from "./routes/department.js"
import salaryRouter from './routes/salary.js'
import leaveRouter from './routes/leave.js'
import dashboardRouter from './routes/dashboard.js'
 import settingRouter from './routes/setting.js'
 import notificationRouter from './routes/notification.js'
 import attendanceRouter from './routes/attendance.js'
 import { startAttendanceAlertScheduler } from './services/attendanceService.js'
 import { uploadsDirectory } from "./config/paths.js";
 import { isCloudinaryConfigured } from "./services/cloudinaryService.js";


 const  app=express();
 const normalizeOrigin = (value) => {
     const originWithProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
     return new URL(originWithProtocol).origin;
 };
 const configuredOrigins = process.env.CLIENT_URL
     ? process.env.CLIENT_URL.split(",").map((origin) => origin.trim()).filter(Boolean).map(normalizeOrigin)
     : [];
 const allowedOrigins = configuredOrigins.length
     ? configuredOrigins
     : ["http://localhost:5173", "http://127.0.0.1:5173"];

 if (process.env.NODE_ENV === "production") {
     app.set("trust proxy", 1);
 }

 app.use(cors({ origin: allowedOrigins }));
 app.use(express.json({ limit: "1mb" }));
 app.use(express.static(uploadsDirectory));
 app.get("/api/health", (req, res) => res.status(200).json({ status: "ok" }));
 app.use('/api/auth', authRouter);
 app.use('/api/department',  departmentRouter);
 app.use('/api/employee',  employeeRouter);
 app.use('/api/salary',   salaryRouter);
 app.use('/api/notifications', notificationRouter);
 app.use('/api/attendance', attendanceRouter);
 app.use('/api/leave',   leaveRouter);
 app.use('/api/dashboard', dashboardRouter);
 app.use('/api/setting',   settingRouter );

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof multer.MulterError) {
        const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        const message = error.code === "LIMIT_FILE_SIZE"
            ? "Image files must be 5 MB or smaller."
            : "Invalid image upload.";
        return res.status(status).json({ success: false, error: message });
    }
    if (error.status === 400) {
        return res.status(400).json({ success: false, error: error.message });
    }
    console.error("Unhandled request error:", error.name || "Error");
    return res.status(500).json({ success: false, error: "Internal server error" });
});

const validateProductionEnvironment = () => {
    if (process.env.NODE_ENV !== "production") return;

    const requiredVariables = [
        "MONGODB_URL",
        "JWT_KEY",
        "CLIENT_URL",
    ];
    const missingVariables = requiredVariables.filter((name) => !process.env[name]?.trim());
    if (missingVariables.length) {
        throw new Error(`Missing required production environment variables: ${missingVariables.join(", ")}`);
    }
    if (!isCloudinaryConfigured) {
        throw new Error("Set CLOUDINARY_URL or all three CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET variables.");
    }
};

const startServer = async () => {
    validateProductionEnvironment();
    await connectToDatabase();
    const port = Number(process.env.PORT || 5000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("PORT must be a valid TCP port.");
    }
    app.listen(port, "0.0.0.0", () => {
        console.log(`Server is listening on port ${port}.`);
    });
    startAttendanceAlertScheduler();
};

startServer().catch((error) => {
    console.error("Server startup failed:", error);
    console.error("Error message:", error.message);
    console.error("Error stack:", error.stack);
    process.exit(1);
});