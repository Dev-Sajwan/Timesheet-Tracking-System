using FluentValidation;
using Application.DTOs;

namespace Application.Validators
{
    public class TimesheetDtoValidator : AbstractValidator<TimesheetDto>
    {
        public TimesheetDtoValidator()
        {
            RuleFor(x => x.EmployeeId)
                .NotEmpty().WithMessage("Employee ID is required.");

            RuleFor(x => x.ProjectId)
                .GreaterThan(0).WithMessage("Valid Project ID is required.");

            RuleFor(x => x.WeekStartDate)
                .LessThanOrEqualTo(DateTime.UtcNow.AddDays(7)).WithMessage("Timesheet week cannot be in the future.");

            RuleForEach(x => x.Entries).ChildRules(entry =>
            {
                entry.RuleFor(e => e.Hours)
                    .InclusiveBetween(0, 24).WithMessage("Daily hours must be between 0 and 24.");
                
                entry.RuleFor(e => e.Description)
                    .MaximumLength(500).WithMessage("Description cannot exceed 500 characters.");
            });
        }
    }
}
