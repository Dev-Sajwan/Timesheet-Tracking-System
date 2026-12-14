import React, { useState, useEffect } from "react";
import { getEmployees, getProjects, getAllocations } from "../Services/Api";
import { designSystem } from "../styles/designSystem";

const RoleHierarchyView = () => {
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);

  const currentEmployeeId = localStorage.getItem("employeeId");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [empRes, projRes, allocRes] = await Promise.all([
          getEmployees().catch(() => ({ data: [] })),
          getProjects().catch(() => ({ data: [] })),
          getAllocations().catch(() => ({ data: [] })),
        ]);

        const allEmps = empRes.data || [];
        setEmployees(allEmps);
        setProjects(projRes.data || []);
        setAllocations(allocRes.data || []);

        const foundUser = allEmps.find(e => String(e.employeeId || e.id) === String(currentEmployeeId));
        if (foundUser) {
          setCurrentUser(foundUser);
        } else {
          // Fallback user from localStorage
          setCurrentUser({
            employeeId: currentEmployeeId,
            name: localStorage.getItem("fullName") || "User",
            email: localStorage.getItem("email") || "",
            department: localStorage.getItem("department") || "General",
            reportingManagerId: null
          });
        }
      } catch (err) {
        console.error("Failed to load hierarchy data", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [currentEmployeeId]);

  if (loading) {
    return <div style={{ padding: "40px", textAlign: "center", color: "#666" }}>Loading Hierarchy & Team Structure...</div>;
  }

  // Find manager
  const manager = currentUser?.reportingManagerId 
    ? employees.find(e => String(e.employeeId || e.id) === String(currentUser.reportingManagerId))
    : null;

  // Find direct subordinates
  const subordinates = employees.filter(e => String(e.reportingManagerId) === String(currentEmployeeId || currentUser?.employeeId));

  // Find projects where current user is project head/lead or allocated
  const userAllocations = allocations.filter(a => String(a.employeeId) === String(currentEmployeeId || currentUser?.employeeId));
  const userProjectIds = userAllocations.map(a => Number(a.projectId));
  const assignedProjects = projects.filter(p => 
    userProjectIds.includes(Number(p.projectId)) ||
    String(p.projectHeadId) === String(currentEmployeeId) ||
    String(p.projectLeadId) === String(currentEmployeeId)
  );

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", paddingBottom: "40px" }}>
      <h2 style={{ marginBottom: "20px", color: designSystem.colors.primary, fontWeight: "600" }}>
        🌳 Role & Team Hierarchy Visualization
      </h2>
      <p style={{ color: "#666", marginBottom: "30px", fontSize: "15px" }}>
        Interactive overview of your reporting structure, leadership chain, direct reports, and project associations.
      </p>

      {/* Current User Card */}
      <div style={{ background: "white", padding: "25px", borderRadius: "12px", boxShadow: "0 4px 15px rgba(0,0,0,0.06)", borderLeft: `6px solid ${designSystem.colors.primary}`, marginBottom: "30px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "15px" }}>
          <div>
            <span style={{ background: "#e1f5fe", color: "#0288d1", padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: "bold" }}>
              Current User Profile
            </span>
            <h3 style={{ margin: "10px 0 5px 0", fontSize: "22px", color: "#2c3e50" }}>{currentUser?.name || localStorage.getItem("fullName")}</h3>
            <div style={{ color: "#555", fontSize: "14px" }}>
              <strong>Department:</strong> {currentUser?.department || "N/A"} | <strong>Email:</strong> {currentUser?.email || "N/A"}
            </div>
          </div>
          <div style={{ background: "#f8f9fa", padding: "12px 20px", borderRadius: "8px", border: "1px solid #e9ecef" }}>
            <div style={{ fontSize: "12px", color: "#6c757d", fontWeight: "600", textTransform: "uppercase" }}>Direct Reports</div>
            <div style={{ fontSize: "24px", fontWeight: "bold", color: designSystem.colors.primary, textAlign: "center" }}>{subordinates.length}</div>
          </div>
        </div>
      </div>

      {/* Reporting Manager Section */}
      <div style={{ marginBottom: "30px" }}>
        <h4 style={{ color: "#2c3e50", marginBottom: "15px", fontSize: "18px" }}>⬆️ Reporting Manager (Chain of Command)</h4>
        {manager ? (
          <div style={{ background: "white", padding: "20px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.04)", display: "flex", alignItems: "center", gap: "20px", borderLeft: "4px solid #f39c12" }}>
            <div style={{ fontSize: "28px" }}>👤</div>
            <div>
              <div style={{ fontSize: "18px", fontWeight: "bold", color: "#2c3e50" }}>{manager.name}</div>
              <div style={{ fontSize: "14px", color: "#666" }}>{manager.department || "Department Head"} • {manager.email}</div>
            </div>
          </div>
        ) : (
          <div style={{ background: "#fff", padding: "20px", borderRadius: "10px", color: "#888", border: "1px dashed #ddd" }}>
            No reporting manager assigned (Top-Level Role or Admin).
          </div>
        )}
      </div>

      {/* Subordinates / Team Members Section */}
      <div style={{ marginBottom: "30px" }}>
        <h4 style={{ color: "#2c3e50", marginBottom: "15px", fontSize: "18px" }}>⬇️ Team Members & Subordinates ({subordinates.length})</h4>
        {subordinates.length === 0 ? (
          <div style={{ background: "#fff", padding: "20px", borderRadius: "10px", color: "#888", border: "1px dashed #ddd" }}>
            No direct reports assigned to this profile.
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "15px" }}>
            {subordinates.map(sub => (
              <div key={sub.employeeId || sub.id} style={{ background: "white", padding: "18px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.04)", borderTop: "4px solid #27ae60" }}>
                <div style={{ fontSize: "16px", fontWeight: "bold", color: "#2c3e50", marginBottom: "5px" }}>{sub.name}</div>
                <div style={{ fontSize: "13px", color: "#666", marginBottom: "8px" }}>{sub.department || "General"}</div>
                <div style={{ fontSize: "12px", color: "#888" }}>✉️ {sub.email}</div>
                <div style={{ marginTop: "12px" }}>
                  <button 
                    onClick={() => {
                      localStorage.setItem("returnTo360Id", sub.employeeId || sub.id);
                      window.dispatchEvent(new CustomEvent("navigate-dashboard-tab", { detail: { tab: "employees", view360Id: sub.employeeId || sub.id } }));
                    }}
                    style={{ background: designSystem.colors.primary, color: "white", border: "none", padding: "6px 12px", borderRadius: "4px", cursor: "pointer", fontSize: "12px", width: "100%" }}
                  >
                    View Employee 360°
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Associated Projects & Leads Section */}
      <div>
        <h4 style={{ color: "#2c3e50", marginBottom: "15px", fontSize: "18px" }}>📂 Associated Projects & Leads ({assignedProjects.length})</h4>
        {assignedProjects.length === 0 ? (
          <div style={{ background: "#fff", padding: "20px", borderRadius: "10px", color: "#888", border: "1px dashed #ddd" }}>
            No active project allocations or leadership roles found.
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "15px" }}>
            {assignedProjects.map(proj => {
              const head = employees.find(e => String(e.employeeId || e.id) === String(proj.projectHeadId));
              const lead = employees.find(e => String(e.employeeId || e.id) === String(proj.projectLeadId));
              const alloc = userAllocations.find(a => Number(a.projectId) === Number(proj.projectId));
              
              return (
                <div key={proj.projectId} style={{ background: "white", padding: "20px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.04)", borderLeft: "4px solid #3498db" }}>
                  <div style={{ fontSize: "18px", fontWeight: "bold", color: "#2c3e50", marginBottom: "8px" }}>{proj.projectName}</div>
                  <div style={{ fontSize: "13px", color: "#555", marginBottom: "6px" }}>
                    <strong>Allocation:</strong> {alloc ? `${alloc.allocationPercent || alloc.allocationPercentage || 100}%` : 'Assigned Lead/Head'}
                  </div>
                  <div style={{ fontSize: "13px", color: "#555", marginBottom: "6px" }}>
                    <strong>Project Head:</strong> {head ? head.name : 'N/A'}
                  </div>
                  <div style={{ fontSize: "13px", color: "#555" }}>
                    <strong>Project Lead:</strong> {lead ? lead.name : 'N/A'}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
};

export default RoleHierarchyView;
