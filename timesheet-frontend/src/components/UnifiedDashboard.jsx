import React, { useState, useEffect } from "react";
import EmployeeList from "./EmployeeList";
import ProjectList from "./ProjectList";
import AllocationList from "./AllocationList";
import TimesheetForm from "./TimesheetForm";
import WeeklyTimesheet from "./WeeklyTimesheet";
import HolidayList from "./HolidayList";
import TimesheetApproval from "./TimesheetApproval";
import LeaveManagement from "./LeaveManagement";
import ExpenseManagement from "./ExpenseManagement";
import PermissionManager from "./PermissionManager";
import ProfilesSection from "./ProfilesSection";
import ErrorModal from "./ErrorModal";
import useInactivityTimeout from "../hooks/useInactivityTimeout";
import { useNavigate } from "react-router-dom";
import { designSystem } from "../styles/designSystem";
import { jwtDecode } from "jwt-decode";

const UnifiedDashboard = () => {
  useInactivityTimeout(30);

  const [activeTab, setActiveTab] = useState("timesheets");
  const [timesheetMode, setTimesheetMode] = useState("weekly"); // 'weekly' or 'daily'
  const navigate = useNavigate();
  const fullName = localStorage.getItem("fullName") || "User";
  
  const [permissions, setPermissions] = useState([]);
  const [userRole, setUserRole] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [globalError, setGlobalError] = useState("");

  const [returnTo360Id, setReturnTo360Id] = useState(null);

  useEffect(() => {
    const returnEmp = localStorage.getItem("returnTo360Id");
    if (returnEmp) {
      setReturnTo360Id(returnEmp);
    }

    const perms = JSON.parse(localStorage.getItem("permissions") || "[]");
    setPermissions(perms);
    
    // Get user role from token
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        const userRoles = decoded["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] || [];
        const rolesArray = Array.isArray(userRoles) ? userRoles : [userRoles];
        // Find the highest L-level role
        const lRoles = rolesArray.filter(r => r.startsWith("L")).sort();
        setUserRole(lRoles[0] || "");
        
        // Check for admin: L1 role or System Admin profile
        const isSystemAdmin = decoded["IsSystemAdmin"] === "true" || decoded["isSystemAdmin"] === true;
        setIsAdmin(lRoles.includes("L1") || isSystemAdmin);
      } catch (e) {
        setUserRole("");
        setIsAdmin(false);
      }
    }
    
    // Set default active tab only if not navigating back from 360
    if (!localStorage.getItem("returnTo360Id")) {
      setActiveTab("timesheets");
    }

    // Global error event listener for API failures / permission denial
    const handleApiError = (event) => {
      setGlobalError(event.detail?.message || "An unexpected error occurred.");
    };
    window.addEventListener("api-error", handleApiError);
    
    const handleNavigateTab = (event) => {
      if (event.detail?.tab) {
        setActiveTab(event.detail.tab);
        if (event.detail?.tab === "employees" && event.detail?.view360Id) {
          const targetId = event.detail.view360Id;
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent("open-employee-360", { detail: { view360Id: targetId } }));
          }, 100);
        }
      }
    };
    window.addEventListener("navigate-dashboard-tab", handleNavigateTab);

    return () => {
      window.removeEventListener("api-error", handleApiError);
      window.removeEventListener("navigate-dashboard-tab", handleNavigateTab);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("employeeId");
    localStorage.removeItem("fullName");
    localStorage.removeItem("permissions");
    navigate("/");
  };

  // Check if user can see approval tab based on permission name or linked API routes
  const canApprove =
    isAdmin ||
     ["L1", "L2", "L3"].includes(userRole);

  console.log("Is Admin:", isAdmin);
  console.log("Can Approve:", canApprove);


  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", fontFamily: "Roboto, sans-serif" }}>
      <ErrorModal message={globalError} onClose={() => setGlobalError("")} />

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", background: designSystem.colors.primary, color: "white", padding: "10px 20px" }}>
        <h2>Dashboard</h2>
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
           <span>{fullName}</span>
           <button onClick={handleLogout} style={{ padding: "5px 15px", background: designSystem.colors.error, color: "white", border: "none", borderRadius: "5px", cursor: "pointer" }}>Logout</button>
        </div>
      </div>
      
      <div style={{ display: "flex", flex: 1 }}>
        {/* Sidebar */}
        <div style={{ width: "220px", background: designSystem.colors.primaryDark, color: "#ecf0f1", padding: "20px" }}>
          <ul style={{ listStyle: "none", padding: 0 }}>
            <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "timesheets" ? "bold" : "normal" }} onClick={() => setActiveTab("timesheets")}>
              📊 My Timesheets
            </li>
            { activeTab === "timesheets" && (
              <div style={{ marginLeft: "15px", marginBottom: "10px", borderLeft: "2px solid #3498db", paddingLeft: "10px" }}>
                <label style={{ display: "block", margin: "5px 0", cursor: "pointer", fontWeight: timesheetMode === "weekly" ? "bold" : "normal", color: timesheetMode === "weekly" ? "#3498db" : "inherit" }} onClick={() => setTimesheetMode("weekly")}>
                  📅 Weekly View
                </label>
                <label style={{ display: "block", margin: "5px 0", cursor: "pointer", fontWeight: timesheetMode === "daily" ? "bold" : "normal", color: timesheetMode === "daily" ? "#3498db" : "inherit" }} onClick={() => setTimesheetMode("daily")}>
                  📆 Daily Entry
                </label>
              </div>
            )}
            {canApprove && (
              <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "approval" ? "bold" : "normal" }} onClick={() => setActiveTab("approval")}>
                ✅ Timesheet Approval
              </li>
            )}
            <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "employees" ? "bold" : "normal" }} onClick={() => setActiveTab("employees")}>
              👤 Employees
            </li>
            <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "projects" ? "bold" : "normal" }} onClick={() => setActiveTab("projects")}>
              📂 Projects
            </li>
            <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "allocations" ? "bold" : "normal" }} onClick={() => setActiveTab("allocations")}>
              📊 Allocations
            </li>
            <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "holidays" ? "bold" : "normal" }} onClick={() => setActiveTab("holidays")}>
              📅 Holidays
            </li>
            <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "leaves" ? "bold" : "normal" }} onClick={() => setActiveTab("leaves")}>
              🏖️ Leave Management
            </li>
            <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "expenses" ? "bold" : "normal" }} onClick={() => setActiveTab("expenses")}>
              💳 Expense Management
            </li>
            {isAdmin && (
              <>
                <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "permissions" ? "bold" : "normal" }} onClick={() => setActiveTab("permissions")}>
                  🔒 Admin Settings
                </li>
                <li style={{ margin: "15px 0", cursor: "pointer", fontWeight: activeTab === "profiles" ? "bold" : "normal" }} onClick={() => setActiveTab("profiles")}>
                  👥 Profiles
                </li>
              </>
            )}
          </ul>
        </div>

        {/* Main Content */}
        <div style={{ flex: 1, padding: "30px", background: designSystem.colors.background, overflowY: "auto" }}>
          {activeTab === "timesheets" && timesheetMode === "weekly" && <WeeklyTimesheet employeeId={returnTo360Id || localStorage.getItem("employeeId")} returnTo360Id={returnTo360Id} />}
          {activeTab === "timesheets" && timesheetMode === "daily" && <TimesheetForm employeeId={returnTo360Id || localStorage.getItem("employeeId")} returnTo360Id={returnTo360Id} />}
          {activeTab === "approval" && <TimesheetApproval userRole={userRole} />}
          {activeTab === "employees" && <EmployeeList />}
          {activeTab === "projects" && <ProjectList />}
          {activeTab === "allocations" && <AllocationList />}
          {activeTab === "holidays" && <HolidayList />}
          {activeTab === "leaves" && <LeaveManagement />}
          {activeTab === "expenses" && <ExpenseManagement />}
          {isAdmin && activeTab === "permissions" && <PermissionManager />}
          {isAdmin && activeTab === "profiles" && <ProfilesSection />}
        </div>
      </div>
    </div>
  );
};

export default UnifiedDashboard;
