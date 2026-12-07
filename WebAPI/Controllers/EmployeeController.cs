using Application.DTOs;
using Application.Interfaces;
using AutoMapper;
using Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using WebAPI.Filters;

namespace WebAPI.Controllers
{
    [ApiController]
    [Route("api/employee")]
    [Route("api/employees")]
    [Authorize]
    public class EmployeesController : ControllerBase
    {
        private readonly IEmployeeService _employeeService;
        private readonly IProjectService _projectService;
        private readonly IAllocationService _allocationService;
        private readonly IMapper _mapper;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly ILogger<EmployeesController> _logger;

        private readonly ILeaveRecordService _leaveRecordService;

        public EmployeesController(
            IEmployeeService employeeService,
            IProjectService projectService,
            IAllocationService allocationService,
            ILeaveRecordService leaveRecordService,
            IMapper mapper,
            UserManager<ApplicationUser> userManager,
            ILogger<EmployeesController> logger)
        {
            _employeeService = employeeService;
            _allocationService = allocationService;
            _projectService = projectService;
            _leaveRecordService = leaveRecordService;
            _mapper = mapper;
            _userManager = userManager;
            _logger = logger;
        }

        // ---------------- CRUD endpoints ----------------

        [HttpGet("{id}")]
        [PermissionAuthorize("/api/employees/{id}", "GET")]
        public async Task<ActionResult<EmployeeDto>> GetById(string id)
        {
            try
            {
                _logger.LogInformation("Getting employee by ID: {EmployeeId}", id);
                var employee = await _employeeService.GetByIdAsync(id);
                if (employee == null)
                {
                    _logger.LogWarning("Employee not found: {EmployeeId}", id);
                    return NotFound(new { Message = "Employee not found" });
                }

                var dto = _mapper.Map<EmployeeDto>(employee);
                // Fetch roles from Identity
                var user = await _userManager.FindByIdAsync(employee.UserId ?? "");
                if (user != null)
                {
                    dto.Roles = (await _userManager.GetRolesAsync(user)).ToList();
                }
                return Ok(dto);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting employee by ID: {EmployeeId}", id);
                return StatusCode(500, new { Message = "An error occurred while retrieving the employee" });
            }
        }

        [HttpGet]
        [PermissionAuthorize("/api/employees", "GET")]
        public async Task<ActionResult<IEnumerable<EmployeeDto>>> GetAll()
        {
            try
            {
                _logger.LogInformation("Getting all employees");
                
                // Get current user's role from token
                var currentUserRole = User.FindFirst("role")?.Value 
                    ?? User.FindFirst("http://schemas.microsoft.com/ws/2008/06/identity/claims/role")?.Value
                    ?? User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;
                
                var employees = await _employeeService.GetAllAsync(currentUserRole);
                var dtos = _mapper.Map<IEnumerable<EmployeeDto>>(employees);
                
                // Fetch roles for each employee from Identity
                foreach (var dto in dtos)
                {
                    var employee = employees.FirstOrDefault(e => e.Id == dto.Id);
                    if (employee != null)
                    {
                        dto.UserId = employee.UserId;
                        var user = await _userManager.FindByIdAsync(employee.UserId ?? "");
                        if (user != null)
                        {
                            dto.Roles = (await _userManager.GetRolesAsync(user)).ToList();
                        }
                    }
                }
                return Ok(dtos);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting all employees");
                return StatusCode(500, new { Message = "An error occurred while retrieving employees" });
            }
        }

        [HttpPost("bulk")]
        [PermissionAuthorize("/api/employees/bulk", "POST")]
        public async Task<IActionResult> CreateBulk([FromBody] List<EmployeeDto> employeeDtos)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var createdEmployees = new List<EmployeeDto>();

            // Load all existing employee codes and calculate next sequence to guarantee uniqueness
            var allEmployees = await _employeeService.GetAllAsync();
            var usedCodes = new HashSet<string>(
                allEmployees.Where(e => !string.IsNullOrWhiteSpace(e.EmpCode)).Select(e => e.EmpCode!.Trim().ToUpper()),
                StringComparer.OrdinalIgnoreCase
            );

            int nextSeq = 1000;
            foreach (var code in usedCodes)
            {
                var match = System.Text.RegularExpressions.Regex.Match(code, @"\d+");
                if (match.Success && int.TryParse(match.Value, out int val) && val >= nextSeq)
                {
                    nextSeq = val + 1;
                }
            }

            foreach(var employeeDto in employeeDtos)
            {
                if (string.IsNullOrWhiteSpace(employeeDto.Email))
                    continue;

                // Check if user already exists
                var existingUser = await _userManager.FindByEmailAsync(employeeDto.Email.Trim());
                if (existingUser != null)
                {
                    _logger.LogWarning("Skipping bulk upload for existing email: {Email}", employeeDto.Email);
                    continue;
                }

                var user = new ApplicationUser
                {
                    UserName = employeeDto.Email.Trim(),
                    Email = employeeDto.Email.Trim(),
                    FullName = employeeDto.Name,
                    EmailConfirmed = true
                };

                var result = await _userManager.CreateAsync(user, "TempPass123!");
                if (!result.Succeeded)
                {
                    _logger.LogWarning("Failed to create Identity user for {Email}: {Errors}", employeeDto.Email, string.Join(", ", result.Errors.Select(e => e.Description)));
                    continue; // skip failed
                }

                await _userManager.AddToRoleAsync(user, "L4");

                // Determine unique EmpCode
                string empCode;
                if (!string.IsNullOrWhiteSpace(employeeDto.EmpCode))
                {
                    var requested = employeeDto.EmpCode.Trim().ToUpper();
                    if (!usedCodes.Contains(requested))
                    {
                        empCode = requested;
                    }
                    else
                    {
                        int suffix = 1;
                        while (usedCodes.Contains($"{requested}-{suffix}"))
                        {
                            suffix++;
                        }
                        empCode = $"{requested}-{suffix}";
                    }
                }
                else
                {
                    while (usedCodes.Contains($"EMP-{nextSeq:D4}"))
                    {
                        nextSeq++;
                    }
                    empCode = $"EMP-{nextSeq:D4}";
                    nextSeq++;
                }
                usedCodes.Add(empCode);

                var empEntity = new Employee
                {
                    Id = Guid.NewGuid().ToString(),
                    EmpCode = empCode,
                    Name = employeeDto.Name,
                    Email = employeeDto.Email.Trim(),
                    Department = employeeDto.Department ?? "",
                    Status = "Active",
                    UserId = user.Id
                };

                try
                {
                    await _employeeService.AddAsync(empEntity);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to insert employee record for {Email}, rolling back Identity user", employeeDto.Email);
                    await _userManager.DeleteAsync(user);
                    continue;
                }

                try
                {
                    await _leaveRecordService.InitializeEmployeeLeaveBalancesAsync(empEntity.Id, DateTime.UtcNow.Year);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Failed to initialize default leave balances for bulk employee {EmployeeId}", empEntity.Id);
                }

                employeeDto.Id = empEntity.Id;
                employeeDto.EmpCode = empCode;
                createdEmployees.Add(employeeDto);
            }

            return Ok(createdEmployees);
        }


        [HttpPost]
        [PermissionAuthorize("/api/employees", "POST")]
        public async Task<IActionResult> Create([FromBody] EmployeeDto dto)
        {
            try
            {
                _logger.LogInformation("Creating new employee: {Email}", dto.Email);
                
                // Validate input
                if (string.IsNullOrWhiteSpace(dto.Email))
                {
                    return BadRequest(new { Message = "Email is required" });
                }

                if (!string.IsNullOrWhiteSpace(dto.EmpCode))
                {
                    var existingEmployees = await _employeeService.GetAllAsync();
                    if (existingEmployees.Any(e => e.EmpCode?.Trim().ToLower() == dto.EmpCode.Trim().ToLower()))
                    {
                        return BadRequest(new { Message = $"Employee Code '{dto.EmpCode}' already exists." });
                    }
                }

                // Check if email already exists as Identity user
                var existingUser = await _userManager.FindByEmailAsync(dto.Email);
                if (existingUser != null)
                {
                    _logger.LogWarning("Attempt to create employee with existing email: {Email}", dto.Email);
                    return BadRequest(new { Message = "A user with this email already exists." });
                }

                // Create Identity user with a default password (should be changed on first login)
                var userName = dto.Email; // Use email as username
                var defaultPassword = "TempPass123!"; // Temporary password
                
                var user = new ApplicationUser
                {
                    UserName = userName,
                    Email = dto.Email,
                    EmailConfirmed = true,
                    FullName = dto.Name
                };

                var createResult = await _userManager.CreateAsync(user, defaultPassword);
                if (!createResult.Succeeded)
                {
                    _logger.LogError("Failed to create Identity user: {Errors}", string.Join(", ", createResult.Errors.Select(e => e.Description)));
                    return BadRequest(new { Message = "Failed to create user", Errors = createResult.Errors });
                }

                // Assign Employee role by default
                var roleResult = await _userManager.AddToRoleAsync(user, "L4");
                if (!roleResult.Succeeded)
                {
                    // Cleanup user if role assignment fails
                    await _userManager.DeleteAsync(user);
                    _logger.LogError("Failed to assign role to user: {Errors}", string.Join(", ", roleResult.Errors.Select(e => e.Description)));
                    return BadRequest(new { Message = "Failed to assign role", Errors = roleResult.Errors });
                }

                string empCode;
                if (!string.IsNullOrWhiteSpace(dto.EmpCode))
                {
                    empCode = dto.EmpCode.Trim().ToUpper();
                }
                else
                {
                    var allEmployees = await _employeeService.GetAllAsync();
                    var usedCodes = new HashSet<string>(
                        allEmployees.Where(e => !string.IsNullOrWhiteSpace(e.EmpCode)).Select(e => e.EmpCode!.Trim().ToUpper()),
                        StringComparer.OrdinalIgnoreCase
                    );
                    int nextSeq = 1000;
                    foreach (var code in usedCodes)
                    {
                        var match = System.Text.RegularExpressions.Regex.Match(code, @"\d+");
                        if (match.Success && int.TryParse(match.Value, out int val) && val >= nextSeq)
                        {
                            nextSeq = val + 1;
                        }
                    }
                    while (usedCodes.Contains($"EMP-{nextSeq:D4}"))
                    {
                        nextSeq++;
                    }
                    empCode = $"EMP-{nextSeq:D4}";
                }

                // Create Employee record linked to Identity user
                var employee = new Employee
                {
                    Id = Guid.NewGuid().ToString(),
                    EmpCode = empCode,
                    Name = dto.Name,
                    Email = dto.Email,
                    Department = dto.Department,
                    Status = dto.Status,
                    UserId = user.Id,
                    ProfileId = dto.ProfileId,
                    ReportingManagerId = string.IsNullOrEmpty(dto.ReportingManagerId) ? null : dto.ReportingManagerId
                };

                try
                {
                    await _employeeService.AddAsync(employee);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to insert employee record for {Email}, rolling back Identity user", dto.Email);
                    await _userManager.DeleteAsync(user);
                    throw;
                }

                // Auto-initialize default leave balances for current year
                try
                {
                    await _leaveRecordService.InitializeEmployeeLeaveBalancesAsync(employee.Id, DateTime.UtcNow.Year);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Failed to initialize default leave balances for new employee {EmployeeId}", employee.Id);
                }

                if (dto.ProfileId.HasValue)
                {
                    user.ProfileId = dto.ProfileId;
                    await _userManager.UpdateAsync(user);
                }
                _logger.LogInformation("Employee created successfully: {EmployeeId}", employee.Id);

                return CreatedAtAction(nameof(GetById), new { id = employee.Id }, new
                {
                    EmployeeId = employee.Id,
                    UserId = user.Id,
                    Message = "Employee created with Identity user. Default password: TempPass123!"
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating employee: {Email}", dto.Email);
                return StatusCode(500, new { Message = "An error occurred while creating the employee", ex});
            }
        }

        [HttpPut("{id}")]
        [PermissionAuthorize("/api/employees/{id}", "PUT")]
        public async Task<IActionResult> Update(string id, [FromBody] EmployeeDto dto)
        {
            try
            {
                _logger.LogInformation("Updating employee: {EmployeeId}", id);
                var existingEmployee = await _employeeService.GetByIdAsync(id);
                if (existingEmployee == null)
                {
                    _logger.LogWarning("Employee not found for update: {EmployeeId}", id);
                    return NotFound(new { Message = "Employee not found" });
                }

                if (!string.IsNullOrWhiteSpace(dto.EmpCode))
                {
                    var allEmps = await _employeeService.GetAllAsync();
                    if (allEmps.Any(e => e.Id != id && e.EmpCode?.Trim().ToLower() == dto.EmpCode.Trim().ToLower()))
                    {
                        return BadRequest(new { Message = $"Employee Code '{dto.EmpCode}' already exists." });
                    }
                }

                // Update only allowed fields (not Role, not UserId)
                existingEmployee.EmpCode = dto.EmpCode;
                existingEmployee.Name = dto.Name;
                existingEmployee.Email = dto.Email;
                existingEmployee.Status = dto.Status;
                existingEmployee.Department = dto.Department;
                existingEmployee.ProfileId = dto.ProfileId;
                existingEmployee.ReportingManagerId = string.IsNullOrEmpty(dto.ReportingManagerId) ? null : dto.ReportingManagerId;

                await _employeeService.UpdateAsync(existingEmployee);

                if (!string.IsNullOrEmpty(existingEmployee.UserId))
                {
                    var user = await _userManager.FindByIdAsync(existingEmployee.UserId);
                    if (user != null)
                    {
                        user.ProfileId = dto.ProfileId;
                        user.FullName = dto.Name;
                        await _userManager.UpdateAsync(user);
                    }
                }
                _logger.LogInformation("Employee updated successfully: {EmployeeId}", id);
                return Ok(new { Message = "Employee updated successfully!" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating employee: {EmployeeId}", id);
                return StatusCode(StatusCodes.Status500InternalServerError, new { message = ex.Message }); 
            }
        }

        [HttpDelete("{id}")]
        [PermissionAuthorize("/api/employees/{id}", "DELETE")]
        public async Task<IActionResult> Delete(string id)
        {
            try
            {
                _logger.LogInformation("Deleting employee: {EmployeeId}", id);
                await _employeeService.DeleteAsync(id);
                _logger.LogInformation("Employee deleted successfully: {EmployeeId}", id);
                return Ok(new { Message = "Employee deleted successfully!" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting employee: {EmployeeId}", id);
                return StatusCode(500, new { Message = "An error occurred while deleting the employee" });
            }
        }

        // ---------------- Role Management endpoints (Admin only) ----------------

        [Authorize]
        [HttpGet("{id}/roles")]
        public async Task<ActionResult<List<string>>> GetRoles(string id)
        {
            try
            {
                _logger.LogInformation("Getting roles for employee: {EmployeeId}", id);
                var employee = await _employeeService.GetByIdAsync(id);
                if (employee == null) return NotFound(new { Message = "Employee not found" });

                var user = await _userManager.FindByIdAsync(employee.UserId ?? "");
                if (user == null) return NotFound(new { Message = "Identity user not found" });

                var roles = await _userManager.GetRolesAsync(user);
                return Ok(roles.ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting roles for employee: {EmployeeId}", id);
                return StatusCode(500, new { Message = "An error occurred while retrieving roles" });
            }
        }

        [Authorize(Roles = "Admin,L1")]
        [HttpPut("{id}/roles")]
        public async Task<IActionResult> AssignRole(string id, [FromBody] AssignRoleRequestDto request)
        {
            try
            {
                _logger.LogInformation("Assigning role to employee: {EmployeeId}, Role: {Role}", id, request.Role);
                var employee = await _employeeService.GetByIdAsync(id);
                if (employee == null) return NotFound(new { Message = "Employee not found" });

                var user = await _userManager.FindByIdAsync(employee.UserId ?? "");
                if (user == null) return NotFound(new { Message = "Identity user not found" });

                var allowedRoles = new[] { "L1", "L2", "L3", "L4" };
                var role = request.Role;

                if (!allowedRoles.Contains(role, StringComparer.OrdinalIgnoreCase))
                    return BadRequest(new { Message = "Invalid role. Allowed:  L1, L2, L3, L4" });

                // Find the correct case
                role = allowedRoles.First(r => r.Equals(role, StringComparison.OrdinalIgnoreCase));

                // Remove existing roles from allowed set
                var currentRoles = await _userManager.GetRolesAsync(user);
                var rolesToRemove = currentRoles.Where(r => allowedRoles.Contains(r, StringComparer.OrdinalIgnoreCase));
                if (rolesToRemove.Any())
                {
                    var removeResult = await _userManager.RemoveFromRolesAsync(user, rolesToRemove);
                    if (!removeResult.Succeeded)
                        return BadRequest(new { Message = "Failed to remove existing roles", Errors = removeResult.Errors });
                }

                // Add new role
                var addResult = await _userManager.AddToRoleAsync(user, role);
                if (!addResult.Succeeded)
                    return BadRequest(new { Message = "Failed to assign role", Errors = addResult.Errors });

                _logger.LogInformation("Role assigned successfully: {EmployeeId}, Role: {Role}", id, role);
                return Ok(new { Message = $"Role '{role}' assigned successfully.", Role = role });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error assigning role to employee: {EmployeeId}", id);
                return StatusCode(500, new { Message = "An error occurred while assigning the role" });
            }
        }

        // Admin: Reset employee password
        [Authorize(Roles = "Admin,L1")]
        [HttpPost("{id}/reset-password")]
        public async Task<IActionResult> ResetPassword(string id, [FromBody] ResetPasswordDto? dto)
        {
            try
            {
                _logger.LogInformation("Resetting password for employee: {EmployeeId}", id);
                var newPassword = dto?.NewPassword;
                if (string.IsNullOrWhiteSpace(newPassword))
                {
                    return BadRequest(new { Message = "New password is required." });
                }

                var employee = await _employeeService.GetByIdAsync(id);
                ApplicationUser? user = null;

                if (employee != null)
                {
                    if (!string.IsNullOrEmpty(employee.UserId))
                    {
                        user = await _userManager.FindByIdAsync(employee.UserId);
                    }

                    if (user == null && !string.IsNullOrEmpty(employee.Email))
                    {
                        user = await _userManager.FindByEmailAsync(employee.Email);
                        if (user != null)
                        {
                            employee.UserId = user.Id;
                            await _employeeService.UpdateAsync(employee);
                        }
                    }
                }
                else
                {
                    user = await _userManager.FindByIdAsync(id) ?? await _userManager.FindByEmailAsync(id);
                }

                if (user == null)
                {
                    return NotFound(new { Message = "User account not found for this employee." });
                }

                var token = await _userManager.GeneratePasswordResetTokenAsync(user);
                var result = await _userManager.ResetPasswordAsync(user, token, newPassword);
                
                if (!result.Succeeded)
                {
                    var errors = string.Join("; ", result.Errors.Select(e => e.Description));
                    return BadRequest(new { Message = $"Failed to reset password: {errors}", Errors = result.Errors });
                }

                _logger.LogInformation("Password reset successfully for employee: {EmployeeId}", id);
                return Ok(new { Message = "Password reset successfully." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error resetting password for employee: {EmployeeId}", id);
                return StatusCode(500, new { Message = "An error occurred while resetting the password" });
            }
        }
    }
}