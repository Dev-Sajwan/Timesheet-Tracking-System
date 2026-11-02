using System;

namespace Application.DTOs;

public class ExpenseClaimDto
{
    public int ExpenseClaimId { get; set; }
    public string EmployeeId { get; set; } = string.Empty;
    public string? EmployeeName { get; set; }
    public int ProjectId { get; set; }
    public string? ProjectName { get; set; }
    public string Category { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime Date { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";
    public string? ReceiptUrl { get; set; }
    public string? ApproverComments { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class UpdateExpenseStatusDto
{
    public string Status { get; set; } = string.Empty; // Approved, Rejected, Reimbursed
    public string? Comments { get; set; }
}
