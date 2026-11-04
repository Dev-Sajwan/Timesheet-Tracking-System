using Application.DTOs;
using Domain.Entities;

namespace Application.Interfaces;

public interface IExpenseService
{
    Task<IEnumerable<ExpenseClaim>> GetAllAsync(string currentUserRole, string currentUserId);
    Task<IEnumerable<ExpenseClaim>> GetByEmployeeAsync(string employeeId);
    Task<ExpenseClaim?> GetByIdAsync(int id);
    Task<ExpenseClaim> CreateAsync(ExpenseClaimDto dto);
    Task<ExpenseClaim> UpdateStatusAsync(int id, UpdateExpenseStatusDto dto, string approverId);
    Task<ExpenseClaim> UpdateAsync(int id, ExpenseClaimDto dto);
    Task DeleteAsync(int id);
}
