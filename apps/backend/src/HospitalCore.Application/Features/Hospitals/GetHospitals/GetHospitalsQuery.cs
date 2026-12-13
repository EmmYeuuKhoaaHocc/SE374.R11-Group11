using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Mediator;

namespace HospitalCore.Application.Features.Hospitals.GetHospitals;

public record GetHospitalsQuery : IRequest<IReadOnlyList<HospitalDto>>;

public record HospitalDto(Guid Id, string MaCskcb, string Name, string Address, bool IsActive);

public class GetHospitalsQueryHandler : IRequestHandler<GetHospitalsQuery, IReadOnlyList<HospitalDto>>
{
    private readonly IHospitalRepository _hospitalRepository;

    public GetHospitalsQueryHandler(IHospitalRepository hospitalRepository)
    {
        _hospitalRepository = hospitalRepository;
    }

    public async Task<IReadOnlyList<HospitalDto>> Handle(GetHospitalsQuery request, CancellationToken cancellationToken)
    {
        var hospitals = await _hospitalRepository.GetAllAsync(cancellationToken);
        return hospitals.Select(h => new HospitalDto(h.Id, h.MaCskcb, h.Name, h.Address, h.IsActive)).ToList();
    }
}

