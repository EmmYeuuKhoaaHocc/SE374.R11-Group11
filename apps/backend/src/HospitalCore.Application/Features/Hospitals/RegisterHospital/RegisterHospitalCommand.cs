using FluentValidation;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Entities;

namespace HospitalCore.Application.Features.Hospitals.RegisterHospital;

public record RegisterHospitalCommand(string MaCskcb, string Name, string Address, bool IsActive = true)
    : IRequest<Guid>;

public class RegisterHospitalCommandValidator : AbstractValidator<RegisterHospitalCommand>
{
    public RegisterHospitalCommandValidator()
    {
        RuleFor(x => x.MaCskcb).NotEmpty().MaximumLength(20);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(255);
        RuleFor(x => x.Address).NotEmpty();
    }
}

public class RegisterHospitalCommandHandler : IRequestHandler<RegisterHospitalCommand, Guid>
{
    private readonly IHospitalRepository _hospitalRepository;
    private readonly IUnitOfWork _unitOfWork;

    public RegisterHospitalCommandHandler(IHospitalRepository hospitalRepository, IUnitOfWork unitOfWork)
    {
        _hospitalRepository = hospitalRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<Guid> Handle(RegisterHospitalCommand request, CancellationToken cancellationToken)
    {
        var existing = await _hospitalRepository.GetByMaCskcbAsync(request.MaCskcb, cancellationToken);
        if (existing != null)
        {
            throw new InvalidOperationException($"Hospital with code '{request.MaCskcb}' already exists.");
        }

        var hospital = new Hospital(request.MaCskcb, request.Name, request.Address, request.IsActive);
        await _hospitalRepository.AddAsync(hospital, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return hospital.Id;
    }
}

