import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "@neuroscan/i18n";
import { Button, DataTable, Badge, Spinner, type DataTableColumn } from "@neuroscan/ui";
import { AppLayout } from "../../../app/components/AppLayout";
import { useDoctorCases } from "../hooks/useDoctorCases";
import { CreateCaseDialog } from "../components/CreateCaseDialog";
import type { CaseSummary } from "../api/cases.api";

export function DashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data, isLoading } = useDoctorCases(page, pageSize);

  const columns: DataTableColumn<CaseSummary>[] = [
    {
      id: "caseNumber",
      header: t("features.cases.caseNumber"),
      cell: (row) => <strong>{row.caseNumber}</strong>,
      bold: true,
    },
    {
      id: "patientName",
      header: t("features.cases.patientName"),
      cell: (row) => (
        <span data-phi="true">
          {row.patientName || "—"}
        </span>
      ),
    },
    {
      id: "patientCccd",
      header: t("features.cases.patientCccd"),
      cell: (row) => (
        <span data-phi="true" style={{ fontFamily: "monospace" }}>
          {row.patientCccd || "—"}
        </span>
      ),
    },
    {
      id: "status",
      header: t("features.cases.status"),
      cell: (row) => {
        const tone =
          row.status === "FINALIZED"
            ? "success"
            : row.status === "REVIEWED"
            ? "info"
            : row.status === "INFERENCE_PENDING"
            ? "warning"
            : "neutral";

        return <Badge tone={tone}>{row.status}</Badge>;
      },
    },
    {
      id: "createdAt",
      header: t("features.cases.createdAt"),
      cell: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
    {
      id: "actions",
      header: t("features.cases.actions"),
      align: "right",
      cell: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate(`/cases/${row.id}`)}
        >
          {t("features.cases.viewDetail")}
        </Button>
      ),
    },
  ];

  return (
    <AppLayout>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: "1.75rem", fontWeight: 700 }}>
            {t("features.cases.dashboardTitle")}
          </h1>
          <p style={{ margin: 0, color: "var(--ns-color-text-muted, #737373)" }}>
            {t("features.cases.dashboardSubtitle")}
          </p>
        </div>

        <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
          + {t("features.cases.createCase")}
        </Button>
      </div>

      {isLoading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spinner size="lg" />
        </div>
      ) : (
        <DataTable
          rows={data?.items ?? []}
          columns={columns}
          getRowKey={(row) => row.id}
          loading={isLoading}
          emptyMessage={t("features.cases.noCasesTitle")}
          emptyDescription={t("features.cases.noCasesDesc")}
          pagination={{
            page,
            pageSize,
            totalItems: data?.items?.length ?? 0,
            totalPages: Math.max(1, Math.ceil((data?.items?.length ?? 0) / pageSize)),
            onPageChange: (newPage) => setPage(newPage),
          }}
        />
      )}

      <CreateCaseDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSuccess={(id) => navigate(`/cases/${id}`)}
      />
    </AppLayout>
  );
}

