# Development Log

## Backend & Frontend Updates (Expense Management & Reporting Manager Enhancements)
- **Expense Claim Workflows**:
  - Added full support for employees to **Edit** or **Delete** their submitted expense claims while status is **Pending**. Once approved or rejected, editing and deletion are locked.
  - Restricted **Review / Approve / Reject** action buttons to the employee's assigned **Reporting Manager** and users with the **L1** or **Admin** role.
  - Implemented file upload capability for receipt documents (Images/PDFs up to 2MB encoded as base64).
- **Reporting Manager Relationship**:
  - Added `ReportingManagerId` and `ReportingManager` self-referencing navigation property to the `Employee` domain entity and DTO.
  - Updated expense routing so claims route to the employee's reporting manager for review.
- **Documentation Updates**:
  - Updated `PROJECT_DOCUMENTATION.md` and `DEVELOPMENT_LOG.md` with complete details on expense editing/deletion permissions, reporting manager routing, and employee 360-degree views.
