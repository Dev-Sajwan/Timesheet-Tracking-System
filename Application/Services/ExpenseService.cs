using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;
//using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Application.Services;

public class ExpenseService : IExpenseService
{
    private readonly ITimesheetDbContext _context;
    private readonly ILogger<ExpenseService> _logger;

    public ExpenseService(ITimesheetDbContext context, ILogger<ExpenseService> logger)
    {
        _context = context;
        _logger = logger;
    }

    public async Task<IEnumerable<ExpenseClaim>> GetAllAsync(string currentUserRole, string currentUserId)
    {
        if (currentUserRole == "Admin" || currentUserRole == "L1")
        {
            return await _context.ExpenseClaims
                .Include(e => e.Employee)
                .Include(e => e.Project)
                .OrderByDescending(e => e.Date)
                .ToListAsync();
        }

        // Find employee record by UserId or Id
        var employeeRecord = await _context.Employees
            .Include(e => e.DirectReports)
            .FirstOrDefaultAsync(e => e.Id == currentUserId || e.UserId == currentUserId);

        if (employeeRecord != null)
        {
            var subordinateIds = employeeRecord.DirectReports != null ? employeeRecord.DirectReports.Select(d => d.Id).ToList() : new List<string>();
            subordinateIds.Add(employeeRecord.Id); // Include own claims

            return await _context.ExpenseClaims
                .Include(e => e.Employee)
                .Include(e => e.Project)
                .Where(e => subordinateIds.Contains(e.EmployeeId))
                .OrderByDescending(e => e.Date)
                .ToListAsync();
        }

        // Fallback: return claims submitted by current user (matched by employeeId or userId)
        return await _context.ExpenseClaims
            .Include(e => e.Employee)
            .Include(e => e.Project)
            .Where(e => e.EmployeeId == currentUserId || e.Employee.UserId == currentUserId)
            .OrderByDescending(e => e.Date)
            .ToListAsync();
    }

    public async Task<IEnumerable<ExpenseClaim>> GetByEmployeeAsync(string employeeId)
    {
        return await _context.ExpenseClaims
            .Include(e => e.Employee)
            .Include(e => e.Project)
            .Where(e => e.EmployeeId == employeeId)
            .OrderByDescending(e => e.Date)
            .ToListAsync();
    }

    public async Task<ExpenseClaim?> GetByIdAsync(int id)
    {
        return await _context.ExpenseClaims
            .Include(e => e.Employee)
            .Include(e => e.Project)
            .FirstOrDefaultAsync(e => e.ExpenseClaimId == id);
    }

    public async Task<ExpenseClaim> CreateAsync(ExpenseClaimDto dto)
    {
        var claim = new ExpenseClaim
        {
            EmployeeId = dto.EmployeeId,
            ProjectId = dto.ProjectId,
            Category = dto.Category,
            Amount = dto.Amount,
            Date = dto.Date,
            Description = dto.Description,
            Status = "Pending",
            ReceiptUrl = dto.ReceiptUrl,
            CreatedAt = DateTime.UtcNow
        };

        _context.ExpenseClaims.Add(claim);
        await _context.SaveChangesAsync();
        _logger.LogInformation("Expense claim created with ID {Id} for employee {EmployeeId}", claim.ExpenseClaimId, claim.EmployeeId);
        return claim;
    }

    public async Task<ExpenseClaim> UpdateStatusAsync(int id, UpdateExpenseStatusDto dto, string approverId)
    {
        var claim = await _context.ExpenseClaims.FindAsync(id);
        if (claim == null)
        {
            throw new KeyNotFoundException($"Expense claim with ID {id} not found.");
        }

        claim.Status = dto.Status;
        claim.ApproverComments = dto.Comments;

        await _context.SaveChangesAsync();
        _logger.LogInformation("Expense claim {Id} status updated to {Status} by {ApproverId}", id, dto.Status, approverId);
        return claim;
    }

    public async Task<ExpenseClaim> UpdateAsync(int id, ExpenseClaimDto dto)
    {
        var claim = await _context.ExpenseClaims.FindAsync(id);
        if (claim == null)
        {
            throw new KeyNotFoundException($"Expense claim with ID {id} not found.");
        }

        if (claim.Status != "Pending")
        {
            throw new InvalidOperationException("Expense claim can only be edited while pending approval.");
        }

        claim.ProjectId = dto.ProjectId;
        claim.Category = dto.Category;
        claim.Amount = dto.Amount;
        claim.Date = dto.Date;
        claim.Description = dto.Description;
        if (!string.IsNullOrEmpty(dto.ReceiptUrl))
        {
            claim.ReceiptUrl = dto.ReceiptUrl;
        }

        await _context.SaveChangesAsync();
        _logger.LogInformation("Expense claim {Id} updated", id);
        return claim;
    }

    public async Task DeleteAsync(int id)
    {
        var claim = await _context.ExpenseClaims.FindAsync(id);
        if (claim != null)
        {
            _context.ExpenseClaims.Remove(claim);
            await _context.SaveChangesAsync();
            _logger.LogInformation("Expense claim {Id} deleted", id);
        }
    }
}
