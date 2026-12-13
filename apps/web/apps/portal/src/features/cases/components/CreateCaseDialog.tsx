import { useState, type FormEvent } from "react";
import { useTranslation } from "@neuroscan/i18n";
import { Button, Dialog, TextField, Textarea, Alert } from "@neuroscan/ui";
import { useCreateCase } from "../hooks/useCreateCase";

export interface CreateCaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (newCaseId: string) => void;
}

export function CreateCaseDialog({ open, onOpenChange, onSuccess }: CreateCaseDialogProps) {
  const { t } = useTranslation();
  const createCaseMutation = useCreateCase();

  const [patientCccd, setPatientCccd] = useState("");
  const [caseNumber, setCaseNumber] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedCccd = patientCccd.trim();
    if (!trimmedCccd) {
      setErrorMsg(t("features.cases.cccdRequired", "Số CCCD Bệnh nhân là bắt buộc."));
      return;
    }

    if (!/^\d{12}$/.test(trimmedCccd)) {
      setErrorMsg(t("features.cases.cccdInvalid12", "Số CCCD phải gồm đúng 12 chữ số."));
      return;
    }

    try {
      const result = await createCaseMutation.mutateAsync({
        patientCccd: trimmedCccd,
        caseNumber: caseNumber.trim() || undefined,
        clinicalNotes: clinicalNotes.trim() || undefined,
      });

      setPatientCccd("");
      setCaseNumber("");
      setClinicalNotes("");
      onOpenChange(false);
      onSuccess?.(result.caseId);
    } catch (err: unknown) {
      if (err && typeof err === "object") {
        const apiErr = err as {
          response?: { data?: { detail?: string; message?: string } };
          message?: string;
        };
        const msg =
          apiErr.response?.data?.detail ||
          apiErr.response?.data?.message ||
          apiErr.message ||
          t("features.cases.cannotCreateCase", "Không thể tạo ca bệnh.");
        setErrorMsg(msg);
      } else {
        setErrorMsg(t("features.cases.cannotCreateCase", "Không thể tạo ca bệnh lâm sàng."));
      }
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("features.cases.createTitle")}
      description={t("features.cases.createDesc")}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {errorMsg && (
          <Alert tone="error" role="alert">
            {errorMsg}
          </Alert>
        )}

        <Alert tone="info" role="status">
          {t("features.cases.patientCccdHelper")}
        </Alert>

        <TextField
          label={t("features.cases.patientCccd")}
          placeholder={t("features.cases.patientCccdPlaceholder")}
          value={patientCccd}
          onChange={(e) => setPatientCccd(e.target.value)}
          maxLength={12}
          required
          autoFocus
        />

        <TextField
          label={t("features.cases.caseNumberOptional")}
          placeholder={t("features.cases.caseNumberPlaceholder")}
          value={caseNumber}
          onChange={(e) => setCaseNumber(e.target.value)}
        />

        <Textarea
          label={t("features.cases.clinicalNotes")}
          placeholder={t("features.cases.clinicalNotesPlaceholder")}
          value={clinicalNotes}
          onChange={(e) => setClinicalNotes(e.target.value)}
          rows={3}
        />

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={createCaseMutation.isPending}
          >
            {t("features.cases.cancel")}
          </Button>
          <Button type="submit" variant="primary" isLoading={createCaseMutation.isPending}>
            {t("features.cases.submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
