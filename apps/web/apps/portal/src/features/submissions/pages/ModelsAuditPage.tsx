import { useState } from "react";
import { useTranslation } from "@neuroscan/i18n";
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  DataTable,
  MetricCard,
  Spinner,
  type DataTableColumn,
} from "@neuroscan/ui";
import { AppLayout } from "../../../app/components/AppLayout";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { type ModelVersionItem } from "../api/submissions.api";
import { useModelPipelineOverview, useTriggerContinualTraining } from "../hooks/useSubmissions";

function getModelTone(status: string, isActive: boolean): "success" | "warning" | "error" | "neutral" {
  if (isActive || status === "ACTIVE") return "success";
  if (status === "TRAINING") return "warning";
  if (status === "GATE_REJECTED" || status === "FAILED") return "error";
  return "neutral";
}

export function ModelsAuditPage() {
  const { t } = useTranslation();
  const { data: user } = useCurrentUser();
  const overviewQuery = useModelPipelineOverview();
  const triggerMutation = useTriggerContinualTraining();

  const [forceRun, setForceRun] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const isAdmin = user?.role === "HOSPITAL_ADMIN" || user?.role === "MOH_ADMIN";
  const overview = overviewQuery.data;

  const columns: DataTableColumn<ModelVersionItem>[] = [
    {
      id: "version",
      header: t("features.submissions.colVersion"),
      cell: (row) => (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <strong>{row.version}</strong>
          {row.isActive && <Badge tone="success">PROD</Badge>}
        </div>
      ),
    },
    {
      id: "baseVersion",
      header: t("features.submissions.colBaseVersion"),
      cell: (row) => row.baseVersion || "—",
    },
    {
      id: "status",
      header: t("features.submissions.colModelStatus"),
      cell: (row) => (
        <div>
          <Badge tone={getModelTone(row.status, row.isActive)}>{row.status}</Badge>
          {row.errorMessage && (
            <div style={{ fontSize: "0.75rem", color: "#dc2626", marginTop: 4 }}>{row.errorMessage}</div>
          )}
        </div>
      ),
    },
    {
      id: "dice",
      header: t("features.submissions.colDice"),
      cell: (row) =>
        row.diceMean != null
          ? `${row.diceWt?.toFixed(3) ?? "—"} / ${row.diceTc?.toFixed(3) ?? "—"} / ${row.diceEt?.toFixed(3) ?? "—"} · ${row.diceMean.toFixed(4)}`
          : "—",
    },
    {
      id: "coverage",
      header: t("features.submissions.colCoverage"),
      cell: (row) =>
        row.coverageWt != null
          ? `${(row.coverageWt * 100).toFixed(1)}% / ${((row.coverageTc ?? 0) * 100).toFixed(1)}% / ${((row.coverageEt ?? 0) * 100).toFixed(1)}%`
          : "—",
    },
    {
      id: "lambda",
      header: t("features.submissions.colLambda"),
      cell: (row) => (row.wiseFtLambda != null ? row.wiseFtLambda.toFixed(1) : "—"),
    },
    {
      id: "counts",
      header: t("features.submissions.colCounts"),
      cell: (row) => `${row.newCasesCount} / ${row.replayCasesCount}`,
    },
  ];

  const handleTrigger = async () => {
    setFeedback(null);
    try {
      await triggerMutation.mutateAsync(forceRun);
      setFeedback({ tone: "success", text: t("features.submissions.trainingStartedMsg") });
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; message?: string } }; message?: string };
      setFeedback({
        tone: "error",
        text: apiErr.response?.data?.detail || apiErr.response?.data?.message || apiErr.message || "Error",
      });
    }
  };

  return (
    <AppLayout>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 20,
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.65rem", fontWeight: 700 }}>
            {t("features.submissions.modelsTitle")}
          </h1>
          <p style={{ margin: "6px 0 0", color: "var(--ns-color-text-muted, #64748b)" }}>
            {t("features.submissions.modelsSubtitle")}
          </p>
        </div>

        <Button
          variant="secondary"
          isLoading={overviewQuery.isFetching}
          onClick={() => void overviewQuery.refetch()}
        >
          {t("features.submissions.reloadBtn")}
        </Button>
      </div>

      {feedback && (
        <Alert tone={feedback.tone} role="status" style={{ marginBottom: 16 }}>
          {feedback.text}
        </Alert>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 16,
          marginBottom: 20,
        }}
      >
        <MetricCard
          label={t("features.submissions.activeModelLabel")}
          value={overview?.activeVersion || "v1.0.0"}
          icon={<span aria-hidden="true">AI</span>}
          tone="success"
        />
        <MetricCard
          label={t("features.submissions.readyBatchLabel")}
          value={`${overview?.readyForTrainingCount ?? 0} / ${overview?.minimumBatchThreshold ?? 50}`}
          icon={<span aria-hidden="true">NPY</span>}
          tone={(overview?.readyForTrainingCount ?? 0) >= (overview?.minimumBatchThreshold ?? 50) ? "info" : "neutral"}
        />
      </div>

      {isAdmin && (
        <Card style={{ padding: 18, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <Checkbox
              label={t("features.submissions.forceTrainingHint")}
              checked={forceRun}
              onChange={(e) => setForceRun(e.target.checked)}
            />
            <Button
              variant="primary"
              isLoading={triggerMutation.isPending}
              disabled={overview?.trainingInProgress}
              onClick={() => void handleTrigger()}
            >
              {t("features.submissions.triggerTrainingBtn")}
            </Button>
          </div>
        </Card>
      )}

      <Card style={{ padding: 20 }}>
        {overviewQuery.isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 36 }}>
            <Spinner size="md" />
          </div>
        ) : (
          <DataTable
            rows={overview?.versions ?? []}
            columns={columns}
            getRowKey={(row) => row.id}
            caption={t("features.submissions.modelsTitle")}
          />
        )}
      </Card>
    </AppLayout>
  );
}
