using Application.DTOs;
using Application.Interfaces;
using Application.Services;
using AutoMapper;
using Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using WebAPI.Filters;

namespace WebAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class TimesheetsController : ControllerBase
    {
        private readonly ITimesheetService _timesheetService;
        private readonly IMapper _mapper;
        private readonly ILogger<TimesheetsController> _logger;

        public TimesheetsController(ITimesheetService timesheetService, IMapper mapper, ILogger<TimesheetsController> logger)
        {
            _timesheetService = timesheetService;
            _mapper = mapper;
            _logger = logger;
        }

// GET: api/Timesheet
        [HttpGet()]
        [PermissionAuthorize("/api/timesheets", "GET")]
        public async Task<ActionResult<IEnumerable<TimesheetDto>>> GetAll()
        {
            try
            {
                _logger.LogInformation("Getting all timesheets");
                
                var currentUserRole = User.FindFirst("role")?.Value 
                    ?? User.FindFirst("http://schemas.microsoft.com/ws/2008/06/identity/claims/role")?.Value
                    ?? User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;
                
                var isSystemAdmin = User.FindFirst("isSystemAdmin")?.Value?.ToLower() == "true";
                var currentEmployeeId = User.FindFirst("employeeId")?.Value ?? "";
                
                var timesheets = await _timesheetService.GetAllAsync(currentUserRole ?? "", currentEmployeeId, isSystemAdmin);
                return Ok(_mapper.Map<IEnumerable<TimesheetDto>>(timesheets));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting all timesheets");
                return StatusCode(500, new { Message = "An error occurred while retrieving timesheets" });
            }
        }

        // GET: api/timesheets/employee/{employeeId}
        [HttpGet("employee/{employeeId}")]
        public async Task<ActionResult<IEnumerable<TimesheetDto>>> GetByEmployee(string employeeId)
        {
            try
            {
                _logger.LogInformation("Getting timesheets for employee: {EmployeeId}", employeeId);
                var timesheets = await _timesheetService.GetByEmployeeAsync(employeeId);
                return Ok(_mapper.Map<IEnumerable<TimesheetDto>>(timesheets));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting timesheets for employee: {EmployeeId}", employeeId);
                return StatusCode(500, new { Message = "An error occurred while retrieving timesheets" });
            }
        }

        // GET: api/timesheets/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<TimesheetDto>> GetById(int id)
        {
            try
            {
                _logger.LogInformation("Getting timesheet by ID: {TimesheetId}", id);
                var timesheet = await _timesheetService.GetByIdAsync(id);
                if (timesheet == null)
                {
                    _logger.LogWarning("Timesheet not found: {TimesheetId}", id);
                    return NotFound(new { Message = "Timesheet not found" });
                }

                return Ok(MapToDto(timesheet));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting timesheet by ID: {TimesheetId}", id);
                return StatusCode(500, new { Message = "An error occurred while retrieving the timesheet" });
            }
        }

        // POST: api/timesheets
        [HttpPost]
        [PermissionAuthorize("/api/timesheets", "POST")]
        public async Task<IActionResult> Create([FromBody] TimesheetDto dto)
        {
            try
            {
                _logger.LogInformation("Creating new timesheet for employee: {EmployeeId}", dto.EmployeeId);
                var entity = MapToEntity(dto);
                await _timesheetService.AddAsync(entity);
                _logger.LogInformation("Timesheet created successfully: {TimesheetId}", entity.TimesheetId);
                return CreatedAtAction(nameof(GetById), new { id = entity.TimesheetId }, dto);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating timesheet for employee: {EmployeeId}", dto.EmployeeId);
                return StatusCode(500, new { Message = "An error occurred while creating the timesheet" });
            }
        }

        // PUT: api/timesheets/{id}
        [HttpPut("{id}")]
        [PermissionAuthorize("/api/timesheets/{id}", "PUT")]
        public async Task<IActionResult> Update(int id, [FromBody] TimesheetDto dto)
        {
            try
            {
                _logger.LogInformation("Updating timesheet: {TimesheetId}", id);
                if (id != dto.TimesheetId) return BadRequest(new { Message = "ID mismatch" });

                var entity = MapToEntity(dto);
                await _timesheetService.UpdateAsync(entity);
                _logger.LogInformation("Timesheet updated successfully: {TimesheetId}", id);
                return Ok(new { Message = "Timesheet Updated successfully!" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating timesheet: {TimesheetId}", id);
                return StatusCode(500, new { Message = "An error occurred while updating the timesheet" });
            }
        }

        // PUT: api/timesheets/cancel/{id}
        [HttpPut("cancel/{id}")]
        public async Task<IActionResult> Cancel(int id)
        {
            try
            {
                _logger.LogInformation("Cancelling timesheet: {TimesheetId}", id);
                var timesheet = await _timesheetService.GetByIdAsync(id);
                if (timesheet == null)
                {
                    return NotFound(new { Message = "Timesheet not found." });
                }

                if (!string.Equals(timesheet.ApprovalStatus, "Pending", StringComparison.OrdinalIgnoreCase))
                {
                    return BadRequest(new { Message = "Only pending timesheets can be cancelled." });
                }

                timesheet.ApprovalStatus = "Cancelled";
                await _timesheetService.UpdateAsync(timesheet);
                _logger.LogInformation("Timesheet cancelled successfully: {TimesheetId}", id);
                return Ok(new { Message = "Timesheet cancelled successfully!" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error cancelling timesheet: {TimesheetId}", id);
                return StatusCode(500, new { Message = "An error occurred while cancelling the timesheet" });
            }
        }

        // DELETE: api/timesheets/{id}

        [HttpDelete("{id}")]
        [PermissionAuthorize("/api/timesheets/{id}", "DELETE")]
        public async Task<IActionResult> Delete(int id)
        {
            try
            {
                _logger.LogInformation("Deleting timesheet: {TimesheetId}", id);
                await _timesheetService.DeleteAsync(id);
                _logger.LogInformation("Timesheet deleted successfully: {TimesheetId}", id);
                return Ok(new { Message = "Timesheet deleted successfully!" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting timesheet: {TimesheetId}", id);
                return StatusCode(500, new { Message = "An error occurred while deleting the timesheet" });
            }
        }

        // PUT: api/timesheets/approve/{id}
        [HttpPut("approve/{id}")]
        [PermissionAuthorize("/api/timesheets/approve/{id}", "PUT")]
        [Authorize]
        public async Task<IActionResult> Approve(int id, [FromBody] ApproveTimesheetDto? dto = null)
        {
            try
            {
                string status = !string.IsNullOrEmpty(dto?.ApprovalStatus) ? dto.ApprovalStatus : "Approved";
                
                // If approvalStatus was passed in approverName position or vice versa, normalize it
                if (status.Equals("Manager", StringComparison.OrdinalIgnoreCase) || 
                    status.Equals("Admin", StringComparison.OrdinalIgnoreCase) || 
                    status.Contains(" ") || 
                    (!status.Equals("Approved", StringComparison.OrdinalIgnoreCase) && !status.Equals("Rejected", StringComparison.OrdinalIgnoreCase) && !status.Equals("Pending", StringComparison.OrdinalIgnoreCase)))
                {
                    // Looks like approverName was passed as the first arg or status is invalid
                    dto = dto ?? new ApproveTimesheetDto();
                    if (string.IsNullOrEmpty(dto.ApproverName)) dto.ApproverName = status;
                    status = "Approved";
                }

                string approverName = !string.IsNullOrEmpty(dto?.ApproverName) 
                    ? dto.ApproverName 
                    : (User.FindFirst(System.Security.Claims.ClaimTypes.Name)?.Value 
                        ?? User.FindFirst("name")?.Value 
                        ?? User.FindFirst("unique_name")?.Value 
                        ?? "Manager");

                string comments = dto?.Comments ?? "";

                _logger.LogInformation("Approving/rejecting timesheet: {TimesheetId}, Status: {Status}, Approver: {Approver}", id, status, approverName);
                var timesheet = await _timesheetService.GetByIdAsync(id);
                if (timesheet == null) 
                {
                    _logger.LogWarning("Timesheet not found for approval: {TimesheetId}", id);
                    return NotFound(new { Message = "Timesheet not found." });
                }

                timesheet.Approvals ??= new List<Approval>();
                timesheet.ApprovalStatus = status; 
                timesheet.IsApproved = status.Equals("Approved", StringComparison.OrdinalIgnoreCase);
                
                timesheet.Approvals.Add(new Approval
                {
                    TimesheetId = id,
                    ApprovedBy = approverName,
                    ApprovalDate = DateTime.UtcNow,
                    ApprovalType = "Manual",
                    Description = comments
                });
                
                await _timesheetService.UpdateAsync(timesheet);
                _logger.LogInformation("Timesheet {Status} successfully: {TimesheetId}", status, id);
                return Ok(new { Message = $"Timesheet {status.ToLower()} successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error approving/rejecting timesheet: {TimesheetId}", id);
                return StatusCode(500, new { Message = ex.Message ?? "An error occurred while processing the approval" });
            }
        }

        // POST: api/timesheets/draft
        [HttpPost("draft")]
        public async Task<IActionResult> SaveDraft([FromBody] BatchTimesheetDto dto)
        {
            try
            {
                _logger.LogInformation("Saving draft timesheet for employee: {EmployeeId}, week: {WeekStart}", dto.EmployeeId, dto.WeekStartDate);

                // Remove existing drafts for this employee, project, and week first to update cleanly
                var existing = await _timesheetService.GetByEmployeeAndWeekAsync(dto.EmployeeId, dto.WeekStartDate);
                foreach (var ex in existing.Where(t => t.ApprovalStatus == "Draft" && t.ProjectId == dto.ProjectId))
                {
                    await _timesheetService.DeleteAsync(ex.TimesheetId);
                }

                var savedTimesheets = new List<Timesheet>();

                foreach (var entry in dto.DailyEntries)
                {
                    if (entry.Hours <= 0 && string.IsNullOrWhiteSpace(entry.Description)) continue;

                    var timesheet = new Timesheet
                    {
                        EmployeeId = dto.EmployeeId,
                        ProjectId = dto.ProjectId,
                        Date = entry.Date,
                        HoursWorked = entry.Hours,
                        SubmissionType = "Weekly",
                        ApprovalStatus = "Draft",
                        WeekStartDate = dto.WeekStartDate,
                        WeekEndDate = dto.WeekStartDate.AddDays(6),
                        Entries = new List<TimesheetEntry>
                        {
                            new TimesheetEntry
                            {
                                Date = entry.Date,
                                Hours = entry.Hours,
                                Description = entry.Description
                            }
                        }
                    };

                    await _timesheetService.AddAsync(timesheet);
                    savedTimesheets.Add(timesheet);
                }

                return Ok(new { Message = "Draft saved successfully", Timesheets = _mapper.Map<List<TimesheetDto>>(savedTimesheets) });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error saving draft timesheet for employee: {EmployeeId}", dto.EmployeeId);
                return StatusCode(500, new { Message = "An error occurred while saving the draft timesheet" });
            }
        }


        // POST: api/timesheets/batch
        [HttpPost("batch")]
        public async Task<IActionResult> CreateBatch([FromBody] BatchTimesheetDto dto)
        {
            try
            {
                _logger.LogInformation("Creating/Submitting batch timesheet for employee: {EmployeeId}, week: {WeekStart}", dto.EmployeeId, dto.WeekStartDate);
                
                var createdOrUpdatedTimesheets = new List<Timesheet>();

                var existingTs = await _timesheetService.GetByEmployeeAsync(dto.EmployeeId);
                var existingDrafts = existingTs.Where(t => t.ApprovalStatus == "Draft" && t.ProjectId == dto.ProjectId && (formatDate(t.WeekStartDate) == formatDate(dto.WeekStartDate) || t.WeekStartDate.Date == dto.WeekStartDate.Date)).ToList();

                foreach (var entry in dto.DailyEntries)
                {
                    if (entry.Hours <= 0) continue; // skip empty days

                    // Check if a draft already exists for this exact date and project
                    var matchingDraft = existingDrafts.FirstOrDefault(d => formatDate(d.Date) == formatDate(entry.Date));

                    if (matchingDraft != null)
                    {
                        // Update existing draft record to Pending status and update hours/description
                        matchingDraft.ApprovalStatus = "Pending";
                        matchingDraft.HoursWorked = entry.Hours;
                        if (matchingDraft.Entries != null && matchingDraft.Entries.Any())
                        {
                            var firstEntry = matchingDraft.Entries.First();
                            firstEntry.Hours = entry.Hours;
                            firstEntry.Description = entry.Description;
                        }
                        else
                        {
                            matchingDraft.Entries = new List<TimesheetEntry>
                            {
                                new TimesheetEntry
                                {
                                    Date = entry.Date,
                                    Hours = entry.Hours,
                                    Description = entry.Description
                                }
                            };
                        }

                        await _timesheetService.UpdateAsync(matchingDraft);
                        createdOrUpdatedTimesheets.Add(matchingDraft);
                    }
                    else
                    {
                        // Create new record if no draft existed for that specific day
                        var timesheet = new Timesheet
                        {
                            EmployeeId = dto.EmployeeId,
                            ProjectId = dto.ProjectId,
                            Date = entry.Date,
                            HoursWorked = entry.Hours,
                            SubmissionType = "Weekly",
                            ApprovalStatus = "Pending",
                            WeekStartDate = dto.WeekStartDate,
                            WeekEndDate = dto.WeekStartDate.AddDays(6),
                            Entries = new List<TimesheetEntry>
                            {
                                new TimesheetEntry
                                {
                                    Date = entry.Date,
                                    Hours = entry.Hours,
                                    Description = entry.Description
                                }
                            }
                        };

                        await _timesheetService.AddAsync(timesheet);
                        createdOrUpdatedTimesheets.Add(timesheet);
                    }
                }

                // Clean up any remaining drafts for days in this week that were cleared out (hours set to 0)
                var submittedDates = dto.DailyEntries.Where(e => e.Hours > 0).Select(e => formatDate(e.Date)).ToHashSet();
                foreach (var draft in existingDrafts)
                {
                    if (!submittedDates.Contains(formatDate(draft.Date)))
                    {
                        await _timesheetService.DeleteAsync(draft.TimesheetId);
                    }
                }

                _logger.LogInformation("Batch timesheet submitted successfully: {Count} entries", createdOrUpdatedTimesheets.Count);
                return Ok(new { Message = $"Timesheet submitted successfully with {createdOrUpdatedTimesheets.Count} days", Timesheets = _mapper.Map<List<TimesheetDto>>(createdOrUpdatedTimesheets) });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating batch timesheet for employee: {EmployeeId}", dto.EmployeeId);
                return StatusCode(500, new { Message = "An error occurred while creating the batch timesheet" });
            }
        }

        private string formatDate(DateTime dt) => dt.ToString("yyyy-MM-dd");

        // Helper mapping methods
        private TimesheetDto MapToDto(Timesheet entity) =>
            new TimesheetDto
            {
                TimesheetId = entity.TimesheetId,
                EmployeeId = entity.EmployeeId,
                ProjectId = entity.ProjectId,
                Date = entity.Date,
                HoursWorked = entity.HoursWorked,
                SubmissionType = entity.SubmissionType,
                ApprovalStatus = entity.ApprovalStatus,
                WeekStartDate = entity.WeekStartDate,
                WeekEndDate = entity.WeekEndDate,
                Employee = entity.Employee != null ? new EmployeeDto
                {
                    Id = entity.Employee.Id,
                    Name = entity.Employee.Name,
                    Email = entity.Employee.Email,
                    Department = entity.Employee.Department,
                    Status = entity.Employee.Status
                } : null,
                Project = entity.Project != null ? new ProjectDto
                {
                    ProjectId = entity.Project.ProjectId,
                    ProjectName = entity.Project.ProjectName,
                    ClientId = entity.Project.ClientId,
                    BusinessUnitId = entity.Project.BusinessUnitId,
                    StartDate = entity.Project.StartDate,
                    EndDate = entity.Project.EndDate
                } : null,
                Entries = entity.Entries?.Select(e => new TimesheetEntryDto
                {
                    Id = e.Id,
                    TimesheetId = e.TimesheetId,
                    Date = e.Date,
                    Hours = e.Hours,
                    Description = e.Description
                }).ToList() ?? new List<TimesheetEntryDto>(),
                Approvals = entity.Approvals?.Select(a => new ApprovalDto
                {
                    ApprovalId = a.ApprovalId,
                    TimesheetId = a.TimesheetId,
                    ApprovedBy = a.ApprovedBy,
                    ApprovalDate = a.ApprovalDate,
                    ApprovalType = a.ApprovalType
                }).ToList() ?? new List<ApprovalDto>()
            };

        private Timesheet MapToEntity(TimesheetDto dto) =>
            new Timesheet
            {
                TimesheetId = dto.TimesheetId,
                EmployeeId = dto.EmployeeId,
                ProjectId = dto.ProjectId,
                Date = dto.Date,
                HoursWorked = dto.HoursWorked,
                SubmissionType = dto.SubmissionType,
                ApprovalStatus = dto.ApprovalStatus,
                WeekStartDate = dto.WeekStartDate,
                WeekEndDate = dto.WeekEndDate,
                Entries = dto.Entries?.Select(e => new TimesheetEntry
                {
                    Id = e.Id,
                    TimesheetId = e.TimesheetId,
                    Date = e.Date,
                    Hours = e.Hours,
                    Description = e.Description
                }).ToList() ?? new List<TimesheetEntry>(),
                Approvals = dto.Approvals?.Select(a => new Approval
                {
                    ApprovalId = a.ApprovalId,
                    TimesheetId = a.TimesheetId,
                    ApprovedBy = a.ApprovedBy,
                    ApprovalDate = a.ApprovalDate,
                    ApprovalType = a.ApprovalType
                }).ToList() ?? new List<Approval>()
            };
    }
}