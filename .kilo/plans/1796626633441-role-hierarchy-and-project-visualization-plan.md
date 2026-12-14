# Implementation Plan: Role Hierarchy, Project Allocation, and Subordinate Visualization Dashboard

## Overview
Implement a comprehensive **Role & Project Hierarchy Dashboard** (accessible in the Unified Dashboard and Employee Dashboard) that visualizes:
1. **User Role & Position**: Current user's role (e.g., L1, L2, L3, Employee) and reporting manager.
2. **Subordinates (Reporting Hierarchy)**: Direct and indirect reports under the current user (if manager/L-role) with their status, department, and direct links to their 360-degree views.
3. **Projects & Direct Leads**: Projects assigned to the user or their team members, along with project heads/leads.
4. **Visual Tree & Metrics**: Interactive visual tree representation and KPI summary cards summarizing team size, project counts, and active allocations.

---

## Architecture & Data Sources

- **Data Sources**:
  - `getEmployees()` -> To build reporting manager relationships (`reportingManagerId`) and find subordinates.
  - `getProjects()` -> To find projects where the user is assigned or where subordinates are allocated.
  - `getAllocations()` -> To map project-to-employee allocations.
  - JWT Claims (`roles`, `IsSystemAdmin`) -> To determine user management level (L1/L2/L3).

- **New / Updated Component**:
  - Create `timesheet-frontend/src/components/RoleHierarchyView.jsx` to render the interactive reporting tree and team allocation breakdown.
  - Integrate `RoleHierarchyView` into `UnifiedDashboard.jsx` as a dedicated tab (`Hierarchy` or `Team & Hierarchy`) and optionally within employee views.

---

## Detailed Task Breakdown

### Task 1: Create Role Hierarchy & Team Component (`RoleHierarchyView.jsx`)
- Build tree traversal logic for subordinates based on `reportingManagerId`.
- Build project mapping logic to display projects led by or allocated to the user and their reporting chain.
- Style with clean CSS cards, connect lines/badges, and status indicators.

### Task 2: Integrate into UnifiedDashboard & Navigation
- Add "👥 Hierarchy & Team" tab to sidebar navigation in `UnifiedDashboard.jsx`.
- Ensure proper fallback and loading states when employee data or reporting manager info is loading.

### Task 3: Validation & Build Verification
- Run `npm --prefix timesheet-frontend run build` to verify frontend compilation.

---

## Validation & Verification Plan
1. Run frontend build to check syntax and imports.
2. Test login with Manager/Admin accounts to verify hierarchy rendering of subordinates.
3. Test login with standard Employee account to verify reporting manager and personal project assignments.
