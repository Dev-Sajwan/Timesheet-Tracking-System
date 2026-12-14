import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || error.message || 'An error occurred';
    window.dispatchEvent(new CustomEvent('api-error', { detail: { message } }));
    return Promise.reject(error);
  }
);

export const login = (credentials) => api.post('/auth/login', credentials);
export const register = (data) => api.post('/auth/register', data);
export const forgotPassword = (data) => api.post('/auth/forgot-password', data);
export const resetPassword = (data) => api.post('/auth/reset-password', data);

// Employees - Controller route: api/employee (supports both /employee and /employees)
export const getEmployees = () => api.get('/employee');
export const getUsers = () => api.get('/employee');
export const getEmployeeById = (id) => api.get(`/employee/${id}`);
export const getUserProfile = (id) => api.get(`/profile/users/${id}/profile`);
export const updateEmployee = (id, data) => api.put(`/employee/${id}`, data);
export const createEmployee = (data) => api.post('/employee', data);
export const addEmployee = (data) => api.post('/employee', data);
export const uploadBulkEmployees = (data) => api.post('/employees/bulk', data);
export const deleteEmployee = (id) => api.delete(`/employee/${id}`);
export const resetEmployeePassword = (id, data) => {
  const payload = typeof data === 'string' 
    ? { newPassword: data } 
    : (data?.newPassword ? data : { newPassword: data?.password || '' });
  return api.post(`/employee/${id}/reset-password`, payload);
};
export const getRoles = () => api.get('/admin/roles');
export const getEmployeeRoles = (id) => api.get(`/employee/${id}/roles`);
export const assignEmployeeRole = (id, data) => api.put(`/employee/${id}/roles`, data);

// Projects - Controller route: api/projects
export const getProjects = () => api.get('/projects');
export const createProject = (data) => api.post('/projects', data);
export const addProject = (data) => api.post('/projects', data);
export const updateProject = (id, data) => api.put(`/projects/${id}`, data);
export const deleteProject = (id) => api.delete(`/projects/${id}`);

// Clients - Controller route: api/clients
export const getClients = () => api.get('/clients');
export const createClient = (data) => api.post('/clients', data);
export const addClient = (data) => api.post('/clients', data);

// BusinessUnits - Controller route: api/businessunits
export const getBusinessUnits = () => api.get('/businessunits');
export const addBusinessUnit = (data) => api.post('/businessunits', data);

// Allocations - Controller route: api/allocations
export const getAllocations = () => api.get('/allocations');
export const getAllocationsByEmployee = (employeeId) => api.get(`/allocations/employee/${employeeId}`);
export const createAllocation = (data) => api.post('/allocations', data);
export const addAllocation = (data) => api.post('/allocations', data);
export const deleteAllocation = (id) => api.delete(`/allocations/${id}`);

// Timesheets - Controller route: api/timesheets
export const getTimesheets = () => api.get('/timesheets');
export const getAllTimesheets = () => api.get('/timesheets');
export const getTimesheetsByEmployee = (employeeId) => api.get(`/timesheets/employee/${employeeId}`);
export const submitTimesheet = (data) => api.post('/timesheets', data);
export const saveTimesheetDraft = (data) => api.post('/timesheets/draft', data);
export const approveTimesheet = (id, statusOrData, approverName, comments) => {
  let payload = { approvalStatus: "Approved", approverName: localStorage.getItem('fullName') || 'Manager', comments: "" };
  if (typeof statusOrData === 'object' && statusOrData !== null) {
    payload = {
      ...payload,
      ...statusOrData
    };
  } else if (typeof statusOrData === 'string') {
    if (statusOrData.toLowerCase() === 'approved' || statusOrData.toLowerCase() === 'rejected') {
      payload = {
        approvalStatus: statusOrData,
        approverName: approverName || localStorage.getItem('fullName') || 'Manager',
        comments: comments || ''
      };
    } else {
      // If statusOrData was passed as a name (e.g. approveTimesheet(id, fullName, comments))
      payload = {
        approvalStatus: "Approved",
        approverName: statusOrData,
        comments: approverName || comments || ''
      };
    }
  }
  return api.put(`/timesheets/approve/${id}`, payload);
};
export const rejectTimesheet = (id, approverName, comments) => api.put(`/timesheets/approve/${id}`, { approvalStatus: "Rejected", approverName, comments });
export const submitBatchTimesheet = (data) => api.post('/timesheets/batch', data);
export const deleteTimesheet = (id) => api.delete(`/timesheets/${id}`);
export const cancelTimesheet = (id) => api.put(`/timesheets/cancel/${id}`);

// Holidays - Controller route: api/holidays
export const getHolidays = () => api.get('/holidays');
export const createHoliday = (data) => api.post('/holidays', data);
export const addHoliday = (data) => api.post('/holidays', data);
export const updateHoliday = (id, data) => api.put(`/holidays/${id}`, data);
export const deleteHoliday = (id) => api.delete(`/holidays/${id}`);

// Leave Records - Controller route: api/leaverecords
export const getLeaveRecords = () => api.get('/leaverecords');
export const getLeaveBalances = (employeeId, year) => api.get(`/leaverecords/balances/${employeeId}?year=${year}`);
export const getLeaveRecordsByEmployee = (employeeId) => api.get(`/leaverecords/employee/${employeeId}`);
export const applyLeave = (data) => api.post('/leaverecords/apply', data);
export const getLeaveTypes = () => api.get('/leaverecords/types');
export const cancelLeave = (id, employeeId) => api.post(`/leaverecords/${id}/cancel?employeeId=${employeeId}`);
export const adjustLeaveBalance = (data) => api.post('/leaverecords/balances/adjust', data);
export const updateLeaveTypeQuota = (id, quota) => api.put(`/leaverecords/types/${id}/quota`, quota);
export const processLeaveApproval = (data) => api.post('/leaverecords/approve', { LeaveRecordId: data.leaveRecordId, Action: data.status, RejectionReason: data.comments });

// Expenses - Controller route: api/expenses
export const getExpenses = () => api.get('/expenses');
export const getExpensesByEmployee = (employeeId) => api.get(`/expenses/employee/${employeeId}`);
export const createExpense = (data) => api.post('/expenses', data);
export const updateExpense = (id, data) => api.put(`/expenses/${id}`, data);
export const updateExpenseStatus = (id, data) => api.put(`/expenses/${id}/status`, data);
export const deleteExpense = (id) => api.delete(`/expenses/${id}`);

// Profiles - Controller route: api/profile (actions add /profiles)
export const getProfiles = () => api.get('/profile/profiles');
export const createProfile = (data) => api.post('/profile/profiles', data);
export const updateProfile = (id, data) => api.put(`/profile/profiles/${id}`, data);
export const deleteProfile = (id) => api.delete(`/profile/profiles/${id}`);
export const assignProfileToUser = (userId, profileId) => api.put(`/profile/users/${userId}/profile`, { ProfileId: profileId });
export const getProfilePermissionSets = (profileId) => api.get(`/profile/profiles/${profileId}/permission-sets`);
export const assignPermissionSetToProfile = (profileId, setId) => api.post(`/profile/profiles/${profileId}/permission-sets/${setId}`);
export const assignProfileToUsers = (profileId, userIds) => api.post(`/profile/profiles/${profileId}/assign-users`, { UserIds: userIds });
export const unassignPermissionSetFromProfile = (profileId, setId) => api.delete(`/profile/profiles/${profileId}/permission-sets/${setId}`);

// Permissions - Controller route: api/permissions
export const getPermissionSets = () => api.get('/permissions/permission-sets');
export const getMyPermissions = () => api.get('/permissions/my-permissions');
export const getUserPermissionSets = (userId) => api.get(`/permissions/users/${userId}/permission-sets`);
export const getAllPermissions = () => api.get('/permissions/permissions');
export const getAllApis = () => api.get('/permissions/apis');
export const getUserPermissions = (userId) => api.get(`/permissions/users/${userId}/permissions`);
export const updatePermission = (id, data) => api.put(`/permissions/permissions/${id}`, data);
export const deletePermission = (id) => api.delete(`/permissions/permissions/${id}`);
export const deletePermissionSet = (id) => api.delete(`/permissions/permission-sets/${id}`);
export const createPermission = (data) => api.post('/permissions/permissions', data);
export const createPermissionSet = (data) => api.post('/permissions/permission-sets', data);
export const updatePermissionSet = (id, data) => api.put(`/permissions/permission-sets/${id}`, data);
export const assignPermissionSetToUser = (userId, setId) => api.post(`/permissions/users/${userId}/permission-sets`, { PermissionSetId: setId });
export const unassignPermissionSetFromUser = (userId, setId) => api.delete(`/permissions/users/${userId}/permission-sets/${setId}`);
export const assignPermissionToUser = (userId, permissionId) => api.post(`/permissions/users/${userId}/permissions`, { PermissionId: permissionId });
export const unassignPermissionFromUser = (userId, permissionId) => api.delete(`/permissions/users/${userId}/permissions/${permissionId}`);

export default api;
