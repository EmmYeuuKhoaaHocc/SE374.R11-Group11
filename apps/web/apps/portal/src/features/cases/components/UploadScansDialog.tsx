import { useState, useRef, useEffect, type FormEvent } from "react";
import { useTranslation } from "@neuroscan/i18n";
import { Button, Dialog, Alert, Spinner } from "@neuroscan/ui";
import { uploadScans } from "../api/cases.api";

export interface UploadScansDialogProps {
  caseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploadSuccess?: () => void;
}

export function UploadScansDialog({
  caseId,
  open,
  onOpenChange,
  onUploadSuccess,
}: UploadScansDialogProps) {
  const { t } = useTranslation();

  const [flairFile, setFlairFile] = useState<File | null>(null);
  const [t1File, setT1File] = useState<File | null>(null);
  const [t1ceFile, setT1ceFile] = useState<File | null>(null);
  const [t2File, setT2File] = useState<File | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [progressMsg, setProgressMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanup = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  useEffect(() => {
    if (!open) {
      cleanup();
      setIsUploading(false);
      setProgressMsg(null);
      setErrorMsg(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!flairFile || !t1File || !t1ceFile || !t2File) {
      setErrorMsg(t("features.cases.select4Sequences", "Vui lòng chọn đầy đủ 4 tệp MRI: FLAIR, T1, T1ce, T2."));
      return;
    }

    cleanup();
    setIsUploading(true);
    setProgressMsg(t("features.cases.uploadingToSeaweed", "Đang truyền tải 4 chuỗi xung lên hệ thống lưu trữ SeaweedFS..."));

    try {
      await uploadScans(caseId, {
        flair: flairFile,
        t1: t1File,
        t1ce: t1ceFile,
        t2: t2File,
      });

      setProgressMsg(
        t(
          "features.cases.uploadSuccessWaitingAi",
          "Đã lưu lên SeaweedFS và đẩy vào hàng đợi RabbitMQ! Hệ thống đang phân đoạn bất đồng bộ..."
        )
      );

      // Hand off live SSE + polling progress tracking immediately to CaseDetailPage
      onUploadSuccess?.();
      closeTimerRef.current = setTimeout(() => {
        setIsUploading(false);
        onOpenChange(false);
      }, 600);
    } catch (err: unknown) {
      cleanup();
      setIsUploading(false);
      if (err && typeof err === "object") {
        const apiErr = err as {
          response?: { data?: { detail?: string; message?: string } };
          message?: string;
        };
        const msg =
          apiErr.response?.data?.detail ||
          apiErr.response?.data?.message ||
          apiErr.message ||
          t("features.cases.uploadScansFailed", "Lỗi khi tải lên file MRI.");
        setErrorMsg(msg);
      } else {
        setErrorMsg(t("features.cases.uploadScansFailed", "Không thể tải lên file scans."));
      }
    }
  };

  const fileInputStyle = {
    display: "flex",
    flexDirection: "column" as const,
    gap: 6,
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid var(--ns-color-surface-hover, #e0e0e0)",
    backgroundColor: "var(--ns-color-surface, #fafafa)",
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        if (!isUploading) onOpenChange(newOpen);
      }}
      title={t("features.cases.uploadTitle")}
      description={t("features.cases.uploadDesc")}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {errorMsg && (
          <Alert tone="error" role="alert">
            {errorMsg}
          </Alert>
        )}

        {isUploading && (
          <Alert tone="info" role="status">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Spinner size="sm" />
              <span>{progressMsg}</span>
            </div>
          </Alert>
        )}

        {/* FLAIR input */}
        <div style={fileInputStyle}>
          <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>
            {t("features.cases.flairFile")} <span style={{ color: "red" }}>*</span>
          </label>
          <input
            type="file"
            accept=".nii,.nii.gz"
            disabled={isUploading}
            required
            onChange={(e) => setFlairFile(e.target.files?.[0] || null)}
          />
          {flairFile && <span style={{ fontSize: "0.75rem", color: "#666" }}>{flairFile.name} ({(flairFile.size / 1024 / 1024).toFixed(2)} MB)</span>}
        </div>

        {/* T1 Native input */}
        <div style={fileInputStyle}>
          <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>
            {t("features.cases.t1File")} <span style={{ color: "red" }}>*</span>
          </label>
          <input
            type="file"
            accept=".nii,.nii.gz"
            disabled={isUploading}
            required
            onChange={(e) => setT1File(e.target.files?.[0] || null)}
          />
          {t1File && <span style={{ fontSize: "0.75rem", color: "#666" }}>{t1File.name} ({(t1File.size / 1024 / 1024).toFixed(2)} MB)</span>}
        </div>

        {/* T1ce Contrast-Enhanced input */}
        <div style={fileInputStyle}>
          <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>
            {t("features.cases.t1ceFile")} <span style={{ color: "red" }}>*</span>
          </label>
          <input
            type="file"
            accept=".nii,.nii.gz"
            disabled={isUploading}
            required
            onChange={(e) => setT1ceFile(e.target.files?.[0] || null)}
          />
          {t1ceFile && <span style={{ fontSize: "0.75rem", color: "#666" }}>{t1ceFile.name} ({(t1ceFile.size / 1024 / 1024).toFixed(2)} MB)</span>}
        </div>

        {/* T2 input */}
        <div style={fileInputStyle}>
          <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>
            {t("features.cases.t2File")} <span style={{ color: "red" }}>*</span>
          </label>
          <input
            type="file"
            accept=".nii,.nii.gz"
            disabled={isUploading}
            required
            onChange={(e) => setT2File(e.target.files?.[0] || null)}
          />
          {t2File && <span style={{ fontSize: "0.75rem", color: "#666" }}>{t2File.name} ({(t2File.size / 1024 / 1024).toFixed(2)} MB)</span>}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={isUploading}
          >
            {t("features.cases.cancel")}
          </Button>
          <Button type="submit" variant="primary" isLoading={isUploading}>
            {t("features.cases.startInference")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
