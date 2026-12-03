 import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import AdminDashboard from "./pages/AdminDashboard";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import PrivateRoutes from "./utils/PrivateRoutes";
import RoleBaseRoutes from "./utils/RoleBaseRoutes";
import AdminSummary from "./components/dashboard/AdminSummary";
import DepartmentList from "./components/dashboard/department/DepartmentList";
import AddDepartment from "./components/dashboard/department/AddDepartment";
import EditDepartment from "./components/dashboard/department/EditDepartment"; 
import List from "./components/dashboard/employee/List";
import Add from "./components/dashboard/employee/Add";
import View from "./components/dashboard/employee/View";
import Edit from "./components/dashboard/employee/Edit";
import AddSalary from './components/dashboard/salary/Add.jsx';
import ViewSalary from './components/dashboard/salary/View.jsx';
import Summary from './components/EmployeeDashboard/Summary.jsx';
import AddLeave from "./components/leave/Add.jsx";
import LeaveList from "./components/leave/List.jsx";
import Setting from "./components/EmployeeDashboard/Setting.jsx";
import Table from "./components/leave/Table";
import AdminAttendance from "./components/attendance/AdminAttendance";
import EmployeeAttendance from "./components/attendance/EmployeeAttendance";
import NotificationHistory from "./components/notifications/NotificationHistory";

function App() {
  return (
    <BrowserRouter future={{
      v7_startTransition: true,
      v7_relativeSplatPath: true,
    }}>
      <Routes>
        <Route path="/" element={<Navigate to="/admin-dashboard" />} />
        <Route path="/login" element={<Login />} />
        
        {/* Admin Dashboard Routes */}
        <Route path="/admin-dashboard" element={
          <PrivateRoutes>
            <RoleBaseRoutes requiredRole={["admin"]}>
              <AdminDashboard />
            </RoleBaseRoutes>
          </PrivateRoutes>
        }> 
          <Route index element={<AdminSummary />} />
          <Route path="departments" element={<DepartmentList />} />
          <Route path="add-department" element={<AddDepartment />} />
          <Route path="add-employee" element={<Add />} />
          <Route path="employees/:id" element={<View />} />
          <Route path="employees/edit/:id" element={<Edit />} />
          <Route path="employees/salary/:id" element={<ViewSalary />} />
          <Route path="salary/add" element={<AddSalary />} />
          <Route path="attendance" element={<AdminAttendance />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="employees" element={<List />} />
          <Route path="department/:id" element={<EditDepartment />} />
          
          {/* Add Admin Leaves Routes */}
          <Route path="/admin-dashboard/leaves" element={<Table />} />
          <Route path="add-leave" element={<AddLeave />} />
        </Route>

        {/* Employee Dashboard Routes */}
        <Route path="/employee-dashboard" element={
          <PrivateRoutes>
            <RoleBaseRoutes requiredRole={["admin", "employee"]}> 
              <EmployeeDashboard />
            </RoleBaseRoutes> 
          </PrivateRoutes>
        }> 
          <Route index element={<Summary />} />
          <Route path="profile/:id" element={<View />} />
          <Route path="leaves" element={<LeaveList />} />
          <Route path="add-leave" element={<AddLeave />} />
          <Route path="salary/:id" element={<ViewSalary />} />
          <Route path="attendance" element={<EmployeeAttendance />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="setting" element={<Setting />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;