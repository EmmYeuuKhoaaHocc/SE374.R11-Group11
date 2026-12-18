using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Domain.Entities;
using HospitalCore.Domain.Enums;

namespace HospitalCore.Application.Features.Hospitals;

internal static class HospitalPractitionerSyncHelper
{
    public static async Task<(int SyncedCount, int ActivatedCount)> SyncPractitionersAsync(
        Hospital hospital,
        IReadOnlyList<PractitionerVerificationDto> practitioners,
        IUserRepository userRepository,
        string? adminCccd,
        bool activateEligibleUsers,
        CancellationToken ct)
    {
        var existingUsers = await userRepository.GetByHospitalIdAsync(hospital.Id, ct);
        var byCccd = existingUsers.ToDictionary(u => u.Cccd, StringComparer.OrdinalIgnoreCase);

        var syncedCount = 0;
        var activatedCount = 0;

        foreach (var pract in practitioners)
        {
            if (string.IsNullOrWhiteSpace(pract.Cccd))
            {
                continue;
            }

            var cccd = pract.Cccd.Trim();
            var isAdmin = !string.IsNullOrWhiteSpace(adminCccd) &&
                          string.Equals(cccd, adminCccd.Trim(), StringComparison.OrdinalIgnoreCase);
            var isBytActive = string.Equals(pract.TrangThai, "Active", StringComparison.OrdinalIgnoreCase);

            var existing = byCccd.TryGetValue(cccd, out var found)
                ? found
                : await userRepository.GetByCccdAsync(cccd, ct);

            if (existing == null)
            {
                var role = isAdmin ? UserRole.HOSPITAL_ADMIN : UserRole.DOCTOR_USER;
                var shouldBeActive = isAdmin || (activateEligibleUsers && isBytActive);

                var created = new User(
                    cccd: cccd,
                    fullName: pract.HoVaTen,
                    role: role,
                    hospitalId: hospital.Id,
                    maCchn: pract.MaCchn,
                    isActive: shouldBeActive,
                    maChucDanh: pract.MaChucDanh,
                    tenChucDanh: pract.TenChucDanh,
                    phamViHoatDong: pract.PhamViHoatDong);

                await userRepository.AddAsync(created, ct);
                byCccd[cccd] = created;
                syncedCount++;
                if (shouldBeActive && !isAdmin) activatedCount++;
            }
            else
            {
                existing.UpdateProfile(
                    pract.HoVaTen,
                    pract.MaCchn,
                    pract.MaChucDanh,
                    pract.TenChucDanh,
                    pract.PhamViHoatDong);
                existing.AssignHospital(hospital.Id);

                if (isAdmin)
                {
                    existing.UpdateRole(UserRole.HOSPITAL_ADMIN);
                    existing.SetActive(true);
                }
                else if (activateEligibleUsers)
                {
                    existing.SetActive(isBytActive);
                    if (isBytActive) activatedCount++;
                }
                else if (!hospital.IsActive)
                {
                    existing.SetActive(false);
                }

                await userRepository.UpdateAsync(existing, ct);
                syncedCount++;
            }
        }

        // If activating the hospital, also activate any pre-existing non-BYT-suspended hospital doctors in DB
        if (activateEligibleUsers)
        {
            var bytStatusByCccd = practitioners
                .Where(p => !string.IsNullOrWhiteSpace(p.Cccd))
                .ToDictionary(p => p.Cccd!.Trim(), p => p.TrangThai, StringComparer.OrdinalIgnoreCase);

            foreach (var u in existingUsers)
            {
                if (u.Role == UserRole.HOSPITAL_ADMIN) continue;
                var bytOk = !bytStatusByCccd.TryGetValue(u.Cccd, out var status) ||
                            string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase);
                if (bytOk && !u.IsActive)
                {
                    u.SetActive(true);
                    await userRepository.UpdateAsync(u, ct);
                    activatedCount++;
                }
            }
        }

        return (syncedCount, activatedCount);
    }
}
