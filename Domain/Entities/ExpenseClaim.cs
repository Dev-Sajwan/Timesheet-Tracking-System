using System;
using System.Collections.Generic;

namespace Domain.Entities;

public class ExpenseClaim
{
    public int ExpenseClaimId { get; set; }
    public string EmployeeId { get; set; } = string.Empty;
    public int ProjectId { get; set; }
    public string Category { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime Date { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending, Approved, Rejected, Reimbursed
    public string? ReceiptUrl { get; set; }
    public string? ApproverComments { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Employee Employee { get; set; } = null!;
    public Project Project { get; set; } = null!;
}
