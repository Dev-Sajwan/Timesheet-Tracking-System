import React, { useState, useEffect } from "react";
import { getEmployees, getProjects, getAllocations, getExpenses } from "../Services/Api";
import { designSystem } from "../styles/designSystem";

const AnalyticsDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalEmployees: 0,
    activeProjects: 0,
    totalAllocations: 0,
    totalExpenses: 0,
  });
  const [allocationsByProject, setAllocationsByProject] = useState([]);
  const [expensesByCategory, setExpensesByCategory] = useState([]);
  
  // Hierarchy state
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);

  // Pagination states for dashboard project/team lists
  const [projectPage, setProjectPage] = useState(1);
  const projectsPerPage = 3;

  const currentEmployeeId = localStorage.getItem("employeeId");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [empRes, projRes, allocRes, expRes] = await Promise.all([
          getEmployees().catch(() => ({ data: [] })),
          getProjects().catch(() => ({ data: [] })),
          getAllocations().catch(() => ({ data: [] })),
          getExpenses().catch(() => ({ data: [] })),
        ]);

        const allEmps = empRes.data || [];
        setEmployees(allEmps);
        const allProjs = projRes.data || [];
        setProjects(allProjs);
        const allAllocs = allocRes.data || [];
        setAllocations(allAllocs);
        const expenses = expRes.data || [];

        // Current User lookup matching employeeId, id, or email
        const userEmail = localStorage.getItem("email") || "";
        const foundUser = allEmps.find(e => 
          String(e.employeeId) === String(currentEmployeeId) || 
          String(e.id) === String(currentEmployeeId) ||
          String(e.employeeCode) === String(currentEmployeeId) ||
          (userEmail && e.email && e.email.toLowerCase() === userEmail.toLowerCase())
        );

        if (foundUser) {
          setCurrentUser(foundUser);
        } else {
          setCurrentUser({
            employeeId: currentEmployeeId,
            id: currentEmployeeId,
            name: localStorage.getItem("fullName") || "User",
            email: userEmail,
            department: localStorage.getItem("department") || "General",
            reportingManagerId: null,
            reportingManagerName: null
          });
        }

        // Compute stats
        const totalEmployees = allEmps.length;
        const activeProjects = allProjs.filter(p => p.status?.toLowerCase() === 'active' || p.isActive !== false).length || allProjs.length;
        const totalAllocations = allAllocs.length;
        const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || Number(e.totalAmount) || 0), 0);

        setStats({
          totalEmployees,
          activeProjects,
          totalAllocations,
          totalExpenses,
        });

        // Project allocation distribution
        const projCounts = {};
        allAllocs.forEach(a => {
          const pName = a.projectName || a.project?.projectName || `Project #${a.projectId || 'Unknown'}`;
          projCounts[pName] = (projCounts[pName] || 0) + 1;
        });
        const projChartData = Object.keys(projCounts).map(name => ({
          name,
          count: projCounts[name],
        })).sort((a, b) => b.count - a.count).slice(0, 6);
        setAllocationsByProject(projChartData);

        // Expense category distribution
        const expCats = {};
        expenses.forEach(e => {
          const cat = e.category || e.expenseType || 'General';
          const amt = Number(e.amount) || Number(e.totalAmount) || 0;
          expCats[cat] = (expCats[cat] || 0) + amt;
        });
        const expChartData = Object.keys(expCats).map(cat => ({
          category: cat,
          amount: expCats[cat],
        })).sort((a, b) => b.amount - a.amount);
        setExpensesByCategory(expChartData);

      } catch (err) {
        console.error("Failed to load dashboard data", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [currentEmployeeId]);

  if (loading) {
    return <div style={{ padding: "40px", textAlign: "center", color: "#666" }}>Loading Executive Dashboard...</div>;
  }

  const maxAllocCount = Math.max(...allocationsByProject.map(p => p.count), 1);
  const maxExpAmount = Math.max(...expensesByCategory.map(e => e.amount), 1);

  // Robust Hierarchy Flow Data Matching (matching Employee360View strategy)
  const resolvedUserId = String(currentUser?.employeeId || currentUser?.id || currentEmployeeId);

  // Find manager using reportingManagerId or reportingManagerName from employee object
  let manager = null;
  if (currentUser?.reportingManagerId) {
    manager = employees.find(e => 
      String(e.employeeId) === String(currentUser.reportingManagerId) || 
      String(e.id) === String(currentUser.reportingManagerId)
    );
  } else if (currentUser?.reportingManagerName) {
    manager = employees.find(e => e.name?.toLowerCase() === currentUser.reportingManagerName.toLowerCase());
  }

  const userAllocations = allocations.filter(a => String(a.employeeId) === resolvedUserId || String(a.employeeId) === String(currentEmployeeId));
  const userProjectIds = userAllocations.map(a => Number(a.projectId));
  
  // Projects where user is Head, Lead, or allocated
  const assignedProjects = projects.filter(p => 
    userProjectIds.includes(Number(p.projectId)) ||
    String(p.projectHeadId) === resolvedUserId ||
    String(p.projectLeadId) === resolvedUserId ||
    String(p.projectHeadId) === String(currentEmployeeId) ||
    String(p.projectLeadId) === String(currentEmployeeId)
  );

  // Map each assigned project to its allocated team members and project head name
  const projectsWithMembers = assignedProjects.map(proj => {
    const projAllocs = allocations.filter(a => Number(a.projectId) === Number(proj.projectId));
    const memberIds = projAllocs.map(a => String(a.employeeId));
    const members = employees.filter(e => 
      memberIds.includes(String(e.employeeId)) || memberIds.includes(String(e.id))
    );
    
    // Resolve Project Head Name
    const headObj = employees.find(e => String(e.employeeId) === String(proj.projectHeadId) || String(e.id) === String(proj.projectHeadId));
    const headName = proj.projectHeadName || headObj?.name || "Not Assigned";

    return {
      ...proj,
      headName,
      members
    };
  });

  const totalProjectPages = Math.ceil(projectsWithMembers.length / projectsPerPage);
  const paginatedProjects = projectsWithMembers.slice(
    (projectPage - 1) * projectsPerPage,
    projectPage * projectsPerPage
  );

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      <h2 style={{ marginBottom: "25px", color: designSystem.colors.primary, fontWeight: "600" }}>
        📊 Executive Analytics & Overview
      </h2>

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "20px", marginBottom: "35px" }}>
        <div style={{ background: "white", padding: "24px", borderRadius: "10px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)", borderLeft: `5px solid ${designSystem.colors.primary}` }}>
          <div style={{ fontSize: "14px", color: "#666", fontWeight: "500", marginBottom: "8px" }}>Total Employees</div>
          <div style={{ fontSize: "32px", fontWeight: "bold", color: "#2c3e50" }}>{stats.totalEmployees}</div>
        </div>
        <div style={{ background: "white", padding: "24px", borderRadius: "10px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)", borderLeft: "5px solid #27ae60" }}>
          <div style={{ fontSize: "14px", color: "#666", fontWeight: "500", marginBottom: "8px" }}>Active Projects</div>
          <div style={{ fontSize: "32px", fontWeight: "bold", color: "#2c3e50" }}>{stats.activeProjects}</div>
        </div>
        <div style={{ background: "white", padding: "24px", borderRadius: "10px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)", borderLeft: "5px solid #e67e22" }}>
          <div style={{ fontSize: "14px", color: "#666", fontWeight: "500", marginBottom: "8px" }}>Total Allocations</div>
          <div style={{ fontSize: "32px", fontWeight: "bold", color: "#2c3e50" }}>{stats.totalAllocations}</div>
        </div>
        <div style={{ background: "white", padding: "24px", borderRadius: "10px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)", borderLeft: "5px solid #9b59b6" }}>
          <div style={{ fontSize: "14px", color: "#666", fontWeight: "500", marginBottom: "8px" }}>Total Expenses</div>
          <div style={{ fontSize: "32px", fontWeight: "bold", color: "#2c3e50" }}>${stats.totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
      </div>

      {/* Role & Project Hierarchy Flow Line */}
      <div style={{ background: "white", padding: "30px", borderRadius: "12px", boxShadow: "0 4px 15px rgba(0,0,0,0.05)", marginBottom: "35px" }}>
        <h3 style={{ marginBottom: "20px", fontSize: "18px", color: "#2c3e50", borderBottom: "1px solid #eee", paddingBottom: "10px" }}>
          🌳 Role Hierarchy & Project Team Flow
        </h3>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", position: "relative", padding: "10px 0" }}>
          
          {/* Manager Node (Up) */}
          <div style={{ width: "100%", maxWidth: "400px", textAlign: "center", marginBottom: "15px" }}>
            <div style={{ fontSize: "12px", color: "#666", fontWeight: "600", marginBottom: "5px" }}>REPORTING MANAGER</div>
            {manager ? (
              <div style={{ background: "#f8f9fa", border: "2px solid #f39c12", padding: "12px 20px", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
                <div style={{ fontWeight: "bold", color: "#2c3e50" }}>{manager.name}</div>
                <div style={{ fontSize: "12px", color: "#666" }}>{manager.department || "Management"} • {manager.email}</div>
              </div>
            ) : currentUser?.reportingManagerName ? (
              <div style={{ background: "#f8f9fa", border: "2px solid #f39c12", padding: "12px 20px", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
                <div style={{ fontWeight: "bold", color: "#2c3e50" }}>{currentUser.reportingManagerName}</div>
                <div style={{ fontSize: "12px", color: "#666" }}>Reporting Manager</div>
              </div>
            ) : (
              <div style={{ background: "#f8f9fa", border: "1px dashed #ccc", padding: "10px", borderRadius: "8px", fontSize: "13px", color: "#888" }}>
                No Manager Assigned (Top Level / Admin)
              </div>
            )}
          </div>

          {/* Flow Connector Line Down */}
          <div style={{ width: "2px", height: "30px", background: "#3498db" }}></div>

          {/* Current User Node (Center) */}
          <div style={{ width: "100%", maxWidth: "450px", textAlign: "center", margin: "5px 0" }}>
            <div style={{ background: designSystem.colors.primary, color: "white", padding: "16px 24px", borderRadius: "10px", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", position: "relative" }}>
              <div style={{ fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px", opacity: 0.8, marginBottom: "4px" }}>Current User / Lead</div>
              <div style={{ fontSize: "18px", fontWeight: "bold" }}>{currentUser?.name || localStorage.getItem("fullName")}</div>
              <div style={{ fontSize: "13px", opacity: 0.9, marginTop: "2px" }}>{currentUser?.department || "General"} • {projectsWithMembers.length} Projects Assigned</div>
            </div>
          </div>

          {/* Flow Connector Line Down */}
          <div style={{ width: "2px", height: "30px", background: "#3498db" }}></div>

          {/* Projects & Team Members Breakdown (Down) with Pagination & Scroll */}
          <div style={{ width: "100%", maxWidth: "1000px", textAlign: "center" }}>
            <div style={{ fontSize: "12px", color: "#666", fontWeight: "600", marginBottom: "15px" }}>ASSIGNED PROJECTS & TEAM MEMBERS</div>
            {projectsWithMembers.length === 0 ? (
              <div style={{ background: "#f8f9fa", border: "1px dashed #ccc", padding: "15px", borderRadius: "8px", fontSize: "13px", color: "#888" }}>
                No projects currently assigned or managed under this role
              </div>
            ) : (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px", textAlign: "left" }}>
                  {paginatedProjects.map(proj => (
                    <div key={proj.projectId} style={{ background: "#f8f9fa", border: "2px solid #3498db", padding: "18px", borderRadius: "10px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)", display: "flex", flexDirection: "column" }}>
                      <div style={{ fontWeight: "bold", color: "#2c3e50", fontSize: "16px", marginBottom: "4px" }}>
                        📂 {proj.projectName}
                      </div>
                      <div style={{ fontSize: "12px", color: "#e67e22", fontWeight: "600", marginBottom: "8px", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                        👤 Project Head: {proj.headName}
                      </div>
                      
                      <div style={{ fontSize: "12px", color: "#666", marginBottom: "6px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong>Team Members ({proj.members.length}):</strong>
                      </div>

                      {/* Scrollable Container for Team Members if list is long */}
                      <div style={{ maxHeight: "150px", overflowY: "auto", paddingRight: "4px", display: "flex", flexDirection: "column", gap: "6px" }}>
                        {proj.members.length === 0 ? (
                          <div style={{ fontSize: "12px", color: "#888", fontStyle: "italic" }}>No other members allocated</div>
                        ) : (
                          proj.members.map(m => (
                            <div key={m.employeeId || m.id} style={{ background: "white", padding: "8px 12px", borderRadius: "6px", fontSize: "13px", border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <span style={{ fontWeight: "500", color: "#2c3e50" }}>{m.name}</span>
                              <span style={{ fontSize: "11px", color: "#718096" }}>{m.department || "Staff"}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination Controls for Projects */}
                {totalProjectPages > 1 && (
                  <div style={{ marginTop: "20px", display: "flex", justifyContent: "center", gap: "10px", alignItems: "center" }}>
                    <button 
                      onClick={() => setProjectPage(p => Math.max(p - 1, 1))} 
                      disabled={projectPage === 1}
                      style={{ padding: "6px 14px", background: projectPage === 1 ? "#ccc" : designSystem.colors.primary, color: "white", border: "none", borderRadius: "4px", cursor: projectPage === 1 ? "not-allowed" : "pointer" }}
                    >
                      Prev
                    </button>
                    <span style={{ fontSize: "14px", fontWeight: "500", color: "#4a5568" }}>Page {projectPage} of {totalProjectPages}</span>
                    <button 
                      onClick={() => setProjectPage(p => Math.min(p + 1, totalProjectPages))} 
                      disabled={projectPage === totalProjectPages}
                      style={{ padding: "6px 14px", background: projectPage === totalProjectPages ? "#ccc" : designSystem.colors.primary, color: "white", border: "none", borderRadius: "4px", cursor: projectPage === totalProjectPages ? "not-allowed" : "pointer" }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

        </div>
      </div>

      {/* Visual Charts Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(500px, 1fr))", gap: "25px" }}>
        
        {/* Project Allocations Distribution Chart */}
        <div style={{ background: "white", padding: "25px", borderRadius: "10px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}>
          <h3 style={{ marginBottom: "20px", fontSize: "18px", color: "#2c3e50", borderBottom: "1px solid #eee", paddingBottom: "10px" }}>
            👥 Top Project Allocations (Headcount)
          </h3>
          {allocationsByProject.length === 0 ? (
            <div style={{ padding: "30px", textAlign: "center", color: "#888" }}>No allocation data available</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              {allocationsByProject.map((item, idx) => {
                const percentage = Math.round((item.count / maxAllocCount) * 100);
                return (
                  <div key={idx}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "14px", fontWeight: "500" }}>
                      <span>{item.name}</span>
                      <span style={{ color: "#666" }}>{item.count} {item.count === 1 ? 'employee' : 'employees'}</span>
                    </div>
                    <div style={{ width: "100%", background: "#f0f2f5", height: "12px", borderRadius: "6px", overflow: "hidden" }}>
                      <div style={{ width: `${Math.max(percentage, 5)}%`, background: designSystem.colors.primary, height: "100%", borderRadius: "6px", transition: "width 0.4s ease" }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Expense Breakdown Chart */}
        <div style={{ background: "white", padding: "25px", borderRadius: "10px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}>
          <h3 style={{ marginBottom: "20px", fontSize: "18px", color: "#2c3e50", borderBottom: "1px solid #eee", paddingBottom: "10px" }}>
            💳 Expenses by Category ($)
          </h3>
          {expensesByCategory.length === 0 ? (
            <div style={{ padding: "30px", textAlign: "center", color: "#888" }}>No expense records available</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              {expensesByCategory.map((item, idx) => {
                const percentage = Math.round((item.amount / maxExpAmount) * 100);
                return (
                  <div key={idx}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "14px", fontWeight: "500" }}>
                      <span>{item.category}</span>
                      <span style={{ color: "#666" }}>${item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div style={{ width: "100%", background: "#f0f2f5", height: "12px", borderRadius: "6px", overflow: "hidden" }}>
                      <div style={{ width: `${Math.max(percentage, 5)}%`, background: "#e67e22", height: "100%", borderRadius: "6px", transition: "width 0.4s ease" }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default AnalyticsDashboard;
