import { type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { useTranslation, LanguageSwitcher } from "@neuroscan/i18n";
import { Badge, Button } from "@neuroscan/ui";
import { useCurrentUser } from "../../features/auth/hooks/useCurrentUser";
import { useLogout } from "../../features/auth/hooks/useLogout";

export interface AppLayoutProps {
  children?: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { t } = useTranslation();
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();
  const location = useLocation();

  const isHospitalAdmin = user?.role === "HOSPITAL_ADMIN";
  const hospitalLabel = user?.hospitalName
    ? `${user.hospitalName} (${user.maCskcb || ""})`
    : user?.maCskcb || "NeuroScan Hospital";

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--ns-color-bg, #f9f9f9)",
      }}
    >
      {/* Top Application Header */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px 32px",
          backgroundColor: "var(--ns-color-surface, #ffffff)",
          borderBottom: "1px solid var(--ns-color-surface-hover, #e7e7e7)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Link
            to={isHospitalAdmin && !user?.hospitalIsActive ? "/hospital-admin" : "/"}
            style={{
              textDecoration: "none",
              color: "inherit",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span style={{ fontSize: "1.25rem", fontWeight: 700 }}>
              NeuroScan Medical
            </span>
          </Link>

          <Badge tone={user?.hospitalIsActive ? "info" : "warning"}>
            {hospitalLabel}
          </Badge>

          {user && (
            <nav style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: 8 }}>
              {user.hospitalIsActive && (
                <>
                  <Link
                    to="/"
                    style={{
                      textDecoration: "none",
                      padding: "6px 12px",
                      borderRadius: 6,
                      fontSize: "0.875rem",
                      fontWeight: location.pathname === "/" ? 600 : 500,
                      backgroundColor: location.pathname === "/" ? "#eff6ff" : "transparent",
                      color: location.pathname === "/" ? "#1d4ed8" : "#525252",
                    }}
                  >
                    {t("features.hospitalAdmin.clinicalNavLabel", "Ca bệnh Lâm sàng")}
                  </Link>
                  <Link
                    to="/reviews"
                    style={{
                      textDecoration: "none",
                      padding: "6px 12px",
                      borderRadius: 6,
                      fontSize: "0.875rem",
                      fontWeight: location.pathname === "/reviews" ? 600 : 500,
                      backgroundColor: location.pathname === "/reviews" ? "#eff6ff" : "transparent",
                      color: location.pathname === "/reviews" ? "#1d4ed8" : "#525252",
                    }}
                  >
                    {t("features.submissions.navLabel", "Duyệt & Nộp Phân vùng")}
                  </Link>
                  <Link
                    to="/models"
                    style={{
                      textDecoration: "none",
                      padding: "6px 12px",
                      borderRadius: 6,
                      fontSize: "0.875rem",
                      fontWeight: location.pathname === "/models" ? 600 : 500,
                      backgroundColor: location.pathname === "/models" ? "#eff6ff" : "transparent",
                      color: location.pathname === "/models" ? "#1d4ed8" : "#525252",
                    }}
                  >
                    {t("features.submissions.modelsNavLabel", "Mô hình AI")}
                  </Link>
                </>
              )}
              {isHospitalAdmin && (
                <Link
                  to="/hospital-admin"
                  style={{
                    textDecoration: "none",
                    padding: "6px 12px",
                    borderRadius: 6,
                    fontSize: "0.875rem",
                    fontWeight: location.pathname === "/hospital-admin" ? 600 : 500,
                    backgroundColor: location.pathname === "/hospital-admin" ? "#eff6ff" : "transparent",
                    color: location.pathname === "/hospital-admin" ? "#1d4ed8" : "#525252",
                  }}
                >
                  {t("features.hospitalAdmin.navLabel", "Quản trị Bệnh viện")}
                </Link>
              )}
            </nav>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {user && (
            <div style={{ textAlign: "right", marginRight: 8 }}>
              <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>
                {user.fullName}
              </div>
              <div
                style={{
                  fontSize: "0.8rem",
                  color: "var(--ns-color-text-muted, #737373)",
                }}
              >
                {user.maChucDanh ? `${user.maChucDanh} • ` : ""}
                CCHN: {user.maCchn || "N/A"}
              </div>
            </div>
          )}

          <LanguageSwitcher />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
          >
            {t("features.auth.logout")}
          </Button>
        </div>
      </header>

      {/* Main Container */}
      <main style={{ flex: 1, padding: "32px 24px", maxWidth: 1200, width: "100%", margin: "0 auto" }}>
        {children}
      </main>
    </div>
  );
}
