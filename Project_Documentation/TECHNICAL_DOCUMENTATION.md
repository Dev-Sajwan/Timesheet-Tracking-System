# Timesheet Management System — Technical Architecture & System Documentation

**Version:** 2.0  
**Target Audience:** Engineering Team, Senior Developers, Technical Leads  
**Technology Stack:** ASP.NET Core 9.0 Web API, React 19 SPA, Microsoft SQL Server, Entity Framework Core  

---

## 1. Executive System Overview

The **Timesheet Management System** is an enterprise-grade resource and project tracking platform designed to manage work hours, project allocations, billable/non-billable bench utilization, multi-stage leave approvals, expense claims, and organizational security.

### 1.1 Architectural Pattern
The application is structured following **Clean Architecture / Domain-Driven Design (DDD)** principles:
- **Domain Layer (`Domain`):** Core business entities, enums, domain exceptions, and business invariants with zero external dependencies.
- **Application Layer (`Application`):** Business logic, service contracts (`Interfaces`), DTOs, FluentValidation validators, and object mapping profiles.
- **Infrastructure Layer (`Infrastructure`):** Data persistence (`TimesheetDbContext`), Entity Framework Core mappings, code-first migrations, and repository implementations.
- **WebAPI Layer (`WebAPI`):** RESTful controllers, custom authorization action filters (`PermissionAuthorizeAttribute`), global exception handling middleware, and dependency injection configuration.
- **Frontend Client (`timesheet-frontend`):** Single Page Application (SPA) built with React 19, React Router v7, Axios with request/response interceptors, SheetJS (`xlsx`), and custom design systems.

---

## 2. Three-Tier Security & Authorization Architecture

The system implements a **Defense-in-Depth Authorization Model** combining three complementary layers:

```
+---------------------------------------------------------------------------------------------------+
|                                THREE-TIER SECURITY MODEL                                          |
+---------------------------------------------------------------------------------------------------+
|  1. ORGANIZATIONAL HIERARCHY (ROLES: L1 - L4)                                                     |
|     - Dictates supervisory authority and approval chains.                                         |
|     - L1: System / Executive Admin (Global visibility & bypass)                                  |
|     - L2: Project Manager / Delivery Head (Approves L3 & L4; Project Head scope)                  |
|     - L3: Team Lead / Module Lead (Approves L4; Project Lead scope)                               |
|     - L4: Associate Software Engineer / Consultant (Base employee)                                |
+---------------------------------------------------------------------------------------------------+
|  2. REUSABLE JOB PERSONAS (PROFILES)                                                              |
|     - Groups functional access sets into business job titles (e.g., "Developer", "HR Specialist"). |
|     - Mapped to users via AspNetUsers.ProfileId and Employees.ProfileId.                          |
|     - Bridges to Permission Sets via [ProfilePermissionSets] junction table.                      |
+---------------------------------------------------------------------------------------------------+
|  3. FUNCTIONAL CAPABILITY (PERMISSION SETS & PERMISSIONS)                                         |
|     - Granular API authorization mapped directly to HTTP endpoints and verbs.                     |
|     - [Apis] -> [PermissionApis] -> [Permissions] -> [PermissionSetPermissions] -> [PermissionSets]
|     - Independently enforced on backend controllers via [PermissionAuthorize(route, method)].    |
+---------------------------------------------------------------------------------------------------+
```

### 2.1 Database Relational Schema for Security

```
  [Profiles] 1 ──────── <many> [ProfilePermissionSets] <many> ──────── 1 [PermissionSets]
  - ProfileId (PK)              - ProfileId (PK, FK)                      - Id (PK)
  - Name                        - PermissionSetId (PK, FK)                - Name
  - IsSystemAdmin (bool)                                                  - IsSystem (bool)
       │                                                                       │ 1
       │ 1                                                                     │
       ▼ <many>                                                                ▼ <many>
  [AspNetUsers] 1 ──── <many> [UserPermissionSets]                        [PermissionSetPermissions]
  - Id (PK)                   - UserId (PK, FK)                           - PermissionSetId (PK, FK)
  - ProfileId (FK)            - PermissionSetId (PK, FK)                  - PermissionId (PK, FK)
       │ 1                                                                     │ <many>
       │                                                                       ▼ 1
       │                              [UserPermissions] <many> ────────── [Permissions]
       │                              - UserId (PK, FK)                   - Id (PK)
       │                              - PermissionId (PK, FK)             - Name
       ▼ 1                                                                     │ 1
  [Employees]                                                                  │
  - Id (PK)                                                                    ▼ <many>
  - UserId (FK)                                                           [PermissionApis]
  - ProfileId (FK)                                                        - PermissionId (PK, FK)
  - Status ("Active")                                                     - ApiId (PK, FK)
                                                                               │ <many>
  [AspNetRoles] 1 ── <many> [AspNetUserRoles] ── 1 [AspNetUsers]               ▼ 1
  - Id (PK)                 - RoleId (PK, FK)                             [Apis]
  - Name ("L1"-"L4")        - UserId (PK, FK)                             - Id (PK)
                                                                          - Route, HttpMethod
```

### 2.2 Additive Permission Resolution Engine
When resolving permissions for a user (`PermissionService.GetUserPermissionsAsync`), the system merges three sources using an additive `UNION` strategy:
$$\text{Effective Permissions} = \text{Direct User Permissions} \cup \text{Direct User Permission Sets} \cup \text{Profile-Inherited Permission Sets}$$

If the user's Profile has `IsSystemAdmin == true`, the backend grants an automatic bypass to all API routes.

---

## 3. Core Modules & Technical Implementation

### 3.1 Authentication & Token Pipeline
- **Controller:** `WebAPI/Controllers/AuthController.cs` (`Login`)
- **Flow:**
  1. Validates username and password via ASP.NET Core `SignInManager<ApplicationUser>`.
  2. Resolves employee status via `IEmployeeRepository.GetByUserIdAsync`. Inactive employees are blocked (`401 Unauthorized`).
  3. Queries user roles and associated `Profile` record.
  4. Encodes claims (`uid`, `employeeId`, `fullName`, `profileId`, `profileName`, `isSystemAdmin`, `Role`) into an HMAC-SHA256 signed JWT token expiring in 3 hours.
  5. React frontend stores token in `localStorage` and executes `GET /api/permissions/my-permissions` to prime client-side permission state.

### 3.2 Timesheet Tracking & Weekly Submissions
- **Components:** `WeeklyTimesheet.jsx`, `TimesheetForm.js`
- **Controller:** `WebAPI/Controllers/TimesheetsController.cs`
- **Endpoints:** `POST /api/timesheets/draft`, `POST /api/timesheets`, `PUT /api/timesheets/approve/{id}`
- **Features:**
  - Weekly Monday–Sunday grid entry with individual daily hour capture.
  - Automatic week range calculation and weekend detection.
  - Draft saving (`ApprovalStatus = "Draft"`) without locking records.
  - Timesheet submission (`ApprovalStatus = "Pending"`) with cancellation capabilities before approval.
  - Manager approval modal recording structured approver details, comments, and audit timestamps in `[Approvals]`.

### 3.3 Employee & 360-Degree Profile View
- **Components:** `EmployeeList.js`, `Employee360View.jsx`
- **Controllers:** `WebAPI/Controllers/EmployeeController.cs`, `ProfileController.cs`
- **Features:**
  - Employee master list with pagination, search, and Excel (`.xlsx`) bulk upload.
  - Role assignment (`PUT /api/employees/{id}/roles`) guarded by `[Authorize(Roles = "Admin,L1")]`.
  - Password reset with dual execution paths: Direct admin reset or email reset link generation.
  - Employee 360-degree dashboard consolidating project allocations, timesheet summaries, leave quotas, and reporting manager hierarchies.

### 3.4 Project & Resource Allocations
- **Components:** `ProjectList.js`, `AllocationList.js`
- **Controllers:** `WebAPI/Controllers/ProjectsController.cs`, `AllocationsController.cs`
- **Features:**
  - Client and Business Unit mapping.
  - Project assignment with designated `ProjectHeadId` and `ProjectLeadId`.
  - Resource allocation tracking percentage commitments (`allocationPercent`) across active date windows.
  - Frontend Action buttons dynamically hidden for users lacking management permissions.

### 3.5 Leave & Holiday Management
- **Components:** `LeaveManagement.jsx`, `HolidayList.jsx`
- **Controllers:** `WebAPI/Controllers/LeaveRecordsController.cs`, `HolidaysController.cs`
- **Features:**
  - Quota tracking by leave type (Casual, Sick, Earned) in `[LeaveBalances]`.
  - Multi-tier leave approval pipeline (`POST /api/leaverecords/approve`) guarded by `[PermissionAuthorize]`.
  - Holiday calendar with mandatory vs. optional holiday designations.

### 3.6 Expense Claims
- **Component:** `ExpenseManagement.jsx`
- **Controller:** `WebAPI/Controllers/ExpensesController.cs`
- **Features:**
  - Expense submissions with billable project tagging, receipt attachment metadata, and manager status updates (`Approved`, `Rejected`, `Reimbursed`).

---

## 4. API Endpoint Authorization Matrix

| HTTP Verb | Route Template | Controller | Authorization Guard | Access Scope |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | `AuthController` | `[AllowAnonymous]` | Public |
| `GET` | `/api/permissions/my-permissions` | `PermissionsController` | `[Authorize]` | Authenticated Caller |
| `GET` | `/api/timesheets` | `TimesheetsController` | `[PermissionAuthorize]` | Permitted Users / Admin |
| `POST` | `/api/timesheets` | `TimesheetsController` | `[PermissionAuthorize]` | Permitted Users / Admin |
| `POST` | `/api/timesheets/draft` | `TimesheetsController` | `[Authorize]` | Authenticated Caller |
| `PUT` | `/api/timesheets/approve/{id}` | `TimesheetsController` | `[PermissionAuthorize]` | L1–L3 Managers / Project Heads |
| `GET` | `/api/employees` | `EmployeeController` | `[PermissionAuthorize]` | Permitted Users / Admin |
| `PUT` | `/api/employees/{id}/roles` | `EmployeeController` | `[Authorize(Roles="Admin,L1")]` | Executive Admins Only |
| `POST` | `/api/employees/{id}/reset-password` | `EmployeeController` | `[Authorize(Roles="Admin,L1")]` | Executive Admins Only |
| `POST` | `/api/leaverecords/approve` | `LeaveRecordsController` | `[PermissionAuthorize]` | Managers / HR / Admin |
| `POST` | `/api/benchhours` | `BenchHoursController` | `[PermissionAuthorize]` | Resource Coordinators |
| `POST` | `/api/projects` | `ProjectsController` | `[PermissionAuthorize]` | Project Managers / Admin |
| `POST` | `/api/allocations` | `AllocationsController` | `[PermissionAuthorize]` | Resource Managers / Admin |
| `POST` | `/api/profile/*` | `ProfileController` | `[Authorize(Roles="Admin,L1")]` | Executive Admins Only |
| `POST` | `/api/permissions/*` | `PermissionsController` | `[Authorize(Roles="Admin,L1")]` | Executive Admins Only |

---

## 5. Security & Invariant Verification

1. **Independent Server Validation:** The React client hides unauthorized UI controls for UX purposes, but the ASP.NET Core server acts as the final gatekeeper via `PermissionAuthorizeFilter`. Tampered client requests or direct Postman calls receive `403 Forbidden`.
2. **Stateless JWT Protection:** Claims cannot be modified client-side without invalidating the cryptographic signature.
3. **Database Integrity:** Foreign key cascades and composite primary keys on `[ProfilePermissionSets]`, `[UserPermissionSets]`, and `[PermissionApis]` ensure referential integrity and eliminate duplicate assignments.
