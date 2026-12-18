import { useTranslation } from "@neuroscan/i18n";
import { Alert, Badge, Button, Card, DataTable, Spinner, type DataTableColumn } from "@neuroscan/ui";
import { AppLayout } from "../../../app/components/AppLayout";
import { type HospitalPractitioner } from "../api/hospital-admin.api";
import { useActivateHospital, useMyHospitalDashboard } from "../hooks/useHospitalAdmin";

export function HospitalAdminPage() {
  const { t } = useTranslation();
  const { data: dashboard, isLoading, isError } = useMyHospitalDashboard();
  const activateMutation = useActivateHospital();

  const columns: DataTableColumn<HospitalPractitioner>[] = [
    {
      id: "fullName",
      header: t("features.hospitalAdmin.colName"),
      cell: (row) => (
        <div>
          <strong>{row.fullName}</strong>
          {row.bytStatus !== "Active" && (
            <div style={{ fontSize: "0.75rem", color: "#b91c1c" }}>
              {t("features.hospitalAdmin.bytSuspendedHint")}
            </div>
          )}
        </div>
      ),
      bold: true,
    },
    {
      id: "cccd",
      header: t("features.hospitalAdmin.colCccd"),
      cell: (row) => <span style={{ fontFamily: "monospace" }}>{row.cccd}</span>,
    },
    {
      id: "maCchn",
      header: t("features.hospitalAdmin.colCchn"),
      cell: (row) => <span style={{ fontFamily: "monospace" }}>{row.maCchn || "—"}</span>,
    },
    {
      id: "maChucDanh",
      header: t("features.hospitalAdmin.colTitleCode"),
      cell: (row) => (
        <Badge tone="info">{row.maChucDanh || "—"}</Badge>
      ),
    },
    {
      id: "tenChucDanh",
      header: t("features.hospitalAdmin.colTitleName"),
      cell: (row) => row.tenChucDanh || "—",
    },
    {
      id: "phamViHoatDong",
      header: t("features.hospitalAdmin.colScope"),
      cell: (row) => row.phamViHoatDong || "—",
    },
    {
      id: "role",
      header: t("features.hospitalAdmin.colRole"),
      cell: (row) => (
        <Badge tone={row.role === "HOSPITAL_ADMIN" ? "warning" : "neutral"}>
          {row.role === "HOSPITAL_ADMIN"
            ? t("features.hospitalAdmin.roleAdmin")
            : t("features.hospitalAdmin.roleDoctor")}
        </Badge>
      ),
    },
    {
      id: "isActive",
      header: t("features.hospitalAdmin.colStatus"),
      align: "right",
      cell: (row) => (
        <Badge tone={row.isActive ? "success" : "warning"}>
          {row.isActive
            ? t("features.hospitalAdmin.accountActive")
            : t("features.hospitalAdmin.accountInactive")}
        </Badge>
      ),
    },
  ];

  if (isLoading) {
    return (
      <AppLayout>
        <div style={{ display: "flex", justifyContent: "center", padding: 64 }}>
          <Spinner size="lg" />
        </div>
      </AppLayout>
    );
  }

  if (isError || !dashboard) {
    return (
      <AppLayout>
        <Alert tone="error" role="alert">
          {t("features.hospitalAdmin.loadError")}
        </Alert>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: "1.75rem", fontWeight: 700 }}>
            {t("features.hospitalAdmin.pageTitle")}
          </h1>
          <p style={{ margin: 0, color: "var(--ns-color-text-muted, #737373)" }}>
            {t("features.hospitalAdmin.pageSubtitle")}
          </p>
        </div>

        {!dashboard.isActive && (
          <Button
            variant="primary"
            isLoading={activateMutation.isPending}
            onClick={() => activateMutation.mutate()}
          >
            {activateMutation.isPending
              ? t("features.hospitalAdmin.activatingBtn")
              : t("features.hospitalAdmin.activateHospitalBtn")}
          </Button>
        )}
      </div>

      {!dashboard.isActive && (
        <Alert tone="warning" role="status" style={{ marginBottom: 20 }}>
          {t("features.hospitalAdmin.activationNotice")}
        </Alert>
      )}

      {activateMutation.isSuccess && (
        <Alert tone="success" role="status" style={{ marginBottom: 20 }}>
          {t("features.hospitalAdmin.activationSuccess")}
        </Alert>
      )}

      {activateMutation.isError && (
        <Alert tone="error" role="alert" style={{ marginBottom: 20 }}>
          {activateMutation.error.message}
        </Alert>
      )}

      {/* Hospital Info & Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: 16, marginBottom: 24 }}>
        <Card>
          <div style={{ padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600 }}>
                {dashboard.name}
              </h2>
              <Badge tone={dashboard.isActive ? "success" : "warning"}>
                {dashboard.isActive
                  ? t("features.hospitalAdmin.statusActive")
                  : t("features.hospitalAdmin.statusPending")}
              </Badge>
            </div>
            <div style={{ fontSize: "0.875rem", color: "var(--ns-color-text-muted, #737373)", display: "flex", flexDirection: "column", gap: 4 }}>
              <div>
                {t("features.hospitalAdmin.facilityCode")}: <strong style={{ fontFamily: "monospace" }}>{dashboard.maCskcb}</strong>
              </div>
              <div>
                {t("features.hospitalAdmin.facilityAddress")}: {dashboard.address}
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ padding: 20 }}>
            <div style={{ fontSize: "0.82rem", color: "var(--ns-color-text-muted, #737373)" }}>
              {t("features.hospitalAdmin.totalDoctors")}
            </div>
            <div style={{ fontSize: "1.85rem", fontWeight: 700, marginTop: 6 }}>
              {dashboard.totalDoctors}
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ padding: 20 }}>
            <div style={{ fontSize: "0.82rem", color: "var(--ns-color-text-muted, #737373)" }}>
              {t("features.hospitalAdmin.activeDoctors")}
            </div>
            <div style={{ fontSize: "1.85rem", fontWeight: 700, marginTop: 6, color: "#15803d" }}>
              {dashboard.activeDoctors}
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ padding: 20 }}>
            <div style={{ fontSize: "0.82rem", color: "var(--ns-color-text-muted, #737373)" }}>
              {t("features.hospitalAdmin.pendingDoctors")}
            </div>
            <div style={{ fontSize: "1.85rem", fontWeight: 700, marginTop: 6, color: "#b45309" }}>
              {dashboard.pendingDoctors}
            </div>
          </div>
        </Card>
      </div>

      <h2 style={{ margin: "0 0 12px", fontSize: "1.15rem", fontWeight: 600 }}>
        {t("features.hospitalAdmin.doctorsTableTitle")}
      </h2>

      <DataTable
        rows={dashboard.doctors}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={false}
      />
    </AppLayout>
  );
}
