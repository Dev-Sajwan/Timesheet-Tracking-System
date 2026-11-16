using Application.DTOs;
using Domain.Entities;
using AutoMapper;

namespace Application.Mappings
{
    public class MappingProfile : AutoMapper.Profile
    {
        public MappingProfile()
        {
            CreateMap<Timesheet, TimesheetDto>().ReverseMap();
            CreateMap<TimesheetEntry, TimesheetEntryDto>().ReverseMap();
            CreateMap<Approval, ApprovalDto>().ReverseMap();
            CreateMap<Employee, EmployeeDto>()
                .ForMember(dest => dest.UserId, opt => opt.MapFrom(src => src.UserId))
                .ForMember(dest => dest.ReportingManagerName, opt => opt.MapFrom(src => src.ReportingManager != null ? src.ReportingManager.Name : null))
                .ForMember(dest => dest.Roles, opt => opt.Ignore())
                .ForMember(dest => dest.ProfileName, opt => opt.MapFrom(src => src.Profile != null ? src.Profile.Name : null))
                .ForMember(dest => dest.ProfileId, opt => opt.MapFrom(src => src.ProfileId))
                .ForMember(dest => dest.Allocations, opt => opt.MapFrom(src => src.Allocations));
            CreateMap<EmployeeDto, Employee>()
                .ForMember(dest => dest.Id, opt => opt.Ignore()) // Don't overwrite ID
                .ForMember(dest => dest.UserId, opt => opt.Ignore()) // Don't overwrite UserId
                .ForMember(dest => dest.User, opt => opt.Ignore())
                .ForMember(dest => dest.Profile, opt => opt.Ignore())
                .ForMember(dest => dest.ProfileId, opt => opt.MapFrom(src => src.ProfileId))
                .ForMember(dest => dest.ReportingManagerId, opt => opt.MapFrom(src => string.IsNullOrEmpty(src.ReportingManagerId) ? null : src.ReportingManagerId))
                .ForMember(dest => dest.Allocations, opt => opt.Ignore())
                .ForMember(dest => dest.Timesheets, opt => opt.Ignore())
                .ForMember(dest => dest.BenchHours, opt => opt.Ignore())
                .ForMember(dest => dest.LeaveRecords, opt => opt.Ignore());
            CreateMap<Project, ProjectDto>()
                .ForMember(dest => dest.ProjectHeadName, opt => opt.MapFrom(src => src.ProjectHead != null ? src.ProjectHead.Name : null))
                .ForMember(dest => dest.ProjectLeadName, opt => opt.MapFrom(src => src.ProjectLead != null ? src.ProjectLead.Name : null))
                .ReverseMap()
                .ForMember(dest => dest.ProjectHead, opt => opt.Ignore())
                .ForMember(dest => dest.ProjectLead, opt => opt.Ignore());
            CreateMap<Client, ClientDto>().ReverseMap();
            CreateMap<Allocation, AllocationDto>()
                .ForMember(dest => dest.EmployeeName, opt => opt.MapFrom(src => src.Employee != null ? src.Employee.Name : null))
                .ForMember(dest => dest.ProjectName, opt => opt.MapFrom(src => src.Project != null ? src.Project.ProjectName : null))
                .ReverseMap()
                .ForMember(dest => dest.Employee, opt => opt.Ignore())
                .ForMember(dest => dest.Project, opt => opt.Ignore());
            CreateMap<BenchHour, BenchHourDto>().ReverseMap();
            CreateMap<Holiday, HolidayDto>().ReverseMap();
            CreateMap<LeaveRecord, LeaveRecordDto>().ReverseMap();

        }
    }
}
