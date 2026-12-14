import React, { useEffect, useState, useRef } from "react";
import { getEmployees, addEmployee, updateEmployee, assignEmployeeRole, resetEmployeePassword, forgotPassword, getRoles, uploadBulkEmployees, getProfiles } from "../Services/Api";
import { jwtDecode } from "jwt-decode";
import { designSystem, globalStyles } from "../styles/designSystem";
import Modal from "./Modal";
import ErrorModal from "./ErrorModal";
import Button from "./Button";
import Employee360View from "./Employee360View";
import * as XLSX from "xlsx";

export default function EmployeeList() {
  const [employees, setEmployees] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [roles, setRoles] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [newEmployee, setNewEmployee] = useState({ name: "", email: "", department: "", status: "", empCode: "", reportingManagerId: "" });
  const [assigningRole, setAssigningRole] = useState(null);
  const [selectedRole, setSelectedRole] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [viewing360Id, setViewing360Id] = useState(null);
  
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [formError, setFormError] = useState("");
  const [bulkData, setBulkData] = useState([]);
  const [bulkHeaders, setBulkHeaders] = useState([]);
  const [columnMapping, setColumnMapping] = useState({ Name: "", Email: "", Department: "" });
  const [bulkErrors, setBulkErrors] = useState([]);
  const [showErrorLog, setShowErrorLog] = useState(false);
  const fileInputRef = useRef(null);

  const employeesPerPage = 8;

  // Check if viewing 360 was requested from navigation event
  useEffect(() => {
    const handleView360Event = (event) => {
      if (event.detail?.view360Id) {
        setViewing360Id(event.detail.view360Id);
      }
    };
    window.addEventListener("open-employee-360", handleView360Event);
    return () => window.removeEventListener("open-employee-360", handleView360Event);
  }, []);

  useEffect(() => {
    checkAdminRole();
    loadEmployees();
    loadRoles();
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    try {
      const res = await getProfiles();
      setProfiles(res.data || []);
    } catch (e) {
      console.error("Failed to load profiles", e);
    }
  };

  const checkAdminRole = () => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        // Check for System Admin profile (takes precedence over role)
        const isSystemAdmin = decoded["isSystemAdmin"] === "true" || decoded["isSystemAdmin"] === true;
        setIsAdmin(isSystemAdmin);
      } catch (e) {
        setIsAdmin(false);
      }
    }
  };

  const loadEmployees = async () => {
    try {
      const res = await getEmployees();
      setEmployees(res.data);
    } catch (error) {
      const msg = error.customMessage || error.response?.data?.message || "Failed to load employees.";
      setFormError(msg);
    }
  };

  const loadRoles = async () => {
    try {
      const res = await getRoles();
      setRoles(res.data);
    } catch (error) {
      const msg = error.customMessage || error.response?.data?.message || "Failed to load roles.";
      setFormError(msg);
    }
  };

  const handleAddEmployee = async () => {
    try {
      setFormError("");
      const payload = {
        name: newEmployee.name,
        email: newEmployee.email,
        department: newEmployee.department || "",
        status: newEmployee.status || "Active",
        empCode: newEmployee.empCode || "",
        reportingManagerId: newEmployee.reportingManagerId || null,
        profileId: null
      };
      await addEmployee(payload);
      setNewEmployee({ name: "", email: "", department: "", status: "", empCode: "", reportingManagerId: "" });
      setShowForm(false);
      loadEmployees();
    } catch (error) {
      const msg = error.customMessage || error.response?.data?.message || "Failed to add employee.";
      setFormError(msg);
      window.alert(msg);
    }
  };

  const handleUpdateEmployee = async () => {
    try {
      setFormError("");
      const updateData = {
        id: editingEmployee.id,
        name: editingEmployee.name,
        email: editingEmployee.email,
        department: editingEmployee.department || "",
        status: editingEmployee.status,
        empCode: editingEmployee.empCode || "",
        reportingManagerId: editingEmployee.reportingManagerId || null,
        profileId: editingEmployee.profileId !== undefined ? editingEmployee.profileId : null
      };
      await updateEmployee(editingEmployee.id, updateData);
      setEditingEmployee(null);
      loadEmployees();
    } catch (error) {
      const msg = error.customMessage || error.response?.data?.message || "Failed to update employee.";
      setFormError(msg);
      window.alert(msg);
    }
  };

  const handleAssignRole = async (employeeId, role) => {
    try {
      await assignEmployeeRole(employeeId, { Role: role });
      setAssigningRole(null);
      setSelectedRole("");
      loadEmployees();
    } catch (error) {
      alert("Failed to assign role: " + (error.response?.data?.message || error.message));
    }
  };

  const handleResetPassword = async (employee, password) => {
    try {
      const id = typeof employee === "object" && employee !== null ? (employee.id || employee.userId) : employee;
      if (!password || !password.trim()) {
        alert("Please enter a new password.");
        return;
      }
      await resetEmployeePassword(id, { newPassword: password });
      setResettingPassword(null);
      setNewPassword("");
      alert("Password reset successfully!");
    } catch (error) {
      alert("Failed to reset password: " + (error.response?.data?.message || error.message));
    }
  };

  const handleSendResetLink = async (email) => {
    try {
      if (!email) {
        alert("Employee does not have an email address configured.");
        return;
      }
      await forgotPassword({ email });
      alert(`Password reset link sent to ${email} successfully!`);
      setResettingPassword(null);
      setNewPassword("");
    } catch (error) {
      alert("Failed to send reset link: " + (error.response?.data?.message || error.message));
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: "binary" });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
      if (data.length > 0) {
          const headers = data[0];
          setBulkHeaders(headers);
          
          let initialMapping = { Name: "", Email: "", Department: "", EmpCode: "" };
          headers.forEach(h => {
              const lower = h.toLowerCase();
              if(lower.includes("name")) initialMapping.Name = h;
              if(lower.includes("email")) initialMapping.Email = h;
              if(lower.includes("dept") || lower.includes("department")) initialMapping.Department = h;
              if(lower.includes("code") || lower.includes("empcode")) initialMapping.EmpCode = h;
          });
          setColumnMapping(initialMapping);

          const rows = data.slice(1).map(row => {
              let obj = {};
              headers.forEach((h, i) => obj[h] = row[i]);
              return obj;
          });
          setBulkData(rows);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleBulkSubmit = async () => {
    if (!columnMapping.Name || !columnMapping.Email) {
        alert("Name and Email mappings are required.");
        return;
    }
    
    const validEmployees = [];
    const errorLog = [];
    
    bulkData.forEach((row, index) => {
        const name = row[columnMapping.Name];
        const email = row[columnMapping.Email];
        const department = row[columnMapping.Department] || "";
        const empCode = columnMapping.EmpCode ? row[columnMapping.EmpCode] : undefined;
        
        if (!name || !email) {
            errorLog.push({
                row: index + 2, // +2 because data starts at row 2 (after header)
                name: name || "MISSING",
                email: email || "MISSING",
                department: department,
                reason: "Missing required field: " + (!name ? "Name" : "") + (!name && !email ? " and " : "") + (!email ? "Email" : "")
            });
        } else {
            validEmployees.push({
                name: name,
                email: email,
                department: department,
                empCode: empCode ? String(empCode).trim() : undefined,
                status: "Active"
            });
        }
    });
    
    setBulkErrors(errorLog);
    
    if (validEmployees.length === 0) {
        alert("No valid employees to upload. All rows have missing Name or Email.");
        setShowErrorLog(true);
        return;
    }
    
    if (errorLog.length > 0) {
        const confirmUpload = window.confirm(
            `${errorLog.length} row(s) have missing Name or Email and will be skipped.\n\n` +
            `Do you want to upload the ${validEmployees.length} valid employee(s)?`
        );
        if (!confirmUpload) {
            return;
        }
    }

    try {
        await uploadBulkEmployees(validEmployees);
        alert(`Upload successful! ${validEmployees.length} employee(s) uploaded.`);
        setShowBulkUpload(false);
        setBulkData([]);
        setBulkHeaders([]);
        setBulkErrors([]);
        loadEmployees();
    } catch(e) {
        console.error(e);
        alert("Failed bulk upload: " + (e.response?.data?.message || e.message));
    }
  };

  const filteredEmployees = employees.filter(
    (emp) =>
      emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const indexOfLastEmployee = currentPage * employeesPerPage;
  const indexOfFirstEmployee = indexOfLastEmployee - employeesPerPage;
  const currentEmployees = filteredEmployees.slice(indexOfFirstEmployee, indexOfLastEmployee);
  const totalPages = Math.ceil(filteredEmployees.length / employeesPerPage);

  const formatRoles = (roles) => {
    if (!roles || roles.length === 0) return "No roles";
    return roles.join(", ");
  };

  const labelStyle = { display: "block", marginBottom: designSystem.spacing.xs, color: designSystem.colors.text, ...designSystem.typography.bodyMedium };
  const inputStyle = { ...globalStyles.input, marginBottom: designSystem.spacing.sm };

  if (viewing360Id) {
    return <Employee360View employeeId={viewing360Id} onBack={() => setViewing360Id(null)} onNavigateTab={(tab) => {
      // If parent has a way to switch tabs, e.g. via custom event or prop
      const tabEvent = new CustomEvent("navigate-dashboard-tab", { detail: { tab } });
      window.dispatchEvent(tabEvent);
    }} />;
  }

  return (
    <div style={{ padding: designSystem.spacing.lg, maxWidth: "1100px", margin: "0 auto", fontFamily: "Roboto, Arial, sans-serif" }}>
      <ErrorModal message={formError} onClose={() => setFormError("")} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: designSystem.spacing.md }}>
        <h2 style={{ margin: 0, ...designSystem.typography.h1, color: designSystem.colors.text }}>Employees</h2>
        <div>
          <Button variant="secondary" onClick={() => setShowBulkUpload(!showBulkUpload)} style={{ marginRight: designSystem.spacing.sm }}>
            Bulk Upload
          </Button>
          <Button variant="primary" onClick={() => setShowForm(!showForm)}>
            {showForm ? "Cancel" : "+ Add Employee"}
          </Button>
        </div>
      </div>

      {showBulkUpload && (
        <div style={{ ...globalStyles.card, marginBottom: designSystem.spacing.sm }}>
            <h3 style={designSystem.typography.h3}>Bulk Upload (.csv, .xls, .xlsx)</h3>
            <input type="file" accept=".csv, .xls, .xlsx" ref={fileInputRef} onChange={handleFileUpload} style={{marginBottom: designSystem.spacing.sm}} />
            
            {bulkHeaders.length > 0 && (
                <div>
                    <h4 style={{marginTop: designSystem.spacing.sm}}>Map Columns</h4>
                    <div style={{display: 'flex', gap: designSystem.spacing.md, flexWrap: 'wrap'}}>
                        <div style={{ ...designSystem.typography.h3}}>
                            <label style={labelStyle}>*Existing columns</label> 
                            <label style={labelStyle}>Match uploaded file <br/>with existing columns</label>
                        </div>
                        <div>
                            <label style={labelStyle}>Name Column</label>
                            <select value={columnMapping.Name} onChange={e => setColumnMapping({...columnMapping, Name: e.target.value})} style={inputStyle}>
                                <option value="">-Select-</option>
                                {bulkHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                            </select>
                        </div>
                        <div>
                            <label style={labelStyle}>Email Column</label>
                            <select value={columnMapping.Email} onChange={e => setColumnMapping({...columnMapping, Email: e.target.value})} style={inputStyle}>
                                <option value="">-Select-</option>
                                {bulkHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                            </select>
                        </div>
                        <div>
                            <label style={labelStyle}>Department Column</label>
                            <select value={columnMapping.Department} onChange={e => setColumnMapping({...columnMapping, Department: e.target.value})} style={inputStyle}>
                                <option value="">-Select-</option>
                                {bulkHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                            </select>
                        </div>
                    </div>
                    <Button variant="primary" onClick={handleBulkSubmit}>Upload {bulkData.length} Employees</Button>
                    
                    {bulkErrors.length > 0 && (
                        <div style={{ marginTop: designSystem.spacing.md, border: `1px solid ${designSystem.colors.warning}`, borderRadius: designSystem.radius, padding: designSystem.spacing.md }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: designSystem.spacing.sm }}>
                                <h4 style={{ margin: 0, color: designSystem.colors.warning }}>
                                    ⚠️ {bulkErrors.length} Row(s) Skipped - Missing Data
                                </h4>
                                <Button variant="secondary" size="small" onClick={() => setShowErrorLog(!showErrorLog)}>
                                    {showErrorLog ? "Hide" : "View"} Error Log
                                </Button>
                            </div>
                            
                            {showErrorLog && (
                                <div style={{ overflowX: "auto", marginTop: designSystem.spacing.sm }}>
                                    <table style={{ ...globalStyles.table, width: "100%" }}>
                                        <thead>
                                            <tr style={{ ...globalStyles.tableHeader }}>
                                                <th style={globalStyles.tableheadercell}>Row</th>
                                                <th style={globalStyles.tableheadercell}>Name</th>
                                                <th style={globalStyles.tableheadercell}>Email</th>
                                                <th style={globalStyles.tableheadercell}>Department</th>
                                                <th style={globalStyles.tableheadercell}>Reason</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {bulkErrors.map((err, idx) => (
                                                <tr key={idx} style={{ ...globalStyles.tableRowEven }}>
                                                    <td style={{ ...globalStyles.tableCell }}>{err.row}</td>
                                                    <td style={{ ...globalStyles.tableCell }}>{err.name}</td>
                                                    <td style={{ ...globalStyles.tableCell }}>{err.email}</td>
                                                    <td style={{ ...globalStyles.tableCell }}>{err.department || "—"}</td>
                                                    <td style={{ ...globalStyles.tableCell, color: designSystem.colors.error }}>{err.reason}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    <p style={{ ...designSystem.typography.caption, color: designSystem.colors.textSecondary, marginTop: designSystem.spacing.sm }}>
                                        These rows were not uploaded due to missing Name or Email. Please fix the data in your file and re-upload.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
      )}

      {showForm && (
        <div style={{ ...globalStyles.card, marginBottom: designSystem.spacing.md }}>
          <div style={{ display: "flex", gap: designSystem.spacing.sm, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: 1, minWidth: "120px" }}>
              <label style={labelStyle}>Emp Code</label>
              <input placeholder="e.g. EMP001" value={newEmployee.empCode} onChange={(e) => setNewEmployee({ ...newEmployee, empCode: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ flex: 1, minWidth: "140px" }}>
              <label style={labelStyle}>Name</label>
              <input placeholder="Name" value={newEmployee.name} onChange={(e) => setNewEmployee({ ...newEmployee, name: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ flex: 1, minWidth: "180px" }}>
              <label style={labelStyle}>Email</label>
              <input placeholder="Email" value={newEmployee.email} onChange={(e) => setNewEmployee({ ...newEmployee, email: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ flex: 1, minWidth: "120px" }}>
              <label style={labelStyle}>Department</label>
              <input placeholder="Department" value={newEmployee.department} onChange={(e) => setNewEmployee({ ...newEmployee, department: e.target.value })} style={inputStyle} />
            </div>
            <div style={{ flex: 1, minWidth: "140px" }}>
              <label style={labelStyle}>Reporting Manager</label>
              <select value={newEmployee.reportingManagerId || ""} onChange={(e) => setNewEmployee({ ...newEmployee, reportingManagerId: e.target.value })} style={inputStyle}>
                <option value="">-- None --</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name} ({emp.empCode})</option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1, minWidth: "120px" }}>
              <label style={labelStyle}>Status</label>
              <select value={newEmployee.status} onChange={(e) => setNewEmployee({ ...newEmployee, status: e.target.value })} style={inputStyle}>
                <option value="">Select</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <Button variant="primary" onClick={handleAddEmployee}>Save</Button>
          </div>
        </div>
      )}

      <div style={{ marginBottom: designSystem.spacing.md }}>
        <input
          type="text"
          placeholder="Search by name or email..."
          value={searchTerm}
          onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
          style={{ ...inputStyle, width: "100%", maxWidth: "400px" }}
        />
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ ...globalStyles.table }}>
          <thead>
            <tr style={{ ...globalStyles.tableHeader }}>
              <th style={globalStyles.tableheadercell}>Emp Code</th>
              <th style={globalStyles.tableheadercell}>Name</th>
              <th style={globalStyles.tableheadercell}>Email</th>
              <th style={globalStyles.tableheadercell}>Profile</th>
              <th style={globalStyles.tableheadercell}>Roles</th>
              <th style={globalStyles.tableheadercell}>Status</th>
              <th style={globalStyles.tableheadercell}>Action</th>
            </tr>
          </thead>
          <tbody>
            {currentEmployees.map((emp) => {
              const prof = profiles.find(p => String(p.profileId || p.id) === String(emp.profileId));
              return (
              <tr key={emp.id} style={{ ...globalStyles.tableRowEven }}>
                <td style={{ ...globalStyles.tableCell }}>{emp.empCode || "—"}</td>
                <td style={{ ...globalStyles.tableCell }}>{emp.name}</td>
                <td style={{ ...globalStyles.tableCell }}>{emp.email}</td>
                <td style={{ ...globalStyles.tableCell }}>
                  <span style={{ background: prof ? "#e1f5fe" : "#f1f2f6", color: prof ? "#0288d1" : "#718096", padding: "3px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "500" }}>
                    {prof?.name || emp.profileName || "Not Assigned"}
                  </span>
                </td>
                <td style={{ ...globalStyles.tableCell }}>{formatRoles(emp.roles)}</td>
                <td style={{ ...globalStyles.tableCell }}>{emp.status}</td>
                <td style={{ ...globalStyles.tableCell }}>
                  <Button variant="secondary" size="small" onClick={() => setViewing360Id(emp.id)} style={{ marginRight: designSystem.spacing.xs}}>View</Button>
                  {/* <Button variant="secondary" size="small" onClick={() => setSelectedEmployee(emp)} style={{ marginRight: designSystem.spacing.xs }}>View</Button> */}
                  <Button variant="secondary" size="small" onClick={() => setEditingEmployee(emp)} style={{ marginRight: designSystem.spacing.xs }}>Edit</Button>
                  {isAdmin && (
                    <>
                      <Button variant="secondary" size="small" onClick={() => setAssigningRole(emp.id)} style={{ marginRight: designSystem.spacing.xs }}>Role</Button>
                      <Button variant="secondary" size="small" onClick={() => setResettingPassword(emp)}>Reset Password</Button>
                    </>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: designSystem.spacing.md, display: "flex", gap: designSystem.spacing.sm, alignItems: "center" }}>
        <Button variant="secondary" size="small" disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)}>Prev</Button>
        <span style={{ ...designSystem.typography.body }}>Page {currentPage} of {totalPages}</span>
        <Button variant="secondary" size="small" disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)}>Next</Button>
      </div>

      {/* View Employee Modal */}
      <Modal
        isOpen={!!selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
        title="Employee Details"
        footer={<Button variant="secondary" onClick={() => setSelectedEmployee(null)}>Close</Button>}
      >
        {selectedEmployee && (
          <div>
            <p><strong>Name:</strong> {selectedEmployee.name}</p>
            <p><strong>Email:</strong> {selectedEmployee.email}</p>
            <p><strong>Roles:</strong> {formatRoles(selectedEmployee.roles)}</p>
            <p><strong>Status:</strong> {selectedEmployee.status}</p>
            <p><strong>Department:</strong> {selectedEmployee.department || "N/A"}</p>
            <p><strong>Reporting Manager:</strong> {selectedEmployee.reportingManagerName || "None"}</p>
            <p><strong>Profile:</strong> <span style={{ fontWeight: 500, color: designSystem.colors.primary }}>{selectedEmployee.profileName || "None"}</span></p>
          </div>
        )}
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        isOpen={!!editingEmployee}
        onClose={() => setEditingEmployee(null)}
        title="Edit Employee"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingEmployee(null)}>Cancel</Button>
            <Button variant="primary" onClick={handleUpdateEmployee}>Update</Button>
          </>
        }
      >
        {editingEmployee && (
          <div>
            <label style={labelStyle}>Employee Code</label>
            <input placeholder="Employee Code" value={editingEmployee.empCode} onChange={(e) => setEditingEmployee({ ...editingEmployee, empCode: e.target.value.toUpperCase() })} style={inputStyle} />
            <label style={labelStyle}>Name</label>
            <input placeholder="Name" value={editingEmployee.name} onChange={(e) => setEditingEmployee({ ...editingEmployee, name: e.target.value })} style={inputStyle} />
            <label style={labelStyle}>Email</label>
            <input placeholder="Email" value={editingEmployee.email} onChange={(e) => setEditingEmployee({ ...editingEmployee, email: e.target.value })} style={inputStyle} />
            <label style={labelStyle}>Department</label>
            <input placeholder="Department" value={editingEmployee.department || ""} onChange={(e) => setEditingEmployee({ ...editingEmployee, department: e.target.value })} style={inputStyle} />
            <label style={labelStyle}>Reporting Manager</label>
            <select value={editingEmployee.reportingManagerId || ""} onChange={(e) => setEditingEmployee({ ...editingEmployee, reportingManagerId: e.target.value })} style={inputStyle}>
              <option value="">-- None --</option>
              {employees.filter(emp => emp.id !== editingEmployee.id).map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name} ({emp.empCode})</option>
              ))}
            </select>
            <label style={labelStyle}>Status</label>
            <select value={editingEmployee.status || ""} onChange={(e) => setEditingEmployee({ ...editingEmployee, status: e.target.value })} style={inputStyle}>
              <option value="">Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <p style={{ ...designSystem.typography.caption, color: designSystem.colors.textSecondary }}>Roles are managed via "Role" button (Admin only)</p>
          </div>
        )}
      </Modal>

      {/* Assign Role Modal */}
      <Modal
        isOpen={!!assigningRole}
        onClose={() => { setAssigningRole(null); setSelectedRole(""); }}
        title="Assign Role"
        footer={
          <>
            <Button variant="secondary" onClick={() => { setAssigningRole(null); setSelectedRole(""); }}>Cancel</Button>
            <Button variant="primary" onClick={() => handleAssignRole(assigningRole, selectedRole)}>Assign</Button>
          </>
        }
      >
        <label style={labelStyle}>Select Role</label>
        <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} style={inputStyle}>
          <option value="">-- Select Role --</option>
              {roles.map((rol) => (
                <option key={rol.id} value={rol.name}>
                  {rol.name}
                  {rol.description && ` (${rol.description})`}
                </option>
              ))}
        </select>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        isOpen={!!resettingPassword}
        onClose={() => { setResettingPassword(null); setNewPassword(""); }}
        title={`Reset Password ${resettingPassword?.name ? `- ${resettingPassword.name}` : ""}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setResettingPassword(null); setNewPassword(""); }}>Cancel</Button>
            {resettingPassword?.email && (
              <Button 
                variant="secondary" 
                onClick={() => handleSendResetLink(resettingPassword.email)}
                style={{ marginRight: designSystem.spacing.xs }}
              >
                Send Reset Link
              </Button>
            )}
            <Button variant="primary" onClick={() => handleResetPassword(resettingPassword, newPassword)}>Set Password</Button>
          </>
        }
      >
        {resettingPassword?.email && (
          <p style={{ ...designSystem.typography.bodySmall, color: designSystem.colors.textSecondary, marginBottom: designSystem.spacing.sm }}>
            Employee Email: <strong>{resettingPassword.email}</strong>
          </p>
        )}
        <label style={labelStyle}>New Password</label>
        <input 
          type="password" 
          placeholder="New Password (min 6 characters)" 
          value={newPassword} 
          onChange={(e) => setNewPassword(e.target.value)} 
          style={inputStyle} 
        />
        <p style={{ ...designSystem.typography.bodySmall, color: designSystem.colors.textSecondary, marginTop: designSystem.spacing.xs }}>
          You can set a new password directly above or click &quot;Send Reset Link&quot; to email a password reset link to the employee.
        </p>
      </Modal>
    </div>
  );
}