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

        return await _context.ExpenseClaims
            .Include(e => e.Employee)
            .Include(e => e.Project)
            .Where(e => e.EmployeeId == currentUserId)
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
