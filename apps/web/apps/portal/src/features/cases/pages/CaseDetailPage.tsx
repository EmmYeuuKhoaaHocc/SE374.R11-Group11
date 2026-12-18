import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router";
import { useTranslation } from "@neuroscan/i18n";
import { Button, Card, Badge, Spinner, Alert, Divider } from "@neuroscan/ui";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "../../../app/components/AppLayout";
import { useCaseDetail } from "../hooks/useCaseDetail";
import { caseKeys } from "../hooks/useDoctorCases";
import { subscribeCaseEvents } from "../api/cases.api";
import { UploadScansDialog } from "../components/UploadScansDialog";
import { FinalizeCaseDialog } from "../components/FinalizeCaseDialog";
import { MedicalViewer } from "../components/MedicalViewer";
import { DoctorSegmentationModal } from "../../submissions/components/DoctorSegmentationModal";

export function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: caseItem, isLoading, isError } = useCaseDetail(id || "");

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isFinalizeOpen, setIsFinalizeOpen] = useState(false);
  const [isSubmitSegOpen, setIsSubmitSegOpen] = useState(false);
  const [segSubmitSuccess, setSegSubmitSuccess] = useState(false);
  const [liveAiMsg, setLiveAiMsg] = useState<string | null>(null);

  const unsubscribeRef = useRef<(() => void) | null>(null);

  // Real-time SSE listener when INFERENCE_PENDING
  useEffect(() => {
    if (!id || caseItem?.status !== "INFERENCE_PENDING") {
      unsubscribeRef.current?.();
      setLiveAiMsg(null);
      return;
    }

    unsubscribeRef.current?.();
    unsubscribeRef.current = subscribeCaseEvents(id, (evt) => {
      if (
        evt.type === "inference_queued" ||
        evt.type === "inference_started" ||
        evt.type === "inference_processing" ||
        evt.type === "saving_masks"
      ) {
        setLiveAiMsg(evt.data?.message || t("features.cases.processingSegmentation", "Đang xử lý phân đoạn khối u..."));
      } else if (evt.type === "completed") {
        setLiveAiMsg(null);
        unsubscribeRef.current?.();
        unsubscribeRef.current = null;
        queryClient.invalidateQueries({ queryKey: caseKeys.detail(id) });
      } else if (evt.type === "error") {
        if (evt.data?.message) {
          setLiveAiMsg(evt.data.message);
        }
      }
    });

    return () => {
      unsubscribeRef.current?.();
    };
  }, [id, caseItem?.status, queryClient]);

  if (isLoading) {
    return (
      <AppLayout>
        <div style={{ display: "flex", justifyContent: "center", padding: 64 }}>
          <Spinner size="lg" />
        </div>
      </AppLayout>
    );
  }

  if (isError || !caseItem) {
    return (
      <AppLayout>
        <Alert tone="error" role="alert" style={{ marginBottom: 16 }}>
          {t("features.cases.failedToLoadCase", "Không thể tải dữ liệu hồ sơ ca bệnh.")}
        </Alert>
        <Button variant="secondary" onClick={() => navigate("/")}>
          ← {t("features.cases.backToCases")}
        </Button>
      </AppLayout>
    );
  }

  const statusTone =
    caseItem.status === "FINALIZED"
      ? "success"
      : caseItem.status === "REVIEWED"
      ? "info"
      : caseItem.status === "INFERENCE_PENDING"
      ? "warning"
      : "neutral";

  const hasScans = !!caseItem.scan;
  const isPendingInference = caseItem.status === "INFERENCE_PENDING";
  const isFinalized = caseItem.status === "FINALIZED";

  return (
    <AppLayout>
      {/* Top Navigation & Actions */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <Button variant="secondary" size="sm" onClick={() => navigate("/")}>
          ← {t("features.cases.backToCases")}
        </Button>

        <div style={{ display: "flex", gap: 10 }}>
          {!hasScans && (
            <Button variant="primary" onClick={() => setIsUploadOpen(true)}>
              + {t("features.cases.uploadScans")}
            </Button>
          )}

          {hasScans && !isPendingInference && (caseItem.status === "REVIEWED" || caseItem.status === "FINALIZED") && (
            <Button variant="secondary" onClick={() => setIsSubmitSegOpen(true)}>
              {t("features.submissions.submitSegmentationAction")}
            </Button>
          )}

          {!isFinalized && hasScans && !isPendingInference && (
            <Button variant="primary" onClick={() => setIsFinalizeOpen(true)}>
              {t("features.cases.finalizeCase")}
            </Button>
          )}
        </div>
      </div>

      {/* Case Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <h1 style={{ margin: 0, fontSize: "1.75rem", fontWeight: 700 }}>
              {caseItem.caseNumber}
            </h1>
            <Badge tone={statusTone}>{caseItem.status}</Badge>
            {isFinalized && <Badge tone="success">{t("features.cases.signedCchnBadge", "Đã ký số CCHN")}</Badge>}
          </div>
          <p style={{ margin: "4px 0 0", color: "var(--ns-color-text-muted, #737373)", fontSize: "0.9rem" }}>
            {t("features.cases.createdAt")}: {new Date(caseItem.createdAt).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Live AI Inference Progress Banner */}
      {isPendingInference && (
        <Alert tone="warning" role="status" style={{ marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Spinner size="md" />
            <div>
              <strong>{t("features.cases.runningAiModel", "Đang chạy mô hình AI 3D Residual U-Net (MC Dropout)...")}</strong>
              <div style={{ fontSize: "0.85rem", marginTop: 2 }}>
                {liveAiMsg || t("features.cases.runningAiDesc", "Hệ thống đang chạy 20 lượt phân đoạn UQ và lưu trữ mặt nạ vào SeaweedFS. Trang sẽ tự động cập nhật khi hoàn tất.")}
              </div>
            </div>
          </div>
        </Alert>
      )}

      {segSubmitSuccess && (
        <Alert tone="success" role="status" style={{ marginBottom: 20 }}>
          {t("features.submissions.submitSuccessBanner")}
        </Alert>
      )}

      {/* Top Metadata Grid: Patient & Scans Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginBottom: 24 }}>
        {/* Patient Card */}
        <Card>
          <div style={{ padding: 20 }}>
            <h2 style={{ margin: "0 0 16px", fontSize: "1.15rem", fontWeight: 600 }}>
              {t("features.cases.patientDemographics")}
            </h2>

            <div data-phi="true" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div>
                <span style={{ color: "var(--ns-color-text-muted, #737373)" }}>
                  {t("features.cases.patientName")}:{" "}
                </span>
                <strong>{caseItem.patient?.fullName || "—"}</strong>
              </div>

              <div>
                <span style={{ color: "var(--ns-color-text-muted, #737373)" }}>
                  {t("features.cases.patientCccd")}:{" "}
                </span>
                <span style={{ fontFamily: "monospace", fontWeight: 600 }}>{caseItem.patient?.cccd || "—"}</span>
              </div>

              <div>
                <span style={{ color: "var(--ns-color-text-muted, #737373)" }}>
                  {t("features.cases.dateOfBirth")}:{" "}
                </span>
                <span>{caseItem.patient?.dateOfBirth ? String(caseItem.patient.dateOfBirth) : "—"}</span>
              </div>

              <div>
                <span style={{ color: "var(--ns-color-text-muted, #737373)" }}>
                  {t("features.cases.gender")}:{" "}
                </span>
                <span>{caseItem.patient?.gender || "—"}</span>
              </div>

              <div>
                <span style={{ color: "var(--ns-color-text-muted, #737373)" }}>
                  {t("features.cases.bhytCode")}:{" "}
                </span>
                <span style={{ fontFamily: "monospace" }}>{caseItem.patient?.bhytCode || "—"}</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Clinical Notes & Diagnostic Conclusion Card */}
        <Card>
          <div style={{ padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 600 }}>
                {t("features.cases.diagnosticConclusion")}
              </h2>
              {!isFinalized && hasScans && (
                <Button size="sm" variant="secondary" onClick={() => setIsFinalizeOpen(true)}>
                  {t("features.cases.editOrSign", "Chỉnh sửa / Ký số")}
                </Button>
              )}
            </div>

            <div style={{ whiteSpace: "pre-wrap", marginBottom: 16, fontSize: "0.95rem" }}>
              {caseItem.diagnosticConclusion || t("features.cases.awaitingReview", "Đang chờ bác sĩ xem xét kết quả phân đoạn UQ và đưa ra kết luận chẩn đoán.")}
            </div>

            {caseItem.doctorSignatureCchn && (
              <div style={{ borderTop: "1px dashed var(--ns-color-surface-hover, #e7e7e7)", paddingTop: 12 }}>
                <p style={{ margin: "4px 0", fontSize: "0.85rem", color: "var(--ns-color-text-muted, #737373)" }}>
                  {t("features.cases.doctorSignature")}: <strong>{caseItem.doctorSignatureCchn}</strong>
                </p>
                {caseItem.signedAt && (
                  <p style={{ margin: "4px 0", fontSize: "0.85rem", color: "var(--ns-color-text-muted, #737373)" }}>
                    {t("features.cases.signedAt")}: {new Date(caseItem.signedAt).toLocaleString()}
                  </p>
                )}
              </div>
            )}

            <Divider style={{ margin: "16px 0" }} />

            <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", fontWeight: 600 }}>
              {t("features.cases.clinicalNotes")}
            </h3>
            <div data-phi="true" style={{ fontSize: "0.9rem", color: "var(--ns-color-text-muted, #737373)" }}>
              {caseItem.clinicalNotes || t("features.cases.noPreliminaryNotes", "Không có ghi chú sơ bộ.")}
            </div>
          </div>
        </Card>
      </div>

      {/* Main Medical Viewer (Split View: 2D Slices & 3D Mesh) */}
      {hasScans && (
        <div style={{ marginBottom: 32 }}>
          <MedicalViewer caseId={caseItem.id} caseDetail={caseItem} />
        </div>
      )}

      {/* Upload Scans Empty State when no scans uploaded */}
      {!hasScans && (
        <Card style={{ padding: 48, textAlign: "center", marginBottom: 32 }}>
          <h3 style={{ margin: "0 0 8px", fontSize: "1.25rem", fontWeight: 700 }}>
            {t("features.cases.noMriScansYet", "Chưa có hình ảnh 3D MRI")}
          </h3>
          <p style={{ color: "var(--ns-color-text-muted, #737373)", maxWidth: 480, margin: "0 auto 20px" }}>
            {t("features.cases.uploadMriScansDesc", "Tải lên 4 chuỗi xung đồng quy (FLAIR, T1, T1ce, T2) dạng NIfTI để lưu trữ vào SeaweedFS và khởi chạy phân đoạn khối u não với AI.")}
          </p>
          <Button variant="primary" onClick={() => setIsUploadOpen(true)}>
            + {t("features.cases.uploadScans")}
          </Button>
        </Card>
      )}

      {/* Dialogs */}
      <UploadScansDialog
        caseId={caseItem.id}
        open={isUploadOpen}
        onOpenChange={setIsUploadOpen}
        onUploadSuccess={() => {
          queryClient.invalidateQueries({ queryKey: caseKeys.detail(caseItem.id) });
        }}
      />

      <FinalizeCaseDialog
        caseId={caseItem.id}
        open={isFinalizeOpen}
        onOpenChange={setIsFinalizeOpen}
        currentConclusion={caseItem.diagnosticConclusion || ""}
        onFinalizeSuccess={() => {
          queryClient.invalidateQueries({ queryKey: caseKeys.detail(caseItem.id) });
        }}
      />

      <DoctorSegmentationModal
        caseId={caseItem.id}
        open={isSubmitSegOpen}
        onOpenChange={setIsSubmitSegOpen}
        hasAiP50={!!caseItem.scan?.inference?.p50MaskPath}
        onSubmitted={() => {
          setSegSubmitSuccess(true);
          queryClient.invalidateQueries({ queryKey: caseKeys.detail(caseItem.id) });
        }}
      />
    </AppLayout>
  );
}
