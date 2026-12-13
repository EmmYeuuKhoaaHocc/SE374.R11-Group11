import { Navigate, Outlet, useLocation } from "react-router";
import { Spinner } from "@neuroscan/ui";
import { useTranslation } from "@neuroscan/i18n";
import { useCurrentUser } from "../hooks/useCurrentUser";

export function AuthGuard() {
  const { data: user, isLoading, isError } = useCurrentUser();
  const { t } = useTranslation();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          gap: 16,
        }}
      >
        <Spinner size="lg" />
        <p style={{ color: "var(--ns-color-text-muted, #737373)" }}>
          {t("features.auth.verifyingSession")}
        </p>
      </div>
    );
  }

  if (isError || !user) {
    return <Navigate to="/login" replace />;
  }

  const isHospitalAdmin = user.role === "HOSPITAL_ADMIN";

  // Force Hospital Admin to /hospital-admin until their hospital is explicitly activated
  if (isHospitalAdmin && !user.hospitalIsActive && location.pathname !== "/hospital-admin") {
    return <Navigate to="/hospital-admin" replace />;
  }

  if (location.pathname === "/hospital-admin" && !isHospitalAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
