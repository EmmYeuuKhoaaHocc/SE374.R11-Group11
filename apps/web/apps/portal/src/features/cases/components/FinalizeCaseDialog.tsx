import { useState, type FormEvent } from "react";
import { useTranslation } from "@neuroscan/i18n";
import { Button, Dialog, Textarea, Alert, Badge } from "@neuroscan/ui";
import { finalizeCase } from "../api/cases.api";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";

export interface FinalizeCaseDialogProps {
  caseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentConclusion?: string;
  onFinalizeSuccess?: () => void;
}

export function FinalizeCaseDialog({
  caseId,
  open,
  onOpenChange,
  currentConclusion = "",
  onFinalizeSuccess,
}: FinalizeCaseDialogProps) {
  const { t } = useTranslation();
  const { data: user } = useCurrentUser();

  const [conclusion, setConclusion] = useState(currentConclusion);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = conclusion.trim();
    if (!trimmed || trimmed.length < 5) {
      setErrorMsg(t("features.cases.conclusionMinLength", "Kết luận chẩn đoán phải có ít nhất 5 ký tự."));
      return;
    }

    setIsSubmitting(true);
    try {
      await finalizeCase(caseId, trimmed);
      setIsSubmitting(false);
      onOpenChange(false);
      onFinalizeSuccess?.();
    } catch (err: unknown) {
      setIsSubmitting(false);
      if (err && typeof err === "object") {
        const apiErr = err as {
          response?: { data?: { detail?: string; message?: string } };
          message?: string;
        };
        const msg =
          apiErr.response?.data?.detail ||
          apiErr.response?.data?.message ||
          apiErr.message ||
          t("features.cases.cannotFinalizeCase", "Không thể ký duyệt ca bệnh.");
        setErrorMsg(msg);
      } else {
        setErrorMsg(t("features.cases.cannotFinalizeCase", "Không thể ký duyệt ca bệnh."));
      }
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        if (!isSubmitting) onOpenChange(newOpen);
      }}
      title={t("features.cases.finalizeTitle")}
      description={t("features.cases.finalizeDesc")}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {errorMsg && (
          <Alert tone="error" role="alert">
            {errorMsg}
          </Alert>
        )}

        <div
          style={{
            padding: "12px 16px",
            borderRadius: 8,
            backgroundColor: "var(--ns-color-surface, #f8f9fa)",
            border: "1px solid var(--ns-color-surface-hover, #e9ecef)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <div style={{ fontSize: "0.85rem", color: "var(--ns-color-text-muted, #6c757d)" }}>
              {t("features.cases.signingDoctor", "Bác sĩ ký số lâm sàng:")}
            </div>
            <strong style={{ fontSize: "0.95rem" }}>{user?.fullName || t("features.cases.attendingDoctor", "Bác sĩ điều trị")}</strong>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "0.85rem", color: "var(--ns-color-text-muted, #6c757d)" }}>
              {t("features.cases.cchnNumber", "Số CCHN:")}
            </div>
            <Badge tone="success">{user?.maCchn || t("features.cases.verifying", "Đang xác thực...")}</Badge>
          </div>
        </div>

        <Textarea
          label={t("features.cases.diagnosticConclusion")}
          placeholder={t("features.cases.diagnosticConclusionPlaceholder", "Nhập kết luận chẩn đoán khối u, vùng thâm nhiễm vi mô và khuyến nghị điều trị...")}
          value={conclusion}
          onChange={(e) => setConclusion(e.target.value)}
          rows={5}
          required
        />

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            {t("features.cases.cancel")}
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            {t("features.cases.finalizeSubmit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
