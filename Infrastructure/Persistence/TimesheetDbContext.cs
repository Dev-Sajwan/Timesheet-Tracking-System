using Application.Interfaces;
using Domain.Entities;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Persistence
{
    public class TimesheetDbContext : IdentityDbContext<ApplicationUser>, ITimesheetDbContext
    {
        public TimesheetDbContext(DbContextOptions<TimesheetDbContext> options) : base(options) { }

        public DbSet<Employee> Employees { get; set; }
        public DbSet<Client> Clients { get; set; }
        public DbSet<Project> Projects { get; set; }
        public DbSet<BusinessUnit> BusinessUnits { get; set; }
        public DbSet<Profile> Profiles { get; set; }
        public DbSet<Allocation> Allocations { get; set; }
        public DbSet<Timesheet> Timesheets { get; set; }
        public DbSet<BenchHour> BenchHours { get; set; }
        public DbSet<LeaveRecord> LeaveRecords { get; set; }
        public DbSet<LeaveType> LeaveTypes { get; set; }
        public DbSet<LeaveBalance> LeaveBalances { get; set; }
        public DbSet<Holiday> Holidays { get; set; }
        public DbSet<ExpenseClaim> ExpenseClaims { get; set; }
        public DbSet<Approval> Approvals { get; set; }
        public DbSet<Api> Apis { get; set; }
        public DbSet<Permission> Permissions { get; set; }
        public DbSet<PermissionApi> PermissionApis { get; set; }
        public DbSet<PermissionSet> PermissionSets { get; set; }
        public DbSet<PermissionSetApi> PermissionSetApis { get; set; }
        public DbSet<PermissionSetPermission> PermissionSetPermissions { get; set; }
        public DbSet<UserPermissionSet> UserPermissionSets { get; set; }
        public DbSet<UserPermission> UserPermissions { get; set; }
        public DbSet<ProfilePermissionSet> ProfilePermissionSets { get; set; }

        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);

            builder.Entity<Employee>()
                .HasIndex(e => e.EmpCode)
                .IsUnique()
                .HasFilter("[EmpCode] IS NOT NULL AND [EmpCode] != ''");

            // Adding performance indexes on foreign keys and frequently filtered columns
            builder.Entity<Timesheet>().HasIndex(t => t.EmployeeId);
            builder.Entity<Timesheet>().HasIndex(t => t.ApprovalStatus);
            builder.Entity<Timesheet>().HasIndex(t => t.WeekStartDate);
            builder.Entity<Allocation>().HasIndex(a => a.EmployeeId);
            builder.Entity<Allocation>().HasIndex(a => a.ProjectId);
            builder.Entity<LeaveRecord>().HasIndex(l => l.EmployeeId);
            builder.Entity<LeaveRecord>().HasIndex(l => l.Status);
            builder.Entity<ExpenseClaim>().HasIndex(e => e.EmployeeId);
            builder.Entity<ExpenseClaim>().HasIndex(e => e.Status);

            builder.Entity<Project>()
                .HasIndex(p => new { p.ClientId, p.ProjectName })
                .IsUnique();
            builder.Entity<ExpenseClaim>().Property(e => e.Amount).HasColumnType("decimal(18,2)");

            builder.Entity<Employee>()
                .HasOne(e => e.ReportingManager)
                .WithMany(e => e.DirectReports)
                .HasForeignKey(e => e.ReportingManagerId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<Project>()
                .HasOne(p => p.ProjectLead)
                .WithMany()
                .HasForeignKey(p => p.ProjectLeadId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<Allocation>()
                .HasOne(a => a.BusinessUnit)
                .WithMany()
                .HasForeignKey(a => a.BusinessUnitId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<ApplicationUser>()
                .HasOne(u => u.Profile)
                .WithMany(p => p.Users)
                .HasForeignKey(u => u.ProfileId)
                .OnDelete(DeleteBehavior.SetNull);

            // Configure Api entity
            builder.Entity<Api>()
                .HasIndex(a => new { a.Route, a.HttpMethod })
                .IsUnique();

            // Configure many-to-many between Api and PermissionSet via PermissionSetApi
            builder.Entity<PermissionSetApi>()
                .HasKey(psa => new { psa.PermissionSetId, psa.ApiId });

            builder.Entity<PermissionSetApi>()
                .HasOne(psa => psa.PermissionSet)
                .WithMany(ps => ps.PermissionSetApis)
                .HasForeignKey(psa => psa.PermissionSetId);

            builder.Entity<PermissionSetApi>()
                .HasOne(psa => psa.Api)
                .WithMany(a => a.ApiPermissionSets)
                .HasForeignKey(psa => psa.ApiId);

            // Configure UserPermissionSet
            builder.Entity<UserPermissionSet>()
                .HasKey(ups => new { ups.UserId, ups.PermissionSetId });

            builder.Entity<UserPermissionSet>()
                .HasOne(ups => ups.User)
                .WithMany(u => u.UserPermissionSets)
                .HasForeignKey(ups => ups.UserId);

            builder.Entity<UserPermissionSet>()
                .HasOne(ups => ups.PermissionSet)
                .WithMany(ps => ps.UserPermissionSets)
                .HasForeignKey(ups => ups.PermissionSetId);

            // Configure ProfilePermissionSet
            builder.Entity<ProfilePermissionSet>()
                .HasKey(pps => new { pps.ProfileId, pps.PermissionSetId });

            builder.Entity<ProfilePermissionSet>()
                .HasOne(pps => pps.Profile)
                .WithMany(p => p.ProfilePermissionSets)
                .HasForeignKey(pps => pps.ProfileId);

            builder.Entity<ProfilePermissionSet>()
                .HasOne(pps => pps.PermissionSet)
                .WithMany(ps => ps.ProfilePermissionSets)
                .HasForeignKey(pps => pps.PermissionSetId);

            // Configure Permission entity
            builder.Entity<Permission>()
                .HasKey(p => p.Id);

            // Configure many-to-many between Permission and Api via PermissionApi
            builder.Entity<PermissionApi>()
                .HasKey(pa => new { pa.PermissionId, pa.ApiId });

            builder.Entity<PermissionApi>()
                .HasOne(pa => pa.Permission)
                .WithMany(p => p.PermissionApis)
                .HasForeignKey(pa => pa.PermissionId);

            builder.Entity<PermissionApi>()
                .HasOne(pa => pa.Api)
                .WithMany(a => a.PermissionApis)
                .HasForeignKey(pa => pa.ApiId);

            // Configure PermissionSetPermission (many-to-many)
            builder.Entity<PermissionSetPermission>()
                .HasKey(psp => new { psp.PermissionSetId, psp.PermissionId });

            builder.Entity<PermissionSetPermission>()
                .HasOne(psp => psp.PermissionSet)
                .WithMany(ps => ps.PermissionSetPermissions)
                .HasForeignKey(psp => psp.PermissionSetId);

            builder.Entity<PermissionSetPermission>()
                .HasOne(psp => psp.Permission)
                .WithMany(p => p.PermissionSetPermissions)
                .HasForeignKey(psp => psp.PermissionId);

            // Configure UserPermission
            builder.Entity<UserPermission>()
                .HasKey(up => new { up.UserId, up.PermissionId });

            builder.Entity<UserPermission>()
                .HasOne(up => up.User)
                .WithMany(u => u.UserPermissions)
                .HasForeignKey(up => up.UserId);

            builder.Entity<UserPermission>()
                .HasOne(up => up.Permission)
                .WithMany(p => p.UserPermissions)
                .HasForeignKey(up => up.PermissionId);
        }
    }
}
