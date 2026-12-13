using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;

namespace HospitalCore.Application.Features.Cases.GetDoctorCases;

public record GetDoctorCasesQuery(int Page = 1, int PageSize = 20) : IRequest<IReadOnlyList<CaseSummaryDto>>;

public record CaseSummaryDto(
    Guid Id,
    string CaseNumber,
    string Status,
    string? PatientName,
    string? PatientCccd,
    DateTimeOffset CreatedAt);

public class GetDoctorCasesQueryHandler : IRequestHandler<GetDoctorCasesQuery, IReadOnlyList<CaseSummaryDto>>
{
    private readonly ICaseRepository _caseRepository;
    private readonly ICurrentUserContext _currentUserContext;

    public GetDoctorCasesQueryHandler(ICaseRepository caseRepository, ICurrentUserContext currentUserContext)
    {
        _caseRepository = caseRepository;
        _currentUserContext = currentUserContext;
    }

    public async Task<IReadOnlyList<CaseSummaryDto>> Handle(GetDoctorCasesQuery request, CancellationToken cancellationToken)
    {
        var doctorId = _currentUserContext.UserId ?? Guid.Empty;
        var cases = await _caseRepository.GetDoctorCasesAsync(doctorId, request.Page, request.PageSize, cancellationToken);

        return cases.Select(c => new CaseSummaryDto(
            c.Id,
            c.CaseNumber,
            c.Status.ToString(),
            c.Patient?.FullName,
            c.Patient?.Cccd,
            c.CreatedAt)).ToList();
    }
}

