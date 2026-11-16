import React, { useState, useEffect, useCallback, useMemo } from "react";
import { getExpenses, createExpense, updateExpense, deleteExpense, updateExpenseStatus, getProjects, getAllocationsByEmployee, getEmployees } from "../Services/Api";
import { designSystem, globalStyles } from "../styles/designSystem";
import Button from "./Button";
import Modal from "./Modal";

const formatDate = (val) => {
  if (!val) return "";
  const d = new Date(val);
  return isNaN(d) ? val : d.toLocaleDateString("en-CA");
};

const inputStyle = { width: "100%", padding: designSystem.spacing.sm, borderRadius: designSystem.radius.sm, border: `1px solid ${designSystem.colors.divider}` };
const labelStyle = { display: "block", marginBottom: designSystem.spacing.xs, fontSize: "14px", fontWeight: 500 };

const ExpenseManagement = () => {
  const [expenses, setExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employeeAllocations, setEmployeeAllocations] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  
  const [category, setCategory] = useState("Travel");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [projectId, setProjectId] = useState("");
  const [description, setDescription] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [approverComments, setApproverComments] = useState("");

  const [selectedEmployeeFilter, setSelectedEmployeeFilter] = useState("");
  const [returnTo360Id, setReturnTo360Id] = useState("");

  useEffect(() => {
    const filterEmp = localStorage.getItem("expenseEmployeeFilter");
    const returnEmp = localStorage.getItem("returnTo360Id");
    if (filterEmp) {
      setSelectedEmployeeFilter(filterEmp);
      localStorage.removeItem("expenseEmployeeFilter");
    }
    if (returnEmp) {
      setReturnTo360Id(returnEmp);
      localStorage.removeItem("returnTo360Id");
    }
  }, []);

  const employeeId = localStorage.getItem("employeeId");

  const loadData = useCallback(async () => {
    try {
      const expRes = await getExpenses();
      setExpenses(expRes.data || []);
      const projRes = await getProjects();
      setProjects(projRes.data || []);

      if (employeeId) {
        const allocRes = await getAllocationsByEmployee(employeeId);
        setEmployeeAllocations(allocRes.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  }, [employeeId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Projects relevant to employee's allocations
  const employeeProjects = projects.filter(p => 
    employeeAllocations.some(a => Number(a.projectId) === Number(p.projectId))
  );

  const availableProjects = employeeProjects.length > 0 ? employeeProjects : projects;

  useEffect(() => {
    if (availableProjects.length > 0 && !projectId) {
      setProjectId(availableProjects[0].projectId);
    }
  }, [availableProjects, projectId]);

  const [editingExpenseId, setEditingExpenseId] = useState(null);

  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const res = await getEmployees();
        setEmployees(res.data || []);
      } catch (e) {
        console.error("Error fetching employees:", e);
      } finally {
        setEmployeesLoading(false);
      }
    };

    fetchEmployees();
  }, []);

  const getEmployeeName = (id) => {
  const employee = employees.find(
    emp => String(emp.id) === String(id)
  );

  return employee?.name || employee?.fullName || null;
};

const [employeesLoading, setEmployeesLoading] = useState(true);

  const userRole = (localStorage.getItem("role") || "").toLowerCase();
  const profileName = (localStorage.getItem("profileName") || "").toLowerCase();
  const isL1OrAdmin = userRole === "admin" || userRole === "l1" || profileName.includes("admin") || profileName.includes("hr");

  const openCreateModal = () => {
    setEditingExpenseId(null);
    setCategory("Travel");
    setAmount("");
    setDate(new Date().toISOString().split("T")[0]);
    setProjectId(availableProjects[0]?.projectId || "");
    setDescription("");
    setReceiptUrl("");
    setShowModal(true);
  };

  const openEditModal = (exp) => {
    setEditingExpenseId(exp.expenseClaimId);
    setCategory(exp.category);
    setAmount(exp.amount);
    setDate(exp.date ? exp.date.split("T")[0] : new Date().toISOString().split("T")[0]);
    setProjectId(exp.projectId);
    setDescription(exp.description);
    setReceiptUrl(exp.receiptUrl || "");
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this expense claim?")) return;
    try {
      await deleteExpense(id);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete expense claim");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        employeeId,
        projectId: Number(projectId),
        category,
        amount: Number(amount),
        date: new Date(date).toISOString(),
        description,
        receiptUrl
      };

      if (editingExpenseId) {
        await updateExpense(editingExpenseId, payload);
      } else {
        await createExpense(payload);
      }

      setShowModal(false);
      setEditingExpenseId(null);
      setAmount("");
      setDescription("");
      setReceiptUrl("");
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to submit expense claim");
    }
  };

  const handleReview = async (status) => {
    if (!selectedExpense) return;
    try {
      await updateExpenseStatus(selectedExpense.expenseClaimId, {
        status,
        comments: approverComments
      });
      setShowReviewModal(false);
      setSelectedExpense(null);
      setApproverComments("");
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update expense status");
    }
  };

  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const currentYearNum = new Date().getFullYear();
  const expProfileName = (localStorage.getItem("profileName") || "").toLowerCase();
  const expUserRole = (localStorage.getItem("role") || "").toLowerCase();
  const isSysAdmin = expProfileName.includes("admin") || expProfileName.includes("system administrator") || expUserRole === "admin" || expUserRole === "l1";

  const availableYears = useMemo(() => {
    const years = [currentYearNum - 1, currentYearNum];
    if (isSysAdmin) {
      years.push(currentYearNum + 1, currentYearNum + 2);
    }
    expenses.forEach(exp => {
      if (exp.date) {
        const y = new Date(exp.date).getFullYear();
        if (!years.includes(y)) years.push(y);
      }
    });
    return Array.from(new Set(years)).sort((a, b) => b - a);
  }, [currentYearNum, isSysAdmin, expenses]);

  const filteredExpenses = expenses.filter(exp => {
    if (exp.date) {
      const year = new Date(exp.date).getFullYear();
      if (year !== Number(selectedYear)) return false;
    }
    if (!selectedEmployeeFilter) return true;
    return String(exp.employeeId) === String(selectedEmployeeFilter);
  });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: designSystem.spacing.lg }}>
        <div style={{ display: "flex", alignItems: "center", gap: designSystem.spacing.md }}>
          {returnTo360Id && (
            <Button
              variant="secondary"
              onClick={() => {
                const event = new CustomEvent("navigate-dashboard-tab", { detail: { tab: "employees", view360Id: returnTo360Id } });
                window.dispatchEvent(event);
              }}
            >
              ← Back to Employee Details
            </Button>
          )}
          <h2 style={{ ...designSystem.typography.h2, margin: 0 }}>Expense Management</h2>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <label style={{ fontWeight: "bold" }}>Year:</label>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            style={{ padding: "6px 12px", borderRadius: designSystem.radius.sm, border: `1px solid ${designSystem.colors.border || "#ccc"}` }}
          >
            {availableYears.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <Button variant="primary" onClick={openCreateModal}>Submit Expense Claim</Button>
        </div>
      </div>

      {selectedEmployeeFilter && (
        <div style={{ background: designSystem.colors.surfaceHover, padding: designSystem.spacing.sm, borderRadius: designSystem.radius.sm, marginBottom: designSystem.spacing.md, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Showing expense claims filtered for employee Name: {" "} <strong>{employeesLoading? "Loading"
          :getEmployeeName(selectedEmployeeFilter) || "Employee not found"}</strong></span>
          <Button variant="secondary" size="small" onClick={() => setSelectedEmployeeFilter("")}>Clear Filter (View All)</Button>
        </div>
      )}

      <div style={globalStyles.tableWrapper}>
        <table style={globalStyles.table}>
          <thead>
            <tr style={globalStyles.tableHeader}>
              <th style={globalStyles.tableheadercell}>Date</th>
              <th style={globalStyles.tableheadercell}>Employee</th>
              <th style={globalStyles.tableheadercell}>Project</th>
              <th style={globalStyles.tableheadercell}>Category</th>
              <th style={globalStyles.tableheadercell}>Amount</th>
              <th style={globalStyles.tableheadercell}>Status</th>
              <th style={globalStyles.tableheadercell}>Description</th>
              <th style={globalStyles.tableheadercell}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredExpenses.map((exp) => {
              const isOwner = String(exp.employeeId) === String(employeeId);
              const isReportingManagerOfEmployee = exp.employee?.reportingManagerId === employeeId;
              const canReview = exp.status === "Pending" && (isL1OrAdmin || isReportingManagerOfEmployee);

              return (
                <tr key={exp.expenseClaimId} style={globalStyles.tableRowEven}>
                  <td style={globalStyles.tableCell}>{formatDate(exp.date)}</td>
                  <td style={globalStyles.tableCell}>{exp.employee?.name || exp.employeeId}</td>
                  <td style={globalStyles.tableCell}>{exp.project?.projectName || exp.projectId}</td>
                  <td style={globalStyles.tableCell}>{exp.category}</td>
                  <td style={globalStyles.tableCell}>₹{exp.amount.toFixed(2)}</td>
                  <td style={{ ...globalStyles.tableCell, fontWeight: "bold", color: exp.status === "Approved" ? designSystem.colors.success : exp.status === "Rejected" ? designSystem.colors.error : designSystem.colors.warning }}>
                    {exp.status}
                  </td>
                  <td style={globalStyles.tableCell}>{exp.description}</td>
                  <td style={globalStyles.tableCell}>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {canReview && (
                        <Button variant="secondary" size="small" onClick={() => { setSelectedExpense(exp); setShowReviewModal(true); }}>Review</Button>
                      )}
                      {isOwner && exp.status === "Pending" && (
                        <>
                          <Button variant="secondary" size="small" onClick={() => openEditModal(exp)}>Edit</Button>
                          <Button variant="secondary" size="small" onClick={() => handleDelete(exp.expenseClaimId)} style={{ color: designSystem.colors.error }}>Delete</Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredExpenses.length === 0 && (
              <tr>
                <td colSpan="8" style={{ ...globalStyles.tableCell, textAlign: "center", color: designSystem.colors.textSecondary }}>No expense claims found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingExpenseId ? "Edit Expense Claim" : "Submit Expense Claim"}>
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: designSystem.spacing.md }}>
          <div>
            <label style={labelStyle}>Project</label>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} style={inputStyle} required>
              {availableProjects.map((p) => (
                <option key={p.projectId} value={p.projectId}>{p.projectName}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
              <option value="Travel">Travel</option>
              <option value="Food">Food</option>
              <option value="Supplies">Supplies</option>
              <option value="Client Entertainment">Client Entertainment</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Amount (₹)</label>
            <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} style={inputStyle} required />
          </div>
          <div>
            <label style={labelStyle}>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} required />
          </div>
          <div>
            <label style={labelStyle}>Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} style={inputStyle} rows="3" required />
          </div>
          <div>
            <label style={labelStyle}>Upload Receipt Document (Image / PDF)</label>
            <input 
              type="file" 
              accept="image/*,application/pdf" 
              onChange={(e) => {
                const file = e.target.files[0];
                if (!file) return;
                if (file.size > 2 * 1024 * 1024) {
                  alert("File size exceeds 2MB limit.");
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  setReceiptUrl(reader.result); // Base64 document string
                };
                reader.readAsDataURL(file);
              }} 
              style={inputStyle} 
            />
            {receiptUrl && <small style={{ color: designSystem.colors.success, display: "block", marginTop: "4px" }}>✓ Document attached successfully</small>}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: designSystem.spacing.sm, marginTop: designSystem.spacing.md }}>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit">Submit Claim</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showReviewModal} onClose={() => setShowReviewModal(false)} title="Review Expense Claim">
        <div style={{ display: "flex", flexDirection: "column", gap: designSystem.spacing.md }}>
          <p><strong>Employee:</strong> {selectedExpense?.employee?.name}</p>
          <p><strong>Amount:</strong> ₹{selectedExpense?.amount?.toFixed(2)}</p>
          <p><strong>Category:</strong> {selectedExpense?.category}</p>
          <p><strong>Description:</strong> {selectedExpense?.description}</p>
          <div>
            <label style={labelStyle}>Approver Comments</label>
            <textarea value={approverComments} onChange={(e) => setApproverComments(e.target.value)} style={inputStyle} rows="3" placeholder="Add comments..." />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: designSystem.spacing.sm, marginTop: designSystem.spacing.md }}>
            <Button variant="secondary" onClick={() => handleReview("Rejected")} style={{ background: designSystem.colors.error, color: "white" }}>Reject</Button>
            <Button variant="primary" onClick={() => handleReview("Approved")} style={{ background: designSystem.colors.success, color: "white" }}>Approve</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ExpenseManagement;
