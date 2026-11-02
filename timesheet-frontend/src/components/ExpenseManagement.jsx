import React, { useState, useEffect } from "react";
import { getExpenses, createExpense, updateExpenseStatus, getProjects } from "../Services/Api";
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

  useEffect(() => {
    const filterEmp = localStorage.getItem("expenseEmployeeFilter");
    if (filterEmp) {
      setSelectedEmployeeFilter(filterEmp);
      localStorage.removeItem("expenseEmployeeFilter");
    }
  }, []);

  const employeeId = localStorage.getItem("employeeId");

  const loadData = async () => {
    try {
      const expRes = await getExpenses();
      setExpenses(expRes.data || []);
      const projRes = await getProjects();
      setProjects(projRes.data || []);
      if (projRes.data && projRes.data.length > 0 && !projectId) {
        setProjectId(projRes.data[0].projectId);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await createExpense({
        employeeId,
        projectId: Number(projectId),
        category,
        amount: Number(amount),
        date: new Date(date).toISOString(),
        description,
        receiptUrl
      });
      setShowModal(false);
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

  const filteredExpenses = expenses.filter(exp => {
    if (!selectedEmployeeFilter) return true;
    return String(exp.employeeId) === String(selectedEmployeeFilter);
  });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: designSystem.spacing.lg }}>
        <h2 style={{ ...designSystem.typography.h2, margin: 0 }}>Expense Management</h2>
        <Button variant="primary" onClick={() => setShowModal(true)}>Submit Expense Claim</Button>
      </div>

      {selectedEmployeeFilter && (
        <div style={{ background: designSystem.colors.surfaceHover, padding: designSystem.spacing.sm, borderRadius: designSystem.radius.sm, marginBottom: designSystem.spacing.md, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Showing expense claims filtered for employee ID: <strong>{selectedEmployeeFilter}</strong></span>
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
            {filteredExpenses.map((exp) => (
              <tr key={exp.expenseClaimId} style={globalStyles.tableRowEven}>
                <td style={globalStyles.tableCell}>{formatDate(exp.date)}</td>
                <td style={globalStyles.tableCell}>{exp.employee?.name || exp.employeeId}</td>
                <td style={globalStyles.tableCell}>{exp.project?.projectName || exp.projectId}</td>
                <td style={globalStyles.tableCell}>{exp.category}</td>
                <td style={globalStyles.tableCell}>${exp.amount.toFixed(2)}</td>
                <td style={{ ...globalStyles.tableCell, fontWeight: "bold", color: exp.status === "Approved" ? designSystem.colors.success : exp.status === "Rejected" ? designSystem.colors.error : designSystem.colors.warning }}>
                  {exp.status}
                </td>
                <td style={globalStyles.tableCell}>{exp.description}</td>
                <td style={globalStyles.tableCell}>
                  {exp.status === "Pending" && (
                    <Button variant="secondary" size="small" onClick={() => { setSelectedExpense(exp); setShowReviewModal(true); }}>Review</Button>
                  )}
                </td>
              </tr>
            ))}
            {filteredExpenses.length === 0 && (
              <tr>
                <td colSpan="8" style={{ ...globalStyles.tableCell, textAlign: "center", color: designSystem.colors.textSecondary }}>No expense claims found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Submit Expense Claim">
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: designSystem.spacing.md }}>
          <div>
            <label style={labelStyle}>Project</label>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} style={inputStyle} required>
              {projects.map((p) => (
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
            <label style={labelStyle}>Amount ($)</label>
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
            <label style={labelStyle}>Receipt URL / Reference</label>
            <input type="text" value={receiptUrl} onChange={(e) => setReceiptUrl(e.target.value)} placeholder="https://..." style={inputStyle} />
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
          <p><strong>Amount:</strong> ${selectedExpense?.amount?.toFixed(2)}</p>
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
