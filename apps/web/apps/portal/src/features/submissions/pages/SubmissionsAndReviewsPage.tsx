import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "@neuroscan/i18n";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  DataTable,
  EmptyState,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type DataTableColumn,
} from "@neuroscan/ui";
import { AppLayout } from "../../../app/components/AppLayout";
import { type SubmittedCaseItem } from "../api/submissions.api";
import { useMySubmissions, usePendingReviews } from "../hooks/useSubmissions";
import { ReviewInspectionModal } from "../components/ReviewInspectionModal";

function getStatusTone(status: string): "success" | "info" | "warning" | "error" | "neutral" {
  switch (status) {
    case "ACCEPTED":
      return "success";
    case "REVIEWER1_ACCEPTED":
      return "info";
    case "IS_PENDING":
      return "warning";
    case "REJECTED":
      return "error";
    default:
      return "neutral";
  }
}

function getPreprocessTone(status: string): "success" | "info" | "warning" | "error" | "neutral" {
  switch (status) {
    case "PREPROCESSED_NPY":
      return "success";
    case "QUEUED":
      return "warning";
    case "FAILED":
      return "error";
    default:
      return "neutral";
  }
}

export function SubmissionsAndReviewsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<"reviews" | "mine">("reviews");
  const [includeCompleted, setIncludeCompleted] = useState(false);
  const [selectedReview, setSelectedReview] = useState<SubmittedCaseItem | null>(null);

  const pendingQuery = usePendingReviews(includeCompleted);
  const mineQuery = useMySubmissions();

  const handleReload = () => {
    void pendingQuery.refetch();
    void mineQuery.refetch();
  };

  const reviewColumns: DataTableColumn<SubmittedCaseItem>[] = [
    {
      id: "caseNumber",
      header: t("features.submissions.colCase"),
      cell: (row) => <strong>{row.caseNumber}</strong>,
    },
    {
      id: "patientName",
      header: t("features.submissions.colPatient"),
      cell: (row) => <span data-phi="true">{row.patientName || "—"}</span>,
    },
    {
      id: "submitter",
      header: t("features.submissions.colSubmitter"),
      cell: (row) => (
        <div>
          <div style={{ fontWeight: 500 }}>{row.submitterName}</div>
          {row.submitterTitleCode && (
            <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{row.submitterTitleCode}</div>
          )}
        </div>
      ),
    },
    {
      id: "stage",
      header: t("features.submissions.colStage"),
      cell: (row) => (
        <Badge tone={row.assignedStageForViewer === "REVIEWER_2" ? "info" : "warning"}>
          {row.assignedStageForViewer === "REVIEWER_2"
            ? t("features.submissions.stageR2")
            : t("features.submissions.stageR1")}
        </Badge>
      ),
    },
    {
      id: "status",
      header: t("features.submissions.colStatus"),
      cell: (row) => (
        <Badge tone={getStatusTone(row.status)}>
          {t(`features.submissions.status_${row.status}`, row.status)}
        </Badge>
      ),
    },
    {
      id: "createdAt",
      header: t("features.submissions.colCreated"),
      cell: (row) => new Date(row.createdAt).toLocaleString(),
    },
    {
      id: "actions",
      header: t("features.submissions.colActions"),
      cell: (row) => (
        <div style={{ display: "flex", gap: 8 }}>
          <Button size="sm" variant="primary" onClick={() => setSelectedReview(row)}>
            {t("features.submissions.inspectAndDecide")}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate(`/cases/${row.caseId}`)}>
            {t("features.submissions.viewCase")}
          </Button>
        </div>
      ),
    },
  ];

  const mySubmissionColumns: DataTableColumn<SubmittedCaseItem>[] = [
    {
      id: "caseNumber",
      header: t("features.submissions.colCase"),
      cell: (row) => <strong>{row.caseNumber}</strong>,
    },
    {
      id: "patientName",
      header: t("features.submissions.colPatient"),
      cell: (row) => <span data-phi="true">{row.patientName || "—"}</span>,
    },
    {
      id: "status",
      header: t("features.submissions.colStatus"),
      cell: (row) => (
        <Badge tone={getStatusTone(row.status)}>
          {t(`features.submissions.status_${row.status}`, row.status)}
        </Badge>
      ),
    },
    {
      id: "reviewers",
      header: t("features.submissions.colReviewers"),
      cell: (row) => (
        <div style={{ fontSize: "0.82rem", display: "flex", flexDirection: "column", gap: 4 }}>
          {row.reviewer1Name && (
            <div>
              <strong>R1:</strong> {row.reviewer1Name} ({row.reviewer1Status})
              {row.reviewer1Note ? ` — "${row.reviewer1Note}"` : ""}
            </div>
          )}
          {row.reviewer2Name && (
            <div>
              <strong>R2:</strong> {row.reviewer2Name} ({row.reviewer2Status})
              {row.reviewer2Note ? ` — "${row.reviewer2Note}"` : ""}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "preprocess",
      header: t("features.submissions.colPreprocess"),
      cell: (row) => (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Badge tone={getPreprocessTone(row.preprocessStatus)}>
            {t(`features.submissions.prep_${row.preprocessStatus}`, row.preprocessStatus)}
          </Badge>
          {row.preprocessError && (
            <span style={{ fontSize: "0.75rem", color: "#dc2626" }}>{row.preprocessError}</span>
          )}
        </div>
      ),
    },
    {
      id: "actions",
      header: t("features.submissions.colActions"),
      cell: (row) => (
        <Button size="sm" variant="secondary" onClick={() => navigate(`/cases/${row.caseId}`)}>
          {t("features.submissions.viewCase")}
        </Button>
      ),
    },
  ];

  const reviews = pendingQuery.data ?? [];
  const mine = mineQuery.data ?? [];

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
            {t("features.submissions.pageTitle")}
          </h1>
          <p style={{ margin: "6px 0 0", color: "var(--ns-color-text-muted, #64748b)" }}>
            {t("features.submissions.pageSubtitle")}
          </p>
        </div>

        <Button
          variant="secondary"
          isLoading={pendingQuery.isFetching || mineQuery.isFetching}
          onClick={handleReload}
        >
          {t("features.submissions.reloadBtn")}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "reviews" | "mine")}>
        <TabsList>
          <TabsTrigger value="reviews">
            {t("features.submissions.tabAssignedReviews")} ({reviews.length})
          </TabsTrigger>
          <TabsTrigger value="mine">
            {t("features.submissions.tabMySubmissions")} ({mine.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reviews">
          <Card style={{ marginTop: 14, padding: 20 }}>
            <div style={{ marginBottom: 14 }}>
              <Checkbox
                label={t("features.submissions.includeCompleted")}
                checked={includeCompleted}
                onChange={(e) => setIncludeCompleted(e.target.checked)}
              />
            </div>

            {pendingQuery.isLoading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: 36 }}>
                <Spinner size="md" />
              </div>
            ) : reviews.length === 0 ? (
              <EmptyState
                title={t("features.submissions.noPendingReviews")}
                description={t("features.submissions.noPendingReviewsDesc")}
              />
            ) : (
              <DataTable
                rows={reviews}
                columns={reviewColumns}
                getRowKey={(row) => row.id}
                caption={t("features.submissions.tabAssignedReviews")}
              />
            )}
          </Card>
        </TabsContent>

        <TabsContent value="mine">
          <Card style={{ marginTop: 14, padding: 20 }}>
            {mineQuery.isLoading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: 36 }}>
                <Spinner size="md" />
              </div>
            ) : mine.length === 0 ? (
              <EmptyState
                title={t("features.submissions.noSubmissionsYet")}
                description={t("features.submissions.noSubmissionsYetDesc")}
              />
            ) : (
              <DataTable
                rows={mine}
                columns={mySubmissionColumns}
                getRowKey={(row) => row.id}
                caption={t("features.submissions.tabMySubmissions")}
              />
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <ReviewInspectionModal
        submission={selectedReview}
        open={!!selectedReview}
        onOpenChange={(open) => {
          if (!open) setSelectedReview(null);
        }}
      />
    </AppLayout>
  );
}
