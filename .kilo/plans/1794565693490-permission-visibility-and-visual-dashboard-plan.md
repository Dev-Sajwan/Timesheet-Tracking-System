# Implementation Plan: Permission-Based Tab Visibility & Visual Executive Dashboard

## Overview
This plan addresses two user requirements:
1. **Permission-Based Tab Visibility**: Hide dashboard tabs and action buttons in the UI when the user lacks the corresponding permissions or roles, eliminating unexpected 403 error popups when clicking unavailable features.
2. **Visual Executive Dashboard**: Implement a modern Analytics & Overview tab with summary cards (Total Employees, Total Projects, Total Expenses, Active Allocations) and interactive charts (Project-wise Employee Allocation Percentage distribution, Expense breakdown by category/month).

---

## Architecture & Data Flow

### 1. Permission-Based Tab Visibility
- **Current State**: `UnifiedDashboard.jsx` renders tabs unconditionally or checks basic admin roles, while API requests trigger global error popups on 403.
- **Proposed Solution**:
  - Enhance permission evaluation in `UnifiedDashboard.jsx` using `permissions` array from `localStorage.getItem("permissions")` and JWT claims (`roles`, `isSystemAdmin`).
  - Conditionally render sidebar navigation items (Employees, Projects, Allocations, Approvals, Leave, Expenses, Permissions, Profiles) based on permission/role check helpers (e.g., `hasPermission("Manage Employees")`, `isAdmin`).
  - Hide management action buttons (Create, Edit, Delete) inside individual list views when the specific permission is absent.

### 2. Visual Executive Dashboard (Analytics Tab)
- **New Component**: `AnalyticsDashboard.jsx` (or added as the default landing tab `Dashboard`).
- **Data Sources**:
  - `getEmployees()` -> Total employee count, department breakdowns.
  - `getProjects()` -> Total projects, active projects.
  - `getAllocations()` -> Project-wise employee headcount & allocation percentage distribution.
  - `getExpenses()` -> Total expenses, category totals.
- **UI & Libraries**:
  - Use lightweight charting library (e.g., `recharts` if available in package.json, or custom SVG/CSS progress bars for zero extra dependencies).
  - Clean KPI metric cards at the top.

---

## Detailed Task Breakdown

### Task 1: Permission Guard Helpers & Tab Filtering in UnifiedDashboard
- Define permission validation helper functions in `UnifiedDashboard.jsx`.
- Wrap navigation tabs with permission checks (e.g. Employee tab requires employee permission or Admin/Manager role; Permission Manager requires Admin/L1).

### Task 2: Conditional Action Buttons in Component Views
- Update `EmployeeList.js`, `ProjectList.js`, `AllocationList.js`, `ExpenseManagement.jsx`, and `HolidayList.jsx` to check user permissions before rendering Add/Edit/Delete buttons.

### Task 3: Visual Analytics Dashboard Component
- Create `timesheet-frontend/src/components/AnalyticsDashboard.jsx`.
- Fetch aggregate data across employees, projects, allocations, and expenses.
- Render summary stat cards and visual breakdown charts (Project-wise employee allocation percentage & Expense categories).

---

## Validation & Verification Plan
1. Run `npm --prefix timesheet-frontend run build` to verify frontend compilation.
2. Test login with a standard Employee account to confirm unauthorized tabs are hidden without 403 alerts.
3. Test login with Admin account to confirm the new visual Analytics Dashboard displays correct metrics and charts.
