import React, { useState, useEffect, useMemo, useCallback } from "react";
  import { getAllocationsByEmployee, getProjects, submitBatchTimesheet, saveTimesheetDraft, getTimesheetsByEmployee, deleteTimesheet, cancelTimesheet } from "../Services/Api";
  import { designSystem, globalStyles } from "../styles/designSystem";
  import Button from "./Button";

const WEEK_DAYS = [
  { key: 0, name: "Mon", short: "M" },
  { key: 1, name: "Tue", short: "T" },
  { key: 2, name: "Wed", short: "W" },
  { key: 3, name: "Thu", short: "T" },
  { key: 4, name: "Fri", short: "F" },
  { key: 5, name: "Sat", short: "S" },
  { key: 6, name: "Sun", short: "S" },
];

const formatDate = (date) => {
  const d = new Date(date);
  return d.toLocaleDateString("en-CA");
};

const isWeekend = (dayIndex) => dayIndex === 5 || dayIndex === 6;

const getWeekRange = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const start = new Date(d);
  start.setDate(d.getDate() + diffToMonday);
  start.setHours(0, 0, 0, 0);
  return start;
};

export default function WeeklyTimesheet({ employeeId, onSubmitted, returnTo360Id }) {
  const [allocations, setAllocations] = useState([]);
  const [projects, setProjects] = useState([]);
  const [existingTimesheets, setExistingTimesheets] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [weekStart, setWeekStart] = useState(() => formatDate(getWeekRange(new Date())));
  const [dailyEntries, setDailyEntries] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showTimesheetList, setShowTimesheetList] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const timesheetsPerPage = 8;

  const submittedTimesheets = useMemo(() => {
    return existingTimesheets.filter(ts => ts.approvalStatus !== "Draft");
  }, [existingTimesheets]);

  const handleCancelTimesheet = async (timesheetId) => {
    if (!window.confirm("Are you sure you want to cancel this pending timesheet?")) return;
    try {
      setError("");
      setLoading(true);
      await cancelTimesheet(timesheetId);
      setSuccess("Timesheet cancelled successfully.");
      loadExistingTimesheets();
    } catch (e) {
      console.error(e);
      setError("Failed to cancel timesheet: " + (e.response?.data?.message || e.message));
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(submittedTimesheets.length / timesheetsPerPage) || 1;

  const currentTimesheets = useMemo(() => {
    const startIndex = (currentPage - 1) * timesheetsPerPage;
    return submittedTimesheets.slice(startIndex, startIndex + timesheetsPerPage);
  }, [submittedTimesheets, currentPage, timesheetsPerPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const loadAllocations = useCallback(async () => {
    if (!employeeId) return;
    try {
      const res = await getAllocationsByEmployee(employeeId);
      setAllocations(res.data || []);
    } catch (e) {
      console.error("Error loading allocations:", e);
    }
  }, [employeeId]);

  const loadProjects = useCallback(async () => {
    try {
      const res = await getProjects();
      setProjects(res.data);
    } catch (e) {
      console.error("Error loading projects:", e);
    }
  }, []);

  const loadExistingTimesheets = useCallback(async () => {
    if (!employeeId) return;
    try {
      const res = await getTimesheetsByEmployee(employeeId);
      setExistingTimesheets(res.data || []);
    } catch (e) {
      console.error("Error loading existing timesheets:", e);
    }
  }, [employeeId]);

  useEffect(() => {
    loadAllocations();
    loadProjects();
    loadExistingTimesheets();
  }, [employeeId, loadAllocations, loadProjects, loadExistingTimesheets]);

  // Generate week dates (Mon to Sun)
  const weekDates = useMemo(() => {
    const start = getWeekRange(weekStart);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [weekStart]);

  // Handle input change for a specific day
  const handleDayChange = (dayIndex, field, value) => {
    setDailyEntries(prev => ({
      ...prev,
      [dayIndex]: {
        ...prev[dayIndex],
        [field]: value
      }
    }));
  };

  const handleWeekChange = (newWeekStart) => {
    setWeekStart(newWeekStart);
    setDailyEntries({});
  };

  const handleProjectChange = (projectId) => {
    setSelectedProjectId(projectId);
    setDailyEntries({});
  };

  const hasWeekdayEntries = Object.entries(dailyEntries).some(([idx, e]) => e.hours > 0 && !isWeekend(Number(idx)));

  const handleSaveRow = async (idx) => {
    const entry = dailyEntries[idx];
    if (!entry || (!entry.hours && !entry.description)) {
      setError("Please enter hours or description before saving this row.");
      return;
    }
    if (!selectedProjectId) {
      setError("Please select a project before saving.");
      return;
    }

    try {
      setError("");
      setLoading(true);
      const dailyEntriesArray = weekDates.map((date, i) => {
        const en = dailyEntries[i] || {};
        return {
          date: formatDate(date),
          hours: Number(en.hours || 0),
          description: en.description || ""
        };
      });

      const payload = {
        employeeId,
        projectId: Number(selectedProjectId),
        weekStartDate: weekStart,
        dailyEntries: dailyEntriesArray
      };

      await saveTimesheetDraft(payload);
      setSuccess(`Draft saved for ${WEEK_DAYS[idx].name}!`);
      loadExistingTimesheets();
    } catch (e) {
      console.error(e);
      setError("Failed to save draft: " + (e.response?.data?.message || e.message));
    } finally {
      setLoading(false);
    }
  };

  const handleClearRow = async (idx) => {
    setDailyEntries(prev => {
      const copy = { ...prev };
      delete copy[idx];
      return copy;
    });

    try {
      // Find matching draft timesheet entry on server and remove it
      const targetDate = formatDate(weekDates[idx]);
      const draftMatch = existingTimesheets.find(ts => 
        ts.approvalStatus === "Draft" && 
        String(ts.projectId) === String(selectedProjectId) &&
        formatDate(ts.date) === targetDate
      );

      if (draftMatch) {
        await deleteTimesheet(draftMatch.timesheetId);
        loadExistingTimesheets();
      }
      setSuccess(`Draft for ${WEEK_DAYS[idx].name} removed.`);
      setError("");
    } catch (e) {
      console.error(e);
    }
  };

  const handleSubmit = async () => {
    if (!selectedProjectId) {
      setError("Please select a project");
      return;
    }
    if (!hasWeekdayEntries) {
      setError("Please enter hours for at least one weekday (Mon-Fri)");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const dailyEntriesArray = weekDates.map((date, idx) => {
        const entry = dailyEntries[idx] || {};
        return {
          date: formatDate(date),
          hours: entry.hours || 0,
          description: entry.description || ""
        };
      });

      const payload = {
        employeeId,
        projectId: Number(selectedProjectId),
        weekStartDate: weekStart,
        dailyEntries: dailyEntriesArray
      };

      await submitBatchTimesheet(payload);
      setSuccess("Weekly timesheet submitted successfully and sent for approval!");
      setDailyEntries({});
      loadExistingTimesheets();
      if (onSubmitted) onSubmitted();
    } catch (e) {
      console.error(e);
      setError("Failed to submit timesheet: " + (e.response?.data?.message || e.message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (allocations.length > 0 && !selectedProjectId) {
      setSelectedProjectId(String(allocations[0].projectId));
    }
  }, [allocations, selectedProjectId]);

  useEffect(() => {
    if (!selectedProjectId) {
      setDailyEntries({});
      return;
    }
    const draftsForWeek = existingTimesheets.filter(ts =>
      String(ts.approvalStatus).toLowerCase() === "draft" &&
      String(ts.projectId) === String(selectedProjectId) &&
      formatDate(ts.weekStartDate || ts.date) === weekStart
    );

    if (draftsForWeek.length > 0) {
      const loadedEntries = {};
      draftsForWeek.forEach(ts => {
        const tsDate = new Date(ts.date);
        const dayIndex = weekDates.findIndex(d => 
          d.getFullYear() === tsDate.getFullYear() &&
          d.getMonth() === tsDate.getMonth() &&
          d.getDate() === tsDate.getDate()
        );
        if (dayIndex !== -1) {
          loadedEntries[dayIndex] = {
            hours: ts.hoursWorked,
            description: ts.entries?.[0]?.description || ts.description || ""
          };
        }
      });
      setDailyEntries(loadedEntries);
    } else {
      setDailyEntries({});
    }
  }, [selectedProjectId, weekStart, existingTimesheets, weekDates]);

  return (
    <div>
      <div style={{ padding: designSystem.spacing.lg, maxWidth: "900px", margin: "0 auto", fontFamily: "Roboto, Arial, sans-serif" }}>
        {returnTo360Id && (
          <div style={{ marginBottom: designSystem.spacing.md }}>
            <Button
              variant="secondary"
              onClick={() => {
                const event = new CustomEvent("navigate-dashboard-tab", { detail: { tab: "employees", view360Id: returnTo360Id } });
                window.dispatchEvent(event);
              }}
            >
              ← Back to Employee Details
            </Button>
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: designSystem.spacing.md, flexWrap: "wrap", alignItems: "flex-end", marginBottom: designSystem.spacing.lg }}>
          <div style={{ flex: 1, minWidth: "200px" }}>
          <label
            style={{
              display: "block",
              marginBottom: designSystem.spacing.xs,
              ...designSystem.typography.bodyMedium
            }}
          >
            Project
          </label>

          <select
            value={selectedProjectId}
            onChange={e => handleProjectChange(e.target.value)}
            style={{ ...globalStyles.input }}
          >
            <option value="">Select Project</option>

        {[...new Map(
          allocations
            .map(a => projects.find(p => p.projectId === a.projectId))
            .filter(Boolean)
            .map(p => [p.projectId, p])
        ).values()].map(proj => (
          <option key={proj.projectId} value={proj.projectId}>
            {proj.projectName}
          </option>
        ))}
      </select>
    </div>

          <div style={{ flex: 1, minWidth: "180px" }}>
            <label style={{ display: "block", marginBottom: designSystem.spacing.xs, ...designSystem.typography.bodyMedium }}>Week Starting (Monday)</label>
            <input
              type="date"
              value={weekStart}
              onChange={e => handleWeekChange(e.target.value)}
              style={{ ...globalStyles.input }}
            />
          </div>
        </div>

        {error && (
          <div style={{ background: '#FFEBEE', color: designSystem.colors.error, padding: designSystem.spacing.sm, borderRadius: designSystem.radius, marginBottom: designSystem.spacing.md }}>
            {error}
          </div>
        )}

        {success && (
          <div style={{ background: '#E8F5E9', color: designSystem.colors.success, padding: designSystem.spacing.sm, borderRadius: designSystem.radius, marginBottom: designSystem.spacing.md }}>
            {success}
          </div>
        )}

        
<div style={{ overflowX: "auto" }}>
  <table style={{ ...globalStyles.table, width: "100%" }}>
    <thead>
      <tr style={globalStyles.tableHeader}>
        <th style={globalStyles.tableheadercell}>Day</th>
        <th style={globalStyles.tableheadercell}>Date</th>
        <th style={globalStyles.tableheadercell}>Hours</th>
        <th style={globalStyles.tableheadercell}>Description</th>
        <th style={globalStyles.tableheadercell}>Actions</th>
      </tr>
    </thead>

    <tbody>
      {weekDates.map((date, idx) => {
        const weekend = isWeekend(idx);
        const entry = dailyEntries[idx] || {};

        return (
          <tr
            key={idx}
            style={{
              ...globalStyles.tableRow,
              background: weekend ? "#FCEAEA" : "white",
            }}
          >
            <td style={globalStyles.tableCell}>
              <strong>{WEEK_DAYS[idx].name}</strong>
            </td>

            <td style={globalStyles.tableCell}>
              {formatDate(date)}
            </td>

            <td style={{ ...globalStyles.tableCell, width: "120px" }}>
              {weekend ? (
                <span style={{ color: "#999" }}>—</span>
              ) : (
                <input
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  value={entry.hours || ""}
                  onChange={(e) =>
                    handleDayChange(
                      idx,
                      "hours",
                      e.target.value === "" ? 0 : Number(e.target.value)
                    )
                  }
                  style={{
                    ...globalStyles.input,
                    width: "100%",
                    boxSizing: "border-box",
                  }}
                />
              )}
            </td>

            <td style={globalStyles.tableCell}>
              {weekend ? (
                <span style={{ color: "#999" }}>Not editable</span>
              ) : (
                <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                  <input
                    type="text"
                    placeholder="Enter description"
                    value={entry.description || ""}
                    onChange={(e) =>
                      handleDayChange(idx, "description", e.target.value)
                    }
                    style={{
                      ...globalStyles.input,
                      width: "100%",
                      boxSizing: "border-box",
                      marginBottom: 0,
                    }}
                  />
                </div>
              )}
            </td>

            <td style={globalStyles.tableCell}>
              {!weekend && (
                <div style={{ display: "flex", gap: "4px" }}>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => handleSaveRow(idx)}
                  >
                    Save
                  </Button>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => handleClearRow(idx)}
                    style={{ background: "#dc2626", color: "#fff", border: "none" }}
                  >
                    Clear
                  </Button>
                </div>
              )}
            </td>
          </tr>
        );
      })}

      <tr style={globalStyles.tableRow}>
        <td
          colSpan={2}
          style={{ ...globalStyles.tableCell, fontWeight: 600 }}
        >
          Weekly Total
        </td>
        <td style={{ ...globalStyles.tableCell, fontWeight: 600 }}>
          {weekDates
            .reduce(
              (sum, _, idx) =>
                sum +
                (isWeekend(idx)
                  ? 0
                  : Number(dailyEntries[idx]?.hours || 0)),
              0
            )
            .toFixed(1)} hrs
        </td>
        <td style={globalStyles.tableCell}>Monday–Friday</td>
        <td style={globalStyles.tableCell}></td>
      </tr>
    </tbody>
  </table>
</div>


        <div style={{ marginTop: designSystem.spacing.lg, display: "flex", gap: designSystem.spacing.md, justifyContent: "flex-end", alignItems: "center" }}>
          <p style={{ alignSelf: "center", color: designSystem.colors.textSecondary, fontSize: "13px", margin: 0 }}>
            Weekends (Sat/Sun) are not editable. Enter hours for Mon-Fri only.
          </p>
          <Button variant="primary" onClick={handleSubmit} disabled={loading || !selectedProjectId || !hasWeekdayEntries}>
            {loading ? "Submitting..." : "Submit Weekly Timesheet"}
          </Button>
        </div>

        <div><hr style={{ backgroundColor: 'black', height: '5px', margin: '20px 0' }} /></div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: designSystem.spacing.lg }}>
          <h2 style={{ margin: `0 0 ${designSystem.spacing.md} 0`, ...designSystem.typography.h2 }}>Weekly Timesheet</h2>
          <Button variant="secondary" onClick={() => setShowTimesheetList(!showTimesheetList)}>
            {showTimesheetList ? "Hide" : "Show"} Timesheet List
          </Button>
        </div>

        {showTimesheetList && (
          <div style={{ ...globalStyles.card, marginBottom: designSystem.spacing.lg }}>
            <h3 style={{ margin: `0 0 ${designSystem.spacing.md} 0`, ...designSystem.typography.h3 }}>Submitted Timesheets</h3>
            {submittedTimesheets.length === 0 ? (
              <p style={{ textAlign: "center", padding: designSystem.spacing.lg, color: designSystem.colors.textSecondary, ...designSystem.typography.body }}>
                No timesheets submitted yet. Fill in the form above to submit your first weekly timesheet.
              </p>
            ) : (
              <>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ ...globalStyles.table, width: "100%" }}>
                    <thead>
                      <tr style={{ ...globalStyles.tableHeader }}>
                        <th style={globalStyles.tableheadercell}>Project</th>
                        <th style={globalStyles.tableheadercell}>Week Start</th>
                        <th style={globalStyles.tableheadercell}>Total Hours</th>
                        <th style={globalStyles.tableheadercell}>Submitted Date</th>
                        <th style={globalStyles.tableheadercell}>Description</th>
                        <th style={globalStyles.tableheadercell}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentTimesheets.map((ts, index) => {
                        const proj = projects.find(p => p.projectId === ts.projectId);
                        return (
                          <tr key={ts.id || ts.timesheetId || index} style={{ ...globalStyles.tableRowEven }}>
                            <td style={{ ...globalStyles.tableCell }}>{proj?.projectName || `Project ${ts.projectId}`}</td>
                            <td style={{ ...globalStyles.tableCell }}>{ts.weekStartDate ? new Date(ts.weekStartDate).toLocaleDateString("en-GB") : "—"}</td>
                            <td style={{ ...globalStyles.tableCell }}>{(ts.entries || []).reduce((sum, e) => sum + (e.hours || 0), 0).toFixed(1)} hrs</td>
                            <td style={{ ...globalStyles.tableCell }}>{ts.date ? new Date(ts.date).toLocaleDateString() : "—"}</td>
                            <td style={{ ...globalStyles.tableCell }}>
                                {((ts.entries?.[0]?.description || ts.description || "No description provided"))
                                  .split(/(\[Comp-off:.*?hrs\])/g)
                                  .map((part, index) =>
                                    part.startsWith("[Comp-off:") ? (
                                      <span
                                        key={index}
                                        style={{ backgroundColor: "#2E7D32", color: "#E8F5E9", borderRadius: "4px", fontWeight: 600 }}
                                      >
                                        {part}
                                      </span>
                                    ) : (
                                      part
                                    )
                                  )}
                              </td>
                            <td style={{ ...globalStyles.tableCell }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <span style={{
                                  padding: "2px 8px",
                                  borderRadius: "12px",
                                  fontSize: "12px",
                                  background: ts.approvalStatus === "Approved" ? "#E8F5E9" :
                                              ts.approvalStatus === "Rejected" ? "#FFEBEE" :
                                              ts.approvalStatus === "Cancelled" ? "#ECEFF1" : "#FFF3E0",
                                  color: ts.approvalStatus === "Approved" ? "#2E7D32" :
                                        ts.approvalStatus === "Rejected" ? "#C62828" :
                                        ts.approvalStatus === "Cancelled" ? "#455A64" : "#E65100"
                                }}>
                                  {ts.approvalStatus || "Pending"}
                                </span>

                                {String(ts.approvalStatus).toLowerCase() === "pending" && (
                                  <Button
                                    variant="secondary"
                                    size="small"
                                    onClick={() => handleCancelTimesheet(ts.timesheetId || ts.id)}
                                    style={{
                                      background: "#d97706",
                                      color: "#fff",
                                      border: "none",
                                      padding: "2px 6px",
                                      fontSize: "11px"
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: designSystem.spacing.md, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: designSystem.spacing.sm }}>
                  <span style={{ color: designSystem.colors.textSecondary, ...designSystem.typography.body }}>
                    Showing {submittedTimesheets.length === 0 ? 0 : (currentPage - 1) * timesheetsPerPage + 1} to {Math.min(currentPage * timesheetsPerPage, submittedTimesheets.length)} of {submittedTimesheets.length} timesheets
                  </span>
                  {totalPages > 1 && (
                    <div style={{ display: "flex", gap: designSystem.spacing.sm, alignItems: "center" }}>
                      <Button variant="secondary" size="small" disabled={currentPage === 1} onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}>Prev</Button>
                      <span style={{ ...designSystem.typography.body }}>Page {currentPage} of {totalPages}</span>
                      <Button variant="secondary" size="small" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}>Next</Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
  );
}