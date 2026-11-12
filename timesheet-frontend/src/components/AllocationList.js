import React, { useEffect, useState, useMemo } from "react";
  import {
    getAllocations,
    addAllocation,
    deleteAllocation,
    getEmployees,
    getProjects,
    getClients,
    getBusinessUnits,
    addBusinessUnit
  } from "../Services/Api";
  import { designSystem, globalStyles } from "../styles/designSystem";
  import Button from "./Button";
  import ErrorModal from "./ErrorModal";

const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d)) return value;
  return d.toLocaleDateString("en-CA");
};

export default function AllocationList() {
  const [allocations, setAllocations] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [businessUnits, setBusinessUnits] = useState([]);

  // Allocation form
  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [selectedBusinessUnit, setSelectedBusinessUnit] = useState("");
  const [selectedProject, setSelectedProject] = useState("");
  const [allocationPercent, setAllocationPercent] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Modal
  const [showAllocationModal, setShowAllocationModal] = useState(false);
  const [newBUName, setNewBUName] = useState("");
  const [showAddBU, setShowAddBU] = useState(false);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEmployeeFilter, setSelectedEmployeeFilter] = useState("");
  const [returnTo360Id, setReturnTo360Id] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(true);

  // Check if initial employee filter was passed via localStorage / sessionStorage
  useEffect(() => {
    const filterEmp = localStorage.getItem("allocationEmployeeFilter");
    const returnEmp = localStorage.getItem("returnTo360Id");
    if (filterEmp) {
      setSelectedEmployeeFilter(filterEmp);
      localStorage.removeItem("allocationEmployeeFilter");
    }
    if (returnEmp) {
      setReturnTo360Id(returnEmp);
      localStorage.removeItem("returnTo360Id");
    }
  }, []);

  // Filtered projects based on selected Business Unit
  const filteredProjects = useMemo(() => {
    if (!selectedBusinessUnit) return projects;
    return projects.filter(p => p.businessUnitId === Number(selectedBusinessUnit));
  }, [projects, selectedBusinessUnit]);

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await Promise.all([
        loadAllocations(),
        loadEmployees(),
        loadProjects(),
        loadClients(),
        loadBusinessUnits()
      ]);
      setLoading(false);
    };
    loadAll();
  }, []);

  const loadClients = async () => {
    try {
      const res = await getClients();
      setClients(res.data);
    } catch (error) {
      console.error("Error loading clients:", error);
    }
  };

  const loadBusinessUnits = async () => {
    try {
      const res = await getBusinessUnits();
      setBusinessUnits(res.data);
    } catch (error) {
      console.error("Error loading business units:", error);
    }
  };

  const loadAllocations = async () => {
    try {
      const res = await getAllocations();
      setAllocations(res.data);
    } catch (error) {
      console.error("Error loading allocations:", error);
    }
  };

  const loadEmployees = async () => {
    try {
      const res = await getEmployees();
      setEmployees(res.data);
    } catch (error) {
      console.error("Error loading employees:", error);
    }
  };

  const loadProjects = async () => {
    try {
      const res = await getProjects();
      setProjects(res.data);
    } catch (error) {
      console.error("Error loading projects:", error);
    }
  };

  const handleAdd = async () => {
    if (
      !selectedBusinessUnit ||
      !selectedProject ||
      selectedEmployees.length === 0 ||
      !allocationPercent ||
      !startDate
    ) {
      return;
    }

    try {
      setFormError("");
      for (const empId of selectedEmployees) {
        const allocationData = {
          employeeId: empId,
          businessUnitId: Number(selectedBusinessUnit),
          projectId: Number(selectedProject),
          allocationPercent: Number(allocationPercent),
          startDate: new Date(startDate).toISOString(),
          endDate: endDate
            ? new Date(endDate).toISOString()
            : null
        };

        await addAllocation(allocationData);
      }

      resetAllocationForm();
      setShowAllocationModal(false);
      await loadAllocations();
    } catch (error) {
      console.error("Error adding allocation:", error);
      const msg = error.customMessage || error.response?.data?.message || "Failed to add allocation.";
      setFormError(msg);
      window.alert(msg);
    }
  };

  const resetAllocationForm = () => {
    setSelectedEmployees([]);
    setSelectedBusinessUnit("");
    setSelectedProject("");
    setAllocationPercent("");
    setStartDate("");
    setEndDate("");
  };

  const handleDelete = async (allocationId) => {
    if (!window.confirm("Are you sure you want to delete this allocation?")) {
      return;
    }
    try {
      await deleteAllocation(allocationId);
      await loadAllocations();
    } catch (error) {
      console.error("Error deleting allocation:", error);
      window.alert("Failed to delete allocation.");
    }
  };

  const getEmployee = (employeeId) => {
    return employees.find(
      (emp) => String(emp.id) === String(employeeId)
    );
  };

  const getProject = (projectId) => {
    return projects.find(
      (proj) => Number(proj.projectId) === Number(projectId)
    );
  };

  const getClientName = (project) => {
    if (!project) return "";

    const client = clients.find(
      (client) =>
        Number(client.clientId) === Number(project.clientId)
    );

    return client?.clientName || "";
  };

  const filteredAllocations = allocations.filter((alloc) => {
    const employee = getEmployee(alloc.employeeId);
    const project = getProject(alloc.projectId);
    const clientName = getClientName(project);

    if (selectedEmployeeFilter && String(alloc.employeeId) !== String(selectedEmployeeFilter)) {
      return false;
    }

    const search = searchTerm.trim().toLowerCase();
    if (!search) {
      return true;
    }

    const employeeName = employee?.name || "";
    const employeeEmail = employee?.email || "";
    const projectName = project?.projectName || "";

    return (
      employeeName.toLowerCase().includes(search) ||
      employeeEmail.toLowerCase().includes(search) ||
      projectName.toLowerCase().includes(search) ||
      clientName.toLowerCase().includes(search)
    );
  });

  const labelStyle = {
    display: "block",
    marginBottom: designSystem.spacing.xs,
    color: designSystem.colors.text,
    ...designSystem.typography.bodyStrong
  };

  const inputStyle = {
    ...globalStyles.input,
    marginBottom: designSystem.spacing.sm
  };

  const selectStyle = {
    ...globalStyles.select,
    marginBottom: designSystem.spacing.sm
  };

  return (
    <div
      style={{
        padding: designSystem.spacing.lg,
        maxWidth: "1100px",
        margin: "0 auto",
        fontFamily: "Segoe UI Variable, Segoe UI, sans-serif"
      }}
    >
      <ErrorModal message={formError} onClose={() => setFormError("")} />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: designSystem.spacing.md
        }}
      >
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
          <h2
            style={{
              margin: 0,
              color: designSystem.colors.text,
              ...designSystem.typography.h1
            }}
          >
            Project Allocations
          </h2>
        </div>
        <Button
          variant="primary"
          onClick={() => setShowAllocationModal(true)}
        >
          + Allocate Employee
        </Button>
      </div>

      {selectedEmployeeFilter && (
        <div style={{ background: designSystem.colors.surfaceHover, padding: designSystem.spacing.sm, borderRadius: designSystem.radius.sm, marginBottom: designSystem.spacing.md, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Showing allocations filtered for employee: <strong>{getEmployee(selectedEmployeeFilter)?.name || "Loading..."}</strong></span>
          <Button variant="secondary" size="small" onClick={() => setSelectedEmployeeFilter("")}>Clear Filter (View All)</Button>
        </div>
      )}

      <div style={{ marginBottom: designSystem.spacing.md, display: "flex", gap: designSystem.spacing.md }}>
        <input
          type="text"
          placeholder="Search by employee, project, or client..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            ...inputStyle,
            flex: 1,
            maxWidth: "400px"
          }}
        />
      </div>

      {loading ? (
        <p style={{ color: designSystem.colors.textSecondary }}>Loading allocations...</p>
      ) : (
        <div style={globalStyles.tableWrapper}>
          <table style={globalStyles.table}>
            <thead>
              <tr style={globalStyles.tableHeader}>
                <th style={globalStyles.tableheadercell}>Employee Name</th>
                <th style={globalStyles.tableheadercell}>Project Name</th>
                <th style={globalStyles.tableheadercell}>Client</th>
                <th style={globalStyles.tableheadercell}>Allocation %</th>
                <th style={globalStyles.tableheadercell}>Start Date</th>
                <th style={globalStyles.tableheadercell}>End Date</th>
                <th style={{ ...globalStyles.tableheadercell, textAlign: "center" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAllocations.map((alloc) => {
                const employee = getEmployee(alloc.employeeId);
                const project = getProject(alloc.projectId);
                const clientName = getClientName(project);

                return (
                  <tr key={alloc.allocationId} style={globalStyles.tableRowEven}>
                    <td style={globalStyles.tableCell}>
                      {employee ? employee.name : alloc.employeeId}
                    </td>
                    <td style={globalStyles.tableCell}>
                      {project ? project.projectName : alloc.projectId}
                    </td>
                    <td style={globalStyles.tableCell}>{clientName}</td>
                    <td style={globalStyles.tableCell}>{alloc.allocationPercent}%</td>
                    <td style={globalStyles.tableCell}>{formatDate(alloc.startDate)}</td>
                    <td style={globalStyles.tableCell}>
                      {formatDate(alloc.endDate) || "Ongoing"}
                    </td>
                    <td style={{ ...globalStyles.tableCell, textAlign: "center" }}>
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => handleDelete(alloc.allocationId)}
                        style={{ color: designSystem.colors.error }}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {filteredAllocations.length === 0 && (
                <tr>
                  <td
                    colSpan="7"
                    style={{
                      ...globalStyles.tableCell,
                      textAlign: "center",
                      color: designSystem.colors.textSecondary,
                      padding: designSystem.spacing.lg
                    }}
                  >
                    No allocations found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal for adding allocation */}
      {showAllocationModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: designSystem.zIndex.modal
          }}
        >
          <div
            style={{
              background: designSystem.colors.surface,
              padding: designSystem.spacing.lg,
              borderRadius: designSystem.radius.lg,
              width: "100%",
              maxWidth: "500px",
              boxShadow: designSystem.shadows.elevation16
            }}
          >
            <h3 style={{ ...designSystem.typography.h2, margin: `0 0 ${designSystem.spacing.md} 0` }}>
              Allocate Employee to Project
            </h3>

            <div style={{ marginBottom: designSystem.spacing.sm }}>
              <label style={labelStyle}>Business Unit</label>
              <select
                value={selectedBusinessUnit}
                onChange={(e) => {
                  setSelectedBusinessUnit(e.target.value);
                  setSelectedProject("");
                }}
                style={selectStyle}
              >
                <option value="">-- Select Business Unit --</option>
                {businessUnits.map((bu) => (
                  <option key={bu.businessUnitId} value={bu.businessUnitId}>
                    {bu.name}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: designSystem.spacing.sm }}>
              <label style={labelStyle}>Project</label>
              <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                style={selectStyle}
                disabled={!selectedBusinessUnit}
              >
                <option value="">-- Select Project --</option>
                {filteredProjects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectName}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: designSystem.spacing.sm }}>
              <label style={labelStyle}>Employees (Select multiple)</label>
              <div
                style={{
                  maxHeight: "150px",
                  overflowY: "auto",
                  border: `1px solid ${designSystem.colors.divider}`,
                  borderRadius: designSystem.radius.sm,
                  padding: designSystem.spacing.xs
                }}
              >
                {employees.map((emp) => (
                  <label
                    key={emp.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: designSystem.spacing.xs,
                      padding: "4px 8px",
                      cursor: "pointer"
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedEmployees.includes(emp.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedEmployees([...selectedEmployees, emp.id]);
                        } else {
                          setSelectedEmployees(selectedEmployees.filter(id => id !== emp.id));
                        }
                      }}
                    />
                    <span>{emp.name} ({emp.email})</span>
                  </label>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: designSystem.spacing.sm }}>
              <label style={labelStyle}>Allocation Percentage (%)</label>
              <input
                type="number"
                min="1"
                max="100"
                placeholder="e.g. 100"
                value={allocationPercent}
                onChange={(e) => setAllocationPercent(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div style={{ marginBottom: designSystem.spacing.sm }}>
              <label style={labelStyle}>Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div style={{ marginBottom: designSystem.spacing.md }}>
              <label style={labelStyle}>End Date (Optional)</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: designSystem.spacing.sm }}>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowAllocationModal(false);
                  resetAllocationForm();
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleAdd}
              >
                Save Allocation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
