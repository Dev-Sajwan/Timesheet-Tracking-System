import React, { useState, useEffect } from "react";
import { 
  getProfiles, 
  createProfile, 
  updateProfile, 
  deleteProfile, 
  getUsers, 
  getPermissionSets,
  getProfilePermissionSets,
  assignPermissionSetToProfile,
  unassignPermissionSetFromProfile,
  assignProfileToUsers
} from "../Services/Api";
import { designSystem, globalStyles } from "../styles/designSystem";

export default function ProfilesSection() {
  const [profiles, setProfiles] = useState([]);
  const [users, setUsers] = useState([]);
  const [allPermissionSets, setAllPermissionSets] = useState([]);
  const [profilePermissionSets, setProfilePermissionSets] = useState([]);
  const [selectedSetToAssign, setSelectedSetToAssign] = useState("");
  const [activeTab, setActiveTab] = useState("profiles"); // 'profiles' | 'assignment'
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileDescription, setProfileDescription] = useState("");

  // Employee Assignment tab state
  const [assignSubTab, setAssignSubTab] = useState("unassigned"); // 'unassigned' | 'assigned'
  const [assignUserIds, setAssignUserIds] = useState([]);
  const [assignProfileId, setAssignProfileId] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [profilesRes, usersRes, setsRes] = await Promise.all([
        getProfiles(),
        getUsers(),
        getPermissionSets().catch(() => ({ data: [] }))
      ]);
      setProfiles(profilesRes.data);
      setUsers(usersRes.data);
      setAllPermissionSets(setsRes.data || []);
    } catch (e) {
      setError("Failed to load profiles data: " + (e.response?.data?.message || e.message));
    } finally {
      setLoading(false);
    }
  };

  const loadProfilePermissionSets = async (profileId) => {
    try {
      const res = await getProfilePermissionSets(profileId);
      setProfilePermissionSets(res.data || []);
    } catch (e) {
      console.error("Failed to load profile permission sets", e);
      setProfilePermissionSets([]);
    }
  };

  const handleSelectProfile = (p) => {
    setSelectedProfile(p);
    setProfileName(p.name);
    setProfileDescription(p.description || "");
    setIsEditing(false);
    clearMessages();
    const pid = p.profileId || p.id;
    if (pid) {
      loadProfilePermissionSets(pid);
    }
  };

  const handleAssignPermissionSet = async () => {
    if (!selectedProfile || !selectedSetToAssign) return;
    const pid = selectedProfile.profileId || selectedProfile.id;
    clearMessages();
    try {
      await assignPermissionSetToProfile(pid, selectedSetToAssign);
      setSuccess("Permission set assigned to profile successfully");
      setSelectedSetToAssign("");
      loadProfilePermissionSets(pid);
      loadData();
    } catch (e) {
      setError("Failed to assign permission set: " + (e.response?.data?.message || e.message));
    }
  };

  const handleUnassignPermissionSet = async (setId) => {
    if (!selectedProfile) return;
    const pid = selectedProfile.profileId || selectedProfile.id;
    clearMessages();
    try {
      await unassignPermissionSetFromProfile(pid, setId);
      setSuccess("Permission set unassigned from profile successfully");
      loadProfilePermissionSets(pid);
      loadData();
    } catch (e) {
      setError("Failed to unassign permission set: " + (e.response?.data?.message || e.message));
    }
  };

  const clearMessages = () => { setError(""); setSuccess(""); };

  const handleSave = async () => {
    clearMessages();
    if (!profileName.trim()) {
      setError("Profile name is required");
      return;
    }
    try {
      if (isCreating) {
        await createProfile({ name: profileName, description: profileDescription, isSystemAdmin: false });
        setSuccess("Profile created successfully");
      } else {
        const id = selectedProfile.profileId || selectedProfile.id;
        await updateProfile(id, { name: profileName, description: profileDescription, isSystemAdmin: selectedProfile.isSystemAdmin });
        setSuccess("Profile updated successfully");
      }
      setIsCreating(false);
      setIsEditing(false);
      setSelectedProfile(null);
      loadData();
    } catch (e) {
      setError("Failed to save profile: " + (e.response?.data?.message || e.message));
    }
  };

  const handleDelete = async (profileId, name) => {
    if (name.toLowerCase() === "system administrator") {
      setError("Cannot delete the system administrator profile.");
      return;
    }
    if (!window.confirm(`Are you sure you want to delete profile "${name}"?`)) return;
    clearMessages();
    try {
      await deleteProfile(profileId);
      setSuccess("Profile deleted successfully");
      loadData();
    } catch (e) {
      setError("Failed to delete profile: " + (e.response?.data?.message || e.message));
    }
  };

  const handleAssignProfile = async () => {
    clearMessages();
    if (!assignUserIds || assignUserIds.length === 0) {
      setError("Please select at least one employee/user");
      return;
    }
    if (!assignProfileId) {
      setError("Please select a profile");
      return;
    }
    try {
      await assignProfileToUsers(Number(assignProfileId), assignUserIds);
      setSuccess("Profile assigned to selected employees successfully!");
      setAssignUserIds([]);
      setAssignProfileId("");
      loadData();
    } catch (e) {
      setError("Failed to assign profile: " + (e.response?.data?.message || e.message));
    }
  };

  return (
    <div style={{ padding: designSystem.spacing.lg, maxWidth: "1100px", margin: "0 auto", fontFamily: "Roboto, Arial, sans-serif" }}>
      <h2 style={{ ...designSystem.typography.h1, marginBottom: designSystem.spacing.md }}>Profiles Management</h2>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "0", marginBottom: designSystem.spacing.lg, borderBottom: `2px solid ${designSystem.colors.divider}` }}>
        <button
          style={{
            ...globalStyles.button.subtle,
            padding: `${designSystem.spacing.sm} ${designSystem.spacing.lg}`,
            borderBottom: activeTab === "profiles" ? `2px solid ${designSystem.colors.primary}` : "2px solid transparent",
            borderRadius: 0,
            marginBottom: "-2px",
            fontWeight: activeTab === "profiles" ? 600 : 400,
            color: activeTab === "profiles" ? designSystem.colors.primary : designSystem.colors.textSecondary,
          }}
          onClick={() => { setActiveTab("profiles"); clearMessages(); }}
        >
          Profiles List
        </button>
        <button
          style={{
            ...globalStyles.button.subtle,
            padding: `${designSystem.spacing.sm} ${designSystem.spacing.lg}`,
            borderBottom: activeTab === "assignment" ? `2px solid ${designSystem.colors.primary}` : "2px solid transparent",
            borderRadius: 0,
            marginBottom: "-2px",
            fontWeight: activeTab === "assignment" ? 600 : 400,
            color: activeTab === "assignment" ? designSystem.colors.primary : designSystem.colors.textSecondary,
          }}
          onClick={() => { setActiveTab("assignment"); clearMessages(); }}
        >
          Employee Assignment
        </button>
      </div>

      {error && (
        <div style={{ ...globalStyles.card, background: designSystem.colors.errorLight, color: designSystem.colors.error, marginBottom: designSystem.spacing.md }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ ...globalStyles.card, background: designSystem.colors.successLight, color: designSystem.colors.success, marginBottom: designSystem.spacing.md }}>
          {success}
        </div>
      )}

      {activeTab === "assignment" && (
        <div style={{ ...globalStyles.card, maxWidth: "750px" }}>
          <h3 style={{ ...designSystem.typography.h3, marginBottom: designSystem.spacing.md }}>Employee Profile Assignment</h3>

          {/* Sub-tabs for Assignment */}
          <div style={{ display: "flex", gap: "10px", marginBottom: designSystem.spacing.md }}>
            <button
              style={{
                padding: "8px 16px",
                background: assignSubTab === "unassigned" ? designSystem.colors.primary : "#f1f2f6",
                color: assignSubTab === "unassigned" ? "white" : designSystem.colors.text,
                border: "none",
                borderRadius: designSystem.radius.sm,
                cursor: "pointer",
                fontWeight: "500",
                fontSize: "13px"
              }}
              onClick={() => { setAssignSubTab("unassigned"); setAssignUserIds([]); clearMessages(); }}
            >
              Assign New Profile (Unassigned Employees)
            </button>
            <button
              style={{
                padding: "8px 16px",
                background: assignSubTab === "assigned" ? designSystem.colors.primary : "#f1f2f6",
                color: assignSubTab === "assigned" ? "white" : designSystem.colors.text,
                border: "none",
                borderRadius: designSystem.radius.sm,
                cursor: "pointer",
                fontWeight: "500",
                fontSize: "13px"
              }}
              onClick={() => { setAssignSubTab("assigned"); setAssignUserIds([]); clearMessages(); }}
            >
              Change Profile (Already Assigned Employees)
            </button>
          </div>
          
          <div style={{ display: "flex", flexDirection: "column", gap: designSystem.spacing.md }}>
            <div>
              <label style={{ display: "block", marginBottom: "4px", fontWeight: 500, fontSize: "13px" }}>
                {assignSubTab === "unassigned" ? "Select Profile to Assign" : "Select New Profile"}
              </label>
              <select
                value={assignProfileId}
                onChange={e => setAssignProfileId(e.target.value)}
                style={{ ...globalStyles.input }}
              >
                <option value="">-- Select Profile --</option>
                {profiles.map(p => (
                  <option key={p.profileId || p.id} value={p.profileId || p.id}>
                    {p.name} {p.isSystemAdmin ? "(System Admin)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                <label style={{ fontWeight: 500, fontSize: "13px" }}>
                  {assignSubTab === "unassigned" ? "Unassigned Employees" : "Assigned Employees"} ({assignUserIds.length} selected)
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button 
                    type="button" 
                    style={{ background: "none", border: "none", color: designSystem.colors.primary, cursor: "pointer", fontSize: "12px", padding: 0 }}
                    onClick={() => {
                      const filteredUsers = users.filter(u => assignSubTab === "unassigned" ? !u.profileId : !!u.profileId);
                      setAssignUserIds(filteredUsers.map(u => u.id));
                    }}
                  >
                    Select All
                  </button>
                  <span style={{ color: designSystem.colors.divider }}>|</span>
                  <button 
                    type="button" 
                    style={{ background: "none", border: "none", color: designSystem.colors.textSecondary, cursor: "pointer", fontSize: "12px", padding: 0 }}
                    onClick={() => setAssignUserIds([])}
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              <div style={{ 
                maxHeight: "220px", 
                overflowY: "auto", 
                border: `1px solid ${designSystem.colors.divider}`, 
                borderRadius: designSystem.radius.sm, 
                padding: designSystem.spacing.sm,
                background: designSystem.colors.background
              }}>
                {users
                  .filter(u => assignSubTab === "unassigned" ? !u.profileId : !!u.profileId)
                  .map(u => {
                    const currentProf = profiles.find(p => String(p.profileId || p.id) === String(u.profileId))?.name || "None";
                    const isChecked = assignUserIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: designSystem.spacing.sm,
                          padding: "6px 8px",
                          cursor: "pointer",
                          borderRadius: designSystem.radius.sm,
                          background: isChecked ? designSystem.colors.surfaceHover : "transparent",
                          marginBottom: "2px"
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAssignUserIds([...assignUserIds, u.id]);
                            } else {
                              setAssignUserIds(assignUserIds.filter(id => id !== u.id));
                            }
                          }}
                        />
                        <div style={{ fontSize: "13px" }}>
                          <strong>{u.fullName || u.name || u.userName}</strong> ({u.email})
                          <span style={{ marginLeft: "8px", color: designSystem.colors.textSecondary, fontSize: "12px" }}>
                            [Current Profile: {currentProf}]
                          </span>
                        </div>
                      </label>
                    );
                  })}
                {users.filter(u => assignSubTab === "unassigned" ? !u.profileId : !!u.profileId).length === 0 && (
                  <div style={{ padding: "15px", textAlign: "center", color: "#888", fontSize: "13px" }}>
                    {assignSubTab === "unassigned" ? "No unassigned employees found." : "No assigned employees found."}
                  </div>
                )}
              </div>
            </div>

            <div>
              <button style={globalStyles.button.primary} onClick={handleAssignProfile}>
                {assignSubTab === "unassigned" ? "Assign Profile to Selected Employees" : "Update Profile for Selected Employees"}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === "profiles" && !selectedProfile && !isCreating && (
        <div style={{ ...globalStyles.card }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: designSystem.spacing.md }}>
            <h3 style={{ margin: 0, ...designSystem.typography.h3 }}>All Profiles</h3>
            <button
              style={globalStyles.button.primary}
              onClick={() => {
                setProfileName("");
                setProfileDescription("");
                setIsCreating(true);
                setIsEditing(true);
                clearMessages();
              }}
            >
              + Create Profile
            </button>
          </div>

          {loading ? (
            <div>Loading profiles...</div>
          ) : (
            <table style={{ ...globalStyles.table, width: "100%" }}>
              <thead>
                <tr>
                  <th style={globalStyles.tableHeader}>Name</th>
                  <th style={globalStyles.tableHeader}>Description</th>
                  <th style={globalStyles.tableHeader}>Type</th>
                  <th style={{ ...globalStyles.tableHeader, width: "200px" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map(p => {
                  const pid = p.profileId || p.id;
                  const isSys = p.isSystemAdmin || p.name?.toLowerCase() === "system administrator";
                  return (
                    <tr key={pid} style={globalStyles.tableRow}>
                      <td style={globalStyles.tableCell}><strong>{p.name}</strong></td>
                      <td style={globalStyles.tableCell}>{p.description || "—"}</td>
                      <td style={globalStyles.tableCell}>{isSys ? "System Admin" : "Standard"}</td>
                      <td style={globalStyles.tableCell}>
                        <div style={{ display: "flex", gap: designSystem.spacing.xs }}>
                          <button
                            style={{ ...globalStyles.button.secondary, fontSize: "12px", padding: "4px 8px" }}
                            onClick={() => handleSelectProfile(p)}
                          >
                            View
                          </button>
                          {!isSys && (
                            <>
                              <button
                                style={{ ...globalStyles.button.secondary, fontSize: "12px", padding: "4px 8px" }}
                                onClick={() => {
                                  handleSelectProfile(p);
                                  setIsEditing(true);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                style={{ ...globalStyles.button.danger, fontSize: "12px", padding: "4px 8px" }}
                                onClick={() => handleDelete(pid, p.name)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === "profiles" && (selectedProfile || isCreating) && (
        <div style={{ ...globalStyles.card }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: designSystem.spacing.md }}>
            <h3 style={{ margin: 0, ...designSystem.typography.h3 }}>
              {isCreating ? "Create New Profile" : (isEditing ? "Edit Profile" : "Profile Details")}
            </h3>
            <button
              style={globalStyles.button.secondary}
              onClick={() => {
                setSelectedProfile(null);
                setIsCreating(false);
                setIsEditing(false);
                clearMessages();
              }}
            >
              Back to List
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: designSystem.spacing.md, maxWidth: "500px" }}>
            <div>
              <label style={{ display: "block", marginBottom: "4px", fontWeight: 500, fontSize: "13px" }}>Profile Name</label>
              <input
                type="text"
                value={profileName}
                onChange={e => setProfileName(e.target.value)}
                disabled={!isEditing}
                style={{ ...globalStyles.input }}
              />
            </div>
            <div>
              <label style={{ display: "block", marginBottom: "4px", fontWeight: 500, fontSize: "13px" }}>Description</label>
              <textarea
                value={profileDescription}
                onChange={e => setProfileDescription(e.target.value)}
                disabled={!isEditing}
                rows={3}
                style={{ ...globalStyles.input, height: "auto" }}
              />
            </div>

            {isEditing && (
              <div style={{ display: "flex", gap: designSystem.spacing.sm }}>
                <button style={globalStyles.button.primary} onClick={handleSave}>
                  Save Profile
                </button>
                <button
                  style={globalStyles.button.secondary}
                  onClick={() => {
                    if (isCreating) {
                      setSelectedProfile(null);
                      setIsCreating(false);
                    } else {
                      setIsEditing(false);
                    }
                    clearMessages();
                  }}
                >
                  Cancel
                </button>
              </div>
            )}

            {!isEditing && selectedProfile && (
              <div>
                <button
                  style={globalStyles.button.primary}
                  onClick={() => setIsEditing(true)}
                >
                  Edit Profile
                </button>
              </div>
            )}
          </div>

          {!isCreating && selectedProfile && (
            <>
              <div style={{ marginTop: designSystem.spacing.lg }}>
                <h4 style={{ ...designSystem.typography.h3, marginBottom: designSystem.spacing.sm }}>Permission Sets Assigned to this Profile</h4>
                
                {/* Assign permission set to profile */}
                <div style={{ display: "flex", gap: designSystem.spacing.sm, marginBottom: designSystem.spacing.md, alignItems: "center" }}>
                  <select
                    value={selectedSetToAssign}
                    onChange={(e) => setSelectedSetToAssign(e.target.value)}
                    style={{ ...globalStyles.input, maxWidth: "300px" }}
                  >
                    <option value="">-- Select Permission Set to Assign --</option>
                    {allPermissionSets
                      .filter(s => !profilePermissionSets.some(pps => (pps.id || pps.permissionSetId) === s.id))
                      .map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                  </select>
                  <button
                    style={globalStyles.button.primary}
                    onClick={handleAssignPermissionSet}
                    disabled={!selectedSetToAssign}
                  >
                    Assign Permission Set
                  </button>
                </div>

                <table style={{ ...globalStyles.table, width: "100%" }}>
                  <thead>
                    <tr>
                      <th style={globalStyles.tableHeader}>Permission Set Name</th>
                      <th style={globalStyles.tableHeader}>Description</th>
                      <th style={{ ...globalStyles.tableHeader, width: "120px" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profilePermissionSets.map(s => {
                      const setId = s.id || s.permissionSetId;
                      return (
                        <tr key={setId} style={globalStyles.tableRow}>
                          <td style={globalStyles.tableCell}><strong>{s.name}</strong></td>
                          <td style={globalStyles.tableCell}>{s.description || "—"}</td>
                          <td style={globalStyles.tableCell}>
                            <button
                              style={{ ...globalStyles.button.danger, fontSize: "12px", padding: "4px 8px" }}
                              onClick={() => handleUnassignPermissionSet(setId)}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {profilePermissionSets.length === 0 && (
                      <tr>
                        <td colSpan={3} style={{ ...globalStyles.tableCell, textAlign: "center", color: designSystem.colors.textSecondary }}>
                          No permission sets assigned to this profile. Users with this profile will only have their direct permissions.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: designSystem.spacing.lg }}>
                <h4 style={{ ...designSystem.typography.h3, marginBottom: designSystem.spacing.sm }}>Users Assigned to this Profile</h4>
                <table style={{ ...globalStyles.table, width: "100%" }}>
                  <thead>
                    <tr>
                      <th style={globalStyles.tableHeader}>User Name</th>
                      <th style={globalStyles.tableHeader}>Email</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users
                      .filter(u => u.profileId === (selectedProfile.profileId || selectedProfile.id))
                      .map(u => (
                        <tr key={u.id} style={globalStyles.tableRow}>
                          <td style={globalStyles.tableCell}><strong>{u.fullName || u.name}</strong></td>
                          <td style={globalStyles.tableCell}>{u.email}</td>
                        </tr>
                      ))}
                    {users.filter(u => u.profileId === (selectedProfile.profileId || selectedProfile.id)).length === 0 && (
                      <tr>
                        <td colSpan={2} style={{ ...globalStyles.tableCell, textAlign: "center", color: designSystem.colors.textSecondary }}>
                          No users assigned to this profile
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
