using Application.DTOs;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using WebAPI.Filters;

namespace WebAPI.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ExpensesController : ControllerBase
{
    private readonly IExpenseService _expenseService;
    private readonly ILogger<ExpensesController> _logger;

    public ExpensesController(IExpenseService expenseService, ILogger<ExpensesController> logger)
    {
        _expenseService = expenseService;
        _logger = logger;
    }

    [HttpGet]
    [PermissionAuthorize("/api/expenses", "GET")]
    public async Task<IActionResult> GetAll()
    {
        try
        {
            var role = User.FindFirst("role")?.Value 
                ?? User.FindFirst("http://schemas.microsoft.com/ws/2008/06/identity/claims/role")?.Value
                ?? User.FindFirst(ClaimTypes.Role)?.Value ?? string.Empty;

            var userId = User.FindFirst("uid")?.Value 
                ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? string.Empty;

            var employeeId = User.FindFirst("employeeId")?.Value ?? userId;

            var claims = await _expenseService.GetAllAsync(role, employeeId);
            return Ok(claims);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving expense claims");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpGet("employee/{employeeId}")]
    //[PermissionAuthorize("/api/expenses/employee/{employeeId}", "GET")]
    public async Task<IActionResult> GetByEmployee(string employeeId)
    {
        try
        {
            var claims = await _expenseService.GetByEmployeeAsync(employeeId);
            return Ok(claims);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving expense claims for employee {EmployeeId}", employeeId);
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpPost]
    [PermissionAuthorize("/api/expenses", "POST")]
    public async Task<IActionResult> Create([FromBody] ExpenseClaimDto dto)
    {
        try
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var created = await _expenseService.CreateAsync(dto);
            return Ok(created);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating expense claim");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpPut("{id}")]
    [PermissionAuthorize("/api/expenses/{id}", "PUT")]
    public async Task<IActionResult> Update(int id, [FromBody] ExpenseClaimDto dto)
    {
        try
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var updated = await _expenseService.UpdateAsync(id, dto);
            return Ok(updated);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating expense claim ID {Id}", id);
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpPut("{id}/status")]
    [PermissionAuthorize("/api/expenses/{id}/status", "PUT")]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateExpenseStatusDto dto)
    {
        try
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "system";
            var updated = await _expenseService.UpdateStatusAsync(id, dto, userId);
            return Ok(updated);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating expense claim status for ID {Id}", id);
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize("/api/expenses/{id}", "DELETE")]
    public async Task<IActionResult> Delete(int id)
    {
        try
        {
            await _expenseService.DeleteAsync(id);
            return Ok(new { message = "Expense claim deleted successfully." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting expense claim {Id}", id);
            return StatusCode(500, new { message = ex.Message });
        }
    }
}
