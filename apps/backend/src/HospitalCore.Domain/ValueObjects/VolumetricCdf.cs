using HospitalCore.Domain.Common;
using HospitalCore.Domain.Exceptions;

namespace HospitalCore.Domain.ValueObjects;

public sealed class VolumetricCdf : ValueObject
{
    public IReadOnlyList<double> Percentiles { get; }

    public VolumetricCdf(IEnumerable<double> percentiles)
    {
        var list = percentiles?.ToList();
        if (list == null || list.Count != 99)
        {
            throw new DomainValidationException("Volumetric CDF must contain exactly 99 percentile values (1% through 99%).");
        }

        // Verify monotonic non-decreasing order
        for (int i = 1; i < list.Count; i++)
        {
            if (list[i] < list[i - 1])
            {
                throw new DomainValidationException("Volumetric CDF values must be monotonically non-decreasing.");
            }
        }

        Percentiles = list.AsReadOnly();
    }

    public double P05 => Percentiles[4];   // 5th percentile
    public double P50 => Percentiles[49];  // 50th percentile (median)
    public double P95 => Percentiles[94];  // 95th percentile

    protected override IEnumerable<object?> GetEqualityComponents()
    {
        foreach (var p in Percentiles)
        {
            yield return p;
        }
    }
}

