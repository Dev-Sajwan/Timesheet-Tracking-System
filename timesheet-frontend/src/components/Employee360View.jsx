import React, { useState, useEffect } from "react";
import { getEmployeeById, getAllocationsByEmployee, getLeaveRecords, getTimesheetsByEmployee, getExpensesByEmployee, getProjects, getProfiles, getClients } from "../Services/Api";
import { designSystem, globalStyles } from "../styles/designSystem";
import Button from "./Button";

const formatDate = (val) => {
  if (!val) return "";
  const d = new Date(val);
  return isNaN(d) ? val : d.toLocaleDateString("en-CA");
};

const Employee360View = ({ employeeId, onBack, onNavigateTab }) => {
  const [activeSubTab, setActiveSubTab] = useState("details");
  const [employee, setEmployee] = useState(null);
  const [allocations, setAllocations] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [clients, setClients] = useState([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetch360Data = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const empRes = await getEmployeeById(employeeId);
        const employeeData = empRes.data;

        const profRes = await getProfiles();
        const profileList = profRes.data || [];

        const assignedProfile = profileList.find(
          p => String(p.profileId) === String(employeeData.profileId)
        );

        setEmployee({
          ...employeeData,
          profileName: assignedProfile?.name || "Not Assigned"
        });

        setProfiles(profileList);

        const allocRes = await getAllocationsByEmployee(employeeId);
        setAllocations(allocRes.data || []);

        const leaveRes = await getLeaveRecords();
        setLeaves(
          (leaveRes.data || []).filter(
            l => String(l.employeeId) === String(employeeId)
          )
        );

        const tsRes = await getTimesheetsByEmployee(employeeId);
        setTimesheets(tsRes.data || []);

        const expRes = await getExpensesByEmployee(employeeId);
        setExpenses(expRes.data || []);

        const projRes = await getProjects();
        setProjects(projRes.data || []);

        const clientRes = await getClients();
        setClients(clientRes.data || []);

      } catch (e) {
        console.error("Error fetching Employee 360 data:", e);
        setErrorMsg(e.response?.data?.message || e.message || "Failed to load employee details.");
      } finally {
        setLoading(false);
      }
    };

    if (employeeId) fetch360Data();
  }, [employeeId]);

  if (loading) return <div style={{ padding: designSystem.spacing.lg, textAlign: "center" }}>Loading Employee 360° View...</div>;

  if (errorMsg) {
    return (
      <div style={{ background: designSystem.colors.surface, borderRadius: designSystem.radius.md, padding: designSystem.spacing.lg, ...globalStyles.card, textAlign: "center" }}>
        <h3 style={{ color: designSystem.colors.error, marginBottom: designSystem.spacing.md }}>Access or Loading Error</h3>
        <p style={{ color: designSystem.colors.textSecondary, marginBottom: designSystem.spacing.lg }}>{errorMsg}</p>
        <Button variant="primary" onClick={onBack}>← Back to Employee List</Button>
      </div>
    );
  }

  if (!employee) return null;

  const getProjectName = (projectId) => {
    const p = projects.find(proj => Number(proj.projectId) === Number(projectId));
    return p ? p.projectName : `Project #${projectId}`;
  };


 const getClientName = (projectId) => {
  const project = projects.find(
    p => String(p.projectId) === String(projectId)
  );

  if (!project) return "Unknown Project";

  const client = clients.find(
    c => String(c.clientId) === String(project.clientId)
  );

  return client?.clientName || "Unknown Client";
};

  
  const getProjectHeadName = (projectId) => {
    const p = projects.find(proj => Number(proj.projectId) === Number(projectId));
    // return p ? p.projectHeadName : `Profile #${p.projectHeadName}`;
    return p?.projectHeadName || "Not Project Head Assigned";
  };


  const handleViewAllFiltered = (tabKey) => {
    if (tabKey === "allocations") {
      localStorage.setItem("allocationEmployeeFilter", employeeId);
      localStorage.setItem("returnTo360Id", employeeId);
      onNavigateTab("allocations");
    } else if (tabKey === "leave") {
      localStorage.setItem("leaveEmployeeFilter", employeeId);
      localStorage.setItem("returnTo360Id", employeeId);
      onNavigateTab("leaves");
    } else if (tabKey === "timesheets") {
      localStorage.setItem("timesheetEmployeeFilter", employeeId);
      localStorage.setItem("returnTo360Id", employeeId);
      onNavigateTab("approval");
    } else if (tabKey === "expenses") {
      localStorage.setItem("expenseEmployeeFilter", employeeId);
      localStorage.setItem("returnTo360Id", employeeId);
      onNavigateTab("expenses");
    }
  };

  return (
    <div style={{ background: designSystem.colors.surface, borderRadius: designSystem.radius.md, padding: designSystem.spacing.lg, ...globalStyles.card }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: designSystem.spacing.lg }}>
        <div>
          <h2 style={{ ...designSystem.typography.h1, margin: 0 }}>{employee.name} - ({employee.empCode})</h2>
          <p style={{ color: designSystem.colors.textSecondary, margin: "4px 0 0 0" }}>{employee.department} • {employee.status}</p>
        </div>
        <Button variant="secondary" onClick={onBack}>← Back to List</Button>
      </div>

      <div style={{ display: "flex", gap: designSystem.spacing.md, borderBottom: `1px solid ${designSystem.colors.border}`, marginBottom: designSystem.spacing.lg, paddingBottom: designSystem.spacing.sm }}>
        {["details", "projects", "leave", "timesheets", "expenses", "hierarchy"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveSubTab(tab)}
            style={{
              background: "none",
              border: "none",
              fontWeight: activeSubTab === tab ? "bold" : "normal",
              color: activeSubTab === tab ? designSystem.colors.primary : designSystem.colors.textSecondary,
              cursor: "pointer",
              padding: `${designSystem.spacing.xs} ${designSystem.spacing.sm}`,
              borderBottom: activeSubTab === tab ? `2px solid ${designSystem.colors.primary}` : "none"
            }}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      <div>
        {activeSubTab === "details" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: designSystem.spacing.md }}>
            <p><strong>Employee Name:</strong> {employee.name}</p>
            <p><strong>Email:</strong> {employee.email}</p>
            <p><strong>Department:</strong> {employee.department}</p>
            <p><strong>Roles:</strong> {employee.roles?.join(", ") || "Not Assigned"}</p>
            <p><strong>Status:</strong> {employee.status}</p>
            <p><strong>Profile:</strong> {employee?.profileName || "Not Assigned"}</p>
            {/* <p><strong>Reporting Manager:</strong> {employee?.reportingManagerName || "Not Assigned"}</p> */}
          </div>
        )}

        {activeSubTab === "projects" && (
          <div>
            <div style={globalStyles.tableWrapper}>
              <table style={globalStyles.table}>
                <thead>
                  <tr style={globalStyles.tableHeader}>
                    <th style={globalStyles.tableheadercell}>Project Name</th>
                    <th style={globalStyles.tableheadercell}>Allocation %</th>
                    <th style={globalStyles.tableheadercell}>Start Date</th>
                    <th style={globalStyles.tableheadercell}>End Date</th>
                    <th style={globalStyles.tableheadercell}>Project Head</th>
                    <th style={globalStyles.tableheadercell}>Client</th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.slice(0, 10).map(a => (
                    <tr key={a.allocationId || a.id} style={globalStyles.tableRowEven}>
                      <td style={globalStyles.tableCell}>{getProjectName(a.projectId)}</td>
                      <td style={globalStyles.tableCell}>{a.allocationPercent || a.allocationPercentage}%</td>
                      <td style={globalStyles.tableCell}>{formatDate(a.startDate)}</td>
                      <td style={globalStyles.tableCell}>{formatDate(a.endDate || "Not Specified")}</td>
                      <td style={globalStyles.tableCell}>{getProjectHeadName(a.projectId)}</td>
                      <td style={globalStyles.tableCell}>{getClientName(a.projectId)}</td>
                    </tr>
                  ))}
                  {allocations.length === 0 && <tr><td colSpan="3" style={globalStyles.tableCell}>No project allocations.</td></tr>}
                </tbody>
              </table>
            </div>
            {onNavigateTab && (
              <div style={{ marginTop: designSystem.spacing.md, textAlign: "center" }}>
                <Button variant="primary" size="small" onClick={() => handleViewAllFiltered("allocations")}>View All</Button>
              </div>
            )}
          </div>
        )}

        {activeSubTab === "leave" && (
          <div>
            <div style={globalStyles.tableWrapper}>
              <table style={globalStyles.table}>
                <thead>
                  <tr style={globalStyles.tableHeader}>
                    <th style={globalStyles.tableheadercell}>Type</th>
                    <th style={globalStyles.tableheadercell}>Start Date</th>
                    <th style={globalStyles.tableheadercell}>End Date</th>
                    <th style={globalStyles.tableheadercell}>Status</th>
                    <th style={globalStyles.tableheadercell}>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {leaves.slice(0, 10).map(l => (
                    <tr key={l.leaveRecordId || l.id} style={globalStyles.tableRowEven}>
                      <td style={globalStyles.tableCell}>{l.leaveTypeName || l.leaveTypeId}</td>
                      <td style={globalStyles.tableCell}>{formatDate(l.startDate)}</td>
                      <td style={globalStyles.tableCell}>{formatDate(l.endDate)}</td>
                      <td style={globalStyles.tableCell}>{l.status}</td>
                      <td style={globalStyles.tableCell}>{l.reason}</td>
                    </tr>
                  ))}
                  {leaves.length === 0 && <tr><td colSpan="5" style={globalStyles.tableCell}>No leave records.</td></tr>}
                </tbody>
              </table>
            </div>
            {onNavigateTab && (
              <div style={{ marginTop: designSystem.spacing.md, textAlign: "center" }}>
                <Button variant="primary" size="small" onClick={() => handleViewAllFiltered("leave")}>View All</Button>
              </div>
            )}
          </div>
        )}

        {activeSubTab === "timesheets" && (
          <div>
            <div style={globalStyles.tableWrapper}>
              <table style={globalStyles.table}>
                <thead>
                  <tr style={globalStyles.tableHeader}>
                    <th style={globalStyles.tableheadercell}>Date</th>
                    <th style={globalStyles.tableheadercell}>Project</th>
                    <th style={globalStyles.tableheadercell}>Hours</th>
                    <th style={globalStyles.tableheadercell}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {timesheets.slice(0, 10).map(t => (
                    <tr key={t.timesheetId || t.id} style={globalStyles.tableRowEven}>
                      <td style={globalStyles.tableCell}>{formatDate(t.date)}</td>
                      <td style={globalStyles.tableCell}>{getProjectName(t.projectId)}</td>
                      <td style={globalStyles.tableCell}>{t.hoursWorked}</td>
                      <td style={globalStyles.tableCell}>{t.approvalStatus}</td>
                    </tr>
                  ))}
                  {timesheets.length === 0 && <tr><td colSpan="4" style={globalStyles.tableCell}>No timesheets submitted.</td></tr>}
                </tbody>
              </table>
            </div>
            {onNavigateTab && (
              <div style={{ marginTop: designSystem.spacing.md, textAlign: "center" }}>
                <Button variant="primary" size="small" onClick={() => handleViewAllFiltered("timesheets")}>View All</Button>
              </div>
            )}
          </div>
        )}

        {activeSubTab === "expenses" && (
          <div>
            <div style={globalStyles.tableWrapper}>
              <table style={globalStyles.table}>
                <thead>
                  <tr style={globalStyles.tableHeader}>
                    <th style={globalStyles.tableheadercell}>Date</th>
                    <th style={globalStyles.tableheadercell}>Category</th>
                    <th style={globalStyles.tableheadercell}>Amount</th>
                    <th style={globalStyles.tableheadercell}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.slice(0, 10).map(e => (
                    <tr key={e.expenseClaimId} style={globalStyles.tableRowEven}>
                      <td style={globalStyles.tableCell}>{formatDate(e.date)}</td>
                      <td style={globalStyles.tableCell}>{e.category}</td>
                      <td style={globalStyles.tableCell}>${e.amount?.toFixed(2)}</td>
                      <td style={globalStyles.tableCell}>{e.status}</td>
                    </tr>
                  ))}
                  {expenses.length === 0 && <tr><td colSpan="4" style={globalStyles.tableCell}>No expense claims.</td></tr>}
                </tbody>
              </table>
            </div>
            {onNavigateTab && (
              <div style={{ marginTop: designSystem.spacing.md, textAlign: "center" }}>
                <Button variant="primary" size="small" onClick={() => handleViewAllFiltered("expenses")}>View All</Button>
              </div>
            )}
          </div>
        )}

        {activeSubTab === "hierarchy" && (
          <div style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: designSystem.spacing.md,
              alignItems: "start"
          }}>
              {/* Reporting Manager */}
              <div>
                  <p>
                      <strong>Reporting Manager:</strong>{" "}
                      {employee.reportingManagerName || "None Assigned"}
                  </p>
              </div>

              {/* Assigned Projects & Managers */}
              <div>
                  <p style={{ marginBottom: "8px" }}>
                      <strong>Assigned Projects & Managers:</strong>
                  </p>

                  {allocations.length > 0 ? (
                      <div style={{ paddingLeft: "5px" }}>
                          {allocations.map((a, index) => (
                              <div key={index} style={{ marginBottom: "6px" }}>
                                  {getProjectName(a.projectId)} - {getProjectHeadName(a.projectId)}
                              </div>
                          ))}
                      </div>
                  ) : (
                      <div>No active projects</div>
                  )}
              </div>
          </div>
      )}
      </div>
    </div>
  );
};

export default Employee360View;
