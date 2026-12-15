import { useCallback, useEffect, useRef, useState } from "react";
import { Niivue, SLICE_TYPE } from "@niivue/niivue";
import { useTranslation } from "@neuroscan/i18n";
import { Alert, Badge, Button, Dialog, Spinner, Textarea } from "@neuroscan/ui";
import { getCaseFileUrl } from "../../cases/api/cases.api";
import { getSubmissionFileUrl, type SubmittedCaseItem } from "../api/submissions.api";
import { useReviewSubmission } from "../hooks/useSubmissions";
import styles from "./DoctorSegmentationModal.module.css";

export interface ReviewInspectionModalProps {
  submission: SubmittedCaseItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SeqType = "flair" | "t1" | "t1ce" | "t2";

const BRATS_COLORMAP = {
  R: [0, 0, 255, 255, 229, 229, 30, 30],
  G: [0, 0, 230, 230, 57, 57, 136, 136],
  B: [0, 0, 0, 0, 53, 53, 229, 229],
  A: [0, 0, 255, 255, 255, 255, 220, 220],
  I: [0, 10, 11, 127, 128, 212, 213, 255],
};

export function ReviewInspectionModal({
  submission,
  open,
  onOpenChange,
}: ReviewInspectionModalProps) {
  const { t } = useTranslation();
  const reviewMutation = useReviewSubmission();

  const [sequence, setSequence] = useState<SeqType>("flair");
  const [note, setNote] = useState("");
  const [loadingCanvas, setLoadingCanvas] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nvRef = useRef<Niivue | null>(null);

  const loadPreview = useCallback(
    async (item: SubmittedCaseItem, seq: SeqType) => {
      if (!canvasRef.current) return;
      setLoadingCanvas(true);
      setErrorMsg(null);
      try {
        let nv = nvRef.current;
        if (!nv) {
          nv = new Niivue({
            isResizeCanvas: true,
            backColor: [0.04, 0.06, 0.09, 1],
            show3Dcrosshair: false,
            crosshairColor: [0, 0.85, 1, 0.65],
          });
          await nv.attachToCanvas(canvasRef.current);
          nv.addColormap("brats_preview", BRATS_COLORMAP);
          nvRef.current = nv;
        }

        await nv.loadVolumes([
          {
            url: getCaseFileUrl(item.caseId, seq),
            name: `${seq}.nii.gz`,
            colormap: "gray",
            opacity: 1.0,
          },
          {
            url: getSubmissionFileUrl(item.id),
            name: "doctor_seg.nii.gz",
            colormap: "brats_preview",
            opacity: 0.72,
            cal_min: 0,
            cal_max: 3,
          },
        ]);
        nv.setSliceType(SLICE_TYPE.MULTIPLANAR);
        nv.drawScene();
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t("features.cases.errorLoadVolume", "Không thể tải dữ liệu phân vùng để thẩm định."),
        );
      } finally {
        setLoadingCanvas(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (!open || !submission) {
      nvRef.current = null;
      return;
    }
    setNote("");
    setErrorMsg(null);
    const timer = window.setTimeout(() => {
      void loadPreview(submission, sequence);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, submission, sequence, loadPreview]);

  if (!submission) return null;

  const canDecide =
    (submission.assignedStageForViewer === "REVIEWER_1" && submission.status === "IS_PENDING") ||
    (submission.assignedStageForViewer === "REVIEWER_2" && submission.status === "REVIEWER1_ACCEPTED");

  const handleDecision = async (decision: "ACCEPT" | "REJECT") => {
    setErrorMsg(null);
    if (decision === "REJECT" && !note.trim()) {
      setErrorMsg(t("features.submissions.rejectNoteRequired"));
      return;
    }
    try {
      await reviewMutation.mutateAsync({
        submissionId: submission.id,
        decision,
        note,
      });
      onOpenChange(false);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; message?: string } }; message?: string };
      setErrorMsg(apiErr.response?.data?.detail || apiErr.response?.data?.message || apiErr.message || "Error");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!reviewMutation.isPending) onOpenChange(next);
      }}
      title={`${t("features.submissions.reviewModalTitle")} · ${submission.caseNumber}`}
      description={t("features.submissions.reviewModalDesc")}
      contentClassName={styles.wideDialog}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <Badge tone="info">
            {t("features.submissions.colSubmitter")}: {submission.submitterName}{" "}
            {submission.submitterTitleCode ? `(${submission.submitterTitleCode})` : ""}
          </Badge>
          {submission.assignedStageForViewer && (
            <Badge tone="warning">
              {submission.assignedStageForViewer === "REVIEWER_1"
                ? t("features.submissions.stageR1")
                : t("features.submissions.stageR2")}
            </Badge>
          )}
          {submission.reviewer1Name && (
            <Badge tone={submission.reviewer1Status === "ACCEPTED" ? "success" : "neutral"}>
              R1: {submission.reviewer1Name} ({submission.reviewer1Status})
            </Badge>
          )}
        </div>

        {submission.submitterNote && (
          <Alert tone="info">
            <strong>{t("features.submissions.submitterNoteLabel")}:</strong> {submission.submitterNote}
          </Alert>
        )}

        {submission.reviewer1Note && (
          <Alert tone="info">
            <strong>Reviewer 1 Note:</strong> {submission.reviewer1Note}
          </Alert>
        )}

        {errorMsg && (
          <Alert tone="error" role="alert">
            {errorMsg}
          </Alert>
        )}

        <div className={styles.toolbar}>
          <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>
            Base MRI Sequence:
            <select
              value={sequence}
              onChange={(e) => setSequence(e.target.value as SeqType)}
              style={{ marginLeft: 8, padding: "4px 8px", borderRadius: 6 }}
            >
              <option value="flair">FLAIR</option>
              <option value="t1ce">T1ce</option>
              <option value="t1">T1</option>
              <option value="t2">T2</option>
            </select>
          </label>
          <span style={{ fontSize: "0.8rem", marginLeft: "auto" }}>
            <span className={styles.colorSwatch} style={{ backgroundColor: "#FFE600" }} /> ET ·{" "}
            <span className={styles.colorSwatch} style={{ backgroundColor: "#E53935", marginLeft: 6 }} /> TC ·{" "}
            <span className={styles.colorSwatch} style={{ backgroundColor: "#1E88E5", marginLeft: 6 }} /> ED
          </span>
        </div>

        <div className={styles.canvasShell}>
          <canvas ref={canvasRef} className={styles.canvas} />
          {loadingCanvas && (
            <div className={styles.loadingOverlay} role="status">
              <Spinner size="md" />
              <span>{t("features.cases.streamingVolumes")}</span>
            </div>
          )}
        </div>

        {canDecide && (
          <>
            <Textarea
              label={t("features.submissions.reviewDecisionNoteLabel")}
              placeholder={t("features.submissions.reviewDecisionNotePlaceholder")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
            />

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <Button
                variant="secondary"
                disabled={reviewMutation.isPending}
                onClick={() => onOpenChange(false)}
              >
                {t("features.cases.cancel")}
              </Button>
              <Button
                variant="danger"
                isLoading={reviewMutation.isPending}
                onClick={() => void handleDecision("REJECT")}
              >
                {t("features.submissions.rejectBtn")}
              </Button>
              <Button
                variant="primary"
                isLoading={reviewMutation.isPending}
                onClick={() => void handleDecision("ACCEPT")}
              >
                {t("features.submissions.acceptBtn")}
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
