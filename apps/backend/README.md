# HospitalCore — Medical Monolith & BFF Platform (.NET 10)

Hệ thống backend trung tâm cho **NeuroScan Medical Platform**, đóng vai trò kép:
1. **Business Logic Core Service**: Quản lý bệnh án u não, lưu trữ hình ảnh MRI NIfTI 3D, phân tích định lượng độ không chắc chắn (UQ - 20 passes Monte Carlo) và kết nối worker AI.
2. **Backend-For-Frontend (BFF) OIDC Service**: Quản trị xác thực VNeID OIDC qua back-channel, lưu token trong server-side Session Vault (Redis / MemoryCache), thiết lập cookie bảo mật `__Host-HospitalSession` và thực thi luật kiểm duyệt bệnh viện (Hospital Gating Invariant).

---

## 1. Cấu trúc Solution Clean Architecture

```
HospitalCore/
├── HospitalCore.slnx
├── src/
│   ├── HospitalCore.Domain/           # net10.0 (Zero 3rd-party dependencies)
│   │   ├── Common/                    # BaseEntity, BaseAggregateRoot, Result, ValueObject
│   │   ├── Entities/                  # Hospital, User, Patient, BrainTumorCase, MriScan, AiInference, AuditLog
│   │   ├── Enums/                     # UserRole, CaseStatus, TumorModality
│   │   ├── ValueObjects/              # CccdNumber (12 số), CchnCode, VolumetricCdf (99 percentiles)
│   │   └── Exceptions/                # DomainValidationException, HospitalNotActiveException
│   │
│   ├── HospitalCore.Application/      # net10.0 (FluentValidation, Microsoft.Extensions)
│   │   ├── Common/
│   │   │   ├── Mediator/              # Custom In-Process Mediator (IMediator, IRequest, IRequestHandler)
│   │   │   ├── Behaviors/             # LoggingBehavior, ValidationBehavior, TransactionBehavior
│   │   │   ├── Interfaces/            # ICaseRepository, IHospitalRepository, IUnitOfWork, ISessionManager, IVneidAuthClient
│   │   │   └── Exceptions/            # ApplicationValidationException, NotFoundException
│   │   └── Features/
│   │       ├── Auth/                  # Login (PKCE), Callback (VNeID back-channel exchange & hospital check), Me, Logout
│   │       ├── Hospitals/             # GetHospitals, RegisterHospital
│   │       └── Cases/                 # GetDoctorCases, CreateCase, GetCaseDetail
│   │
│   ├── HospitalCore.Infrastructure/   # net10.0 (EF Core, Npgsql, Redis, HttpClients)
│   │   ├── Persistence/               # HospitalDbContext (PostgreSQL), UnitOfWork, 7 Configurations, Repositories
│   │   ├── Security/                  # DistributedSessionManager (Redis + In-Memory fallback), CurrentUserContext
│   │   ├── Storage/                   # LocalDiskStorageService
│   │   └── ExternalServices/          # VneidAuthClient, MockGovCitizenClient, AiInferenceBridgeClient
│   │
│   └── HospitalCore.Api/              # net10.0 (ASP.NET Core Minimal APIs)
│       ├── Middleware/                # SessionAuthenticationMiddleware, GlobalExceptionHandlingMiddleware
│       ├── Endpoints/                 # AuthEndpoints, CaseEndpoints, HospitalEndpoints
│       ├── Properties/                # launchSettings.json (Port 5000)
│       ├── appsettings.json           # PostgreSQL & VNeID configs
│       └── Program.cs                 # Minimal API host & automatic seeding
```

---

## 2. Các Endpoint chính

### Authentication (BFF)
- `GET /auth/login`: Tạo mã PKCE, state, nonce và chuyển hướng trình duyệt sang cổng Mock VNeID (`http://localhost:5001/oauth/authorize`).
- `GET /auth/callback`: Tiếp nhận `code` từ Mock VNeID, gọi back-channel đổi token, xác minh chứng chỉ và trạng thái hoạt động của bệnh viện (nếu bệnh viện không tồn tại hoặc chưa kích hoạt, trả HTTP 412 `HOSPITAL_NOT_ONBOARDED`), lưu token vào Session Vault và gắn cookie `__Host-HospitalSession`.
- `POST /auth/logout`: Xóa session khỏi Vault và hủy cookie.
- `GET /api/me`: Lấy thông tin tài khoản bác sĩ đang đăng nhập.

### Clinical Cases & Hospitals
- `GET /api/v1/cases`: Danh sách ca bệnh của bác sĩ (phân trang, `.AsNoTracking()`).
- `POST /api/v1/cases`: Tạo mới hồ sơ ca bệnh u não.
- `GET /api/v1/cases/{id}`: Chi tiết ca bệnh, ảnh chụp MRI và kết quả phân đoạn AI.
- `GET /api/v1/hospitals`: Danh bạ cơ sở khám chữa bệnh.
- `POST /api/v1/hospitals`: Đăng ký cơ sở khám chữa bệnh mới.

---

## 3. Khởi chạy dự án

### Yêu cầu:
- .NET 10 SDK
- PostgreSQL (chạy qua Docker tại `BrainRape/docker-compose.yml`)
- Mock VNeID (chạy tại cổng 5001)

### Lệnh chạy:
```bash
cd HospitalCore
dotnet run --project src/HospitalCore.Api
```

API sẽ lắng nghe tại `http://localhost:5000`.

