import { Navigate, useSearchParams } from "react-router";
import { useTranslation, LanguageSwitcher } from "@neuroscan/i18n";
import { Button, Card, Alert, Badge } from "@neuroscan/ui";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { getVneidLoginUrl } from "../api/auth.api";

export function LoginPage() {
  const { t } = useTranslation();
  const { data: user, isLoading } = useCurrentUser();
  const [searchParams] = useSearchParams();
  const errorMessage = searchParams.get("error");

  // If already authenticated, redirect to dashboard
  if (!isLoading && user) {
    return <Navigate to="/" replace />;
  }

  const handleLogin = () => {
    window.location.href = getVneidLoginUrl();
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--ns-color-bg, #f9f9f9)",
      }}
    >
      {/* Top Navbar */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px 32px",
          borderBottom: "1px solid var(--ns-color-surface-hover, #e7e7e7)",
          backgroundColor: "var(--ns-color-surface, #ffffff)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <h1 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 700 }}>
            NeuroScan Medical
          </h1>
          <Badge tone="info">Platform</Badge>
        </div>
        <LanguageSwitcher />
      </header>

      {/* Main Container */}
      <main
        style={{
          flex: 1,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}
      >
        <Card style={{ maxWidth: 480, width: "100%", padding: 36 }}>
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <h2 style={{ margin: "0 0 8px", fontSize: "1.5rem", fontWeight: 700 }}>
              {t("features.auth.loginTitle")}
            </h2>
            <p style={{ margin: 0, color: "var(--ns-color-text-muted, #737373)", fontSize: "0.95rem" }}>
              {t("features.auth.loginSubtitle")}
            </p>
          </div>

          {errorMessage && (
            <Alert
              tone="error"
              role="alert"
              heading={t("features.auth.loginFailedTitle")}
              style={{ marginBottom: 20 }}
            >
              <span style={{ fontSize: "0.9rem" }}>{errorMessage}</span>
            </Alert>
          )}

          <Alert tone="info" role="status" style={{ marginBottom: 24 }}>
            {t("features.auth.mockNotice")}
          </Alert>

          <Button
            variant="primary"
            size="lg"
            onClick={handleLogin}
            style={{ width: "100%", justifyContent: "center" }}
          >
            {t("features.auth.vneidLogin")}
          </Button>
        </Card>
      </main>
    </div>
  );
}
