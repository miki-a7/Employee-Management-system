import express from "express";
 import cors from "cors";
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


 const  app=express();
 app.use(cors());
 app.use(express.json());
 app.use(express.static('public/uploads'))
 app.use('/api/auth', authRouter);
 app.use('/api/department',  departmentRouter);
 app.use('/api/employee',  employeeRouter);
 app.use('/api/salary',   salaryRouter);
 app.use('/api/notifications', notificationRouter);
 app.use('/api/attendance', attendanceRouter);
 app.use('/api/leave',   leaveRouter);
 app.use('/api/dashboard', dashboardRouter);
 app.use('/api/setting',   settingRouter );

const startServer = async () => {
    await connectToDatabase();
    app.listen(process.env.PORT, () => {
        console.log(`server is running on port ${process.env.PORT}`);
    });
    startAttendanceAlertScheduler();
};

startServer().catch((error) => {
    console.error("Server startup failed:", error);
    process.exitCode = 1;
});