# Employee Timesheet and Bench Hours Management System

## 1. Project Overview & Objectives
The goal of this project is to provide a robust system for tracking employee timesheets, project allocations, expense claims, and bench hours. It enables calculating effective weekly hours considering time off (like leaves and holidays). Multiple roles interact with the system matching a multi-tier authorization structure: Employees (submission), Project Heads / Leads (project-level timesheet approval), L1 Admins (expense claim approvals), and System Admins (system oversight).

## 2. Technology Stack
- **Backend**: ASP.NET Core 9 Minimal API / Web API (C#).
- **Database Core**: Entity Framework Core with SQL Server.
- **Identity Framework**: Microsoft ASP.NET Core Identity for Role-Based Access Control (RBAC) and granular permission sets. 
- **Frontend**: React hooks and React Router, Axios for Backend connectivity, and JWT for Auth session state management.

## 3. Database Design
- **ApplicationUser** extended from IdentityUser bridging the authentication and domain entities.
- **Employee**: Represents staff storing department, linked via UserId to ApplicationUser and featuring a unique **EmpCode** identifier.
- **Project & Allocation**: Defines work boundaries with assigned **ProjectHeadId** and **ProjectLeadId** for project-based approvals.
- **Timesheet**: Submitted periodically associating with Employee and Project.
- **ExpenseClaim**: Category, amount, date, receipts, and full approval/reimbursement audit trail.
- **LeaveRecord & Holiday**: Utilized for accurately filtering required available hours.

## 4. Key Implemented Features & Workflows
1. **Project-Based Approvals**: Timesheet approvals are restricted to the assigned **Project Head** or **Project Lead** of the respective project (or System Admins for global visibility). Employees working across multiple projects have their timesheets routed independently to each project's approvers.
2. **Expense Management & Reporting Manager Routing**: Employees submit expense claims with categories, document file uploads (image/PDF), and descriptions. Claims route directly to the employee's assigned **Reporting Manager** and **L1** role users for review, approval, or rejection. Employees can edit or delete their pending expense claims before approval. Once approved, editing/deletion is locked.
3. **Employee 360-Degree View**: A Salesforce-style comprehensive view showing profile, allocations with project names, leave balances/history, timesheets, and expenses, complete with direct filtered navigation links.
4. **Granular Permissions & Profiles**: Role-based access control and dynamic API permission sets configurable via the Permission Manager module. All controllers (`ClientsController`, `BusinessUnitsController`, `ExpensesController`, `TimesheetsController`, etc.) are secured using the `[PermissionAuthorize]` filter attribute verifying user access against stored permissions and permission sets.
5. **Timesheet Views & Pagination**: Both the Weekly View (`WeeklyTimesheet.jsx`) and Daily Entry (`TimesheetForm.js`) subtabs include a dedicated Submitted Timesheets section with collapsible view toggles and table pagination.

## 5. API Endpoints
All protected endpoints expect a `Bearer <JWT-Token>` inside the `Authorization` Header.
- **Auth**: `/api/auth/register`, `/api/auth/login`, `/api/auth/forgot-password`
- **Employees**: `/api/employee`, `/api/employee/{id}/roles` (GET, POST, PUT, DELETE)
- **Projects & Allocations**: `/api/projects`, `/api/allocations` (supports ProjectHeadId and ProjectLeadId)
- **Timesheets**: `/api/timesheets` (restricted to project heads/leads or system admins)
- **Expenses**: `/api/expenses`
- **Leave & Holidays**: `/api/leaverecords`, `/api/holidays`
- **Permissions & Profiles**: `/api/permissions`, `/api/profile`

## 6. Run Instructions
1. Run backend using `dotnet run` inside `WebAPI` directory (hosted at `localhost:5162`).
2. Inside `timesheet-frontend`, run `npm start` to start the React application.
