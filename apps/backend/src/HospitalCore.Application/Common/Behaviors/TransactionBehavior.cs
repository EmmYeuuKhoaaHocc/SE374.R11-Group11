using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Exceptions;
using Microsoft.Extensions.Logging;

namespace HospitalCore.Application.Common.Behaviors;

public class TransactionBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
    where TRequest : IRequest<TResponse>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<TransactionBehavior<TRequest, TResponse>> _logger;

    public TransactionBehavior(IUnitOfWork unitOfWork, ILogger<TransactionBehavior<TRequest, TResponse>> logger)
    {
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        // Only wrap Commands in transactions, Queries are read-only
        var requestName = typeof(TRequest).Name;
        if (!requestName.EndsWith("Command", StringComparison.OrdinalIgnoreCase))
        {
            return await next();
        }

        _logger.LogDebug("Beginning UnitOfWork transaction for command {CommandName}", requestName);
        await _unitOfWork.BeginTransactionAsync(cancellationToken);

        try
        {
            var response = await next();
            await _unitOfWork.CommitTransactionAsync(cancellationToken);
            _logger.LogDebug("Committed transaction for command {CommandName}", requestName);
            return response;
        }
        catch (Exception ex) when (ex is PermissionDeniedException
                                     or HospitalNotActiveException
                                     or ApplicationValidationException
                                     or DomainValidationException
                                     or NotFoundException)
        {
            _logger.LogWarning("Rolling back transaction for command {CommandName}: {Message}", requestName, ex.Message);
            await _unitOfWork.RollbackTransactionAsync(cancellationToken);
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Rolling back transaction for command {CommandName} due to unhandled error", requestName);
            await _unitOfWork.RollbackTransactionAsync(cancellationToken);
            throw;
        }
    }
}

