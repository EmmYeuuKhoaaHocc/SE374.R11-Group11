import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "@neuroscan/i18n";
import { Spinner } from "@neuroscan/ui";
import { useQueryClient } from "@tanstack/react-query";
import { exchangeSession } from "../api/auth.api";
import { authKeys } from "../hooks/useCurrentUser";

export function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const isExecutingRef = useRef(false);

  useEffect(() => {
    const code = searchParams.get("code");
    const state = searchParams.get("state") || undefined;

    if (!code) {
      const err = encodeURIComponent(t("features.auth.invalidCode", "Mã xác thực authorization code không hợp lệ."));
      navigate(`/login?error=${err}`, { replace: true });
      return;
    }

    if (isExecutingRef.current) {
      return;
    }
    isExecutingRef.current = true;

    async function handleExchange() {
      try {
        await exchangeSession(code!, state);
        await queryClient.invalidateQueries({ queryKey: authKeys.all });
        navigate("/", { replace: true });
      } catch (err: unknown) {
        let errorMessage = t("features.auth.exchangeFailed", "Đăng nhập không thành công.");

        if (err && typeof err === "object") {
          const apiErr = err as {
            response?: {
              data?: {
                detail?: string;
                message?: string;
              };
            };
            message?: string;
          };

          if (apiErr.response?.data?.detail) {
            errorMessage = apiErr.response.data.detail;
          } else if (apiErr.response?.data?.message) {
            errorMessage = apiErr.response.data.message;
          } else if (apiErr.message) {
            errorMessage = apiErr.message;
          }
        }

        navigate(`/login?error=${encodeURIComponent(errorMessage)}`, { replace: true });
      }
    }

    void handleExchange();
  }, [navigate, queryClient, searchParams, t]);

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
        {t("features.auth.exchangingSession", "Đang thiết lập phiên làm việc bác sĩ...")}
      </p>
    </div>
  );
}
