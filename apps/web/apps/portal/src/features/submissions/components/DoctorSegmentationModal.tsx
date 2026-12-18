import { useCallback, useEffect, useRef, useState } from "react";
import { DRAG_MODE, Niivue, SLICE_TYPE } from "@niivue/niivue";
import { useTranslation } from "@neuroscan/i18n";
import {
  Alert,
  Button,
  Dialog,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@neuroscan/ui";
import { getCaseFileUrl } from "../../cases/api/cases.api";
import { useSubmitDoctorSegmentation } from "../hooks/useSubmissions";
import styles from "./DoctorSegmentationModal.module.css";

export interface DoctorSegmentationModalProps {
  caseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasAiP50: boolean;
  onSubmitted?: () => void;
}

type SeqType = "flair" | "t1" | "t1ce" | "t2";
type ActiveTool = "mouse" | 1 | 2 | 3 | 0;

function applyBratsDrawLut(nv: Niivue) {
  if (!nv.drawLut || !nv.drawLut.lut || nv.drawLut.lut.length < 16) return;
  const lut = nv.drawLut.lut;
  lut.fill(0);
  // Label 1 = Enhancing Tumor (ET - Yellow #FFE600)
  lut[1 * 4 + 0] = 255;
  lut[1 * 4 + 1] = 230;
  lut[1 * 4 + 2] = 0;
  lut[1 * 4 + 3] = 255;
  // Label 2 = Necrotic Tumor Core (TC - Red #E53935)
  lut[2 * 4 + 0] = 229;
  lut[2 * 4 + 1] = 57;
  lut[2 * 4 + 2] = 53;
  lut[2 * 4 + 3] = 255;
  // Label 3 = Peritumoral Edema (ED - Blue #1E88E5)
  lut[3 * 4 + 0] = 30;
  lut[3 * 4 + 1] = 136;
  lut[3 * 4 + 2] = 229;
  lut[3 * 4 + 3] = 220;
  nv.drawLut.labels = ["Background", "ET", "TC", "ED"];
}

function getVolumeDimsXYZ(nv: Niivue): [number, number, number] {
  const vol = nv.volumes?.[0];
  const raw = vol?.dimsRAS ?? vol?.hdr?.dims ?? [3, 240, 240, 155];
  return [
    Math.max(1, Math.round(raw[1] ?? 240)),
    Math.max(1, Math.round(raw[2] ?? 240)),
    Math.max(1, Math.round(raw[3] ?? 155)),
  ];
}

function readCurrentVoxXYZ(nv: Niivue, dims: [number, number, number]): [number, number, number] {
  const vox = nv.frac2vox(nv.scene.crosshairPos, 0);
  const clamp = (v: number, maxDim: number) =>
    Math.max(0, Math.min(maxDim - 1, Math.round(Number.isFinite(v) ? v : Math.floor(maxDim / 2))));
  return [clamp(vox[0], dims[0]), clamp(vox[1], dims[1]), clamp(vox[2], dims[2])];
}

function applyToolToNiivue(nv: Niivue, tool: ActiveTool) {
  if (tool === "mouse") {
    nv.setDrawingEnabled(false);
    nv.setMouseEventConfig({
      leftButton: {
        primary: DRAG_MODE.crosshair,
        withShift: DRAG_MODE.pan,
        withCtrl: DRAG_MODE.contrast,
      },
      rightButton: DRAG_MODE.pan,
      centerButton: DRAG_MODE.pan,
    });
  } else {
    // Keep DRAG_MODE.crosshair for leftButton.primary so NiiVue routes mouseDown/mouseMove -> sliceScroll2D -> drawPt/drawPenLine.
    nv.setMouseEventConfig({
      leftButton: {
        primary: DRAG_MODE.crosshair,
        withShift: DRAG_MODE.pan,
      },
      rightButton: DRAG_MODE.contrast,
      centerButton: DRAG_MODE.pan,
    });
    nv.setDrawingEnabled(true);
    nv.setPenValue(tool, true);
  }
}

export function DoctorSegmentationModal({
  caseId,
  open,
  onOpenChange,
  hasAiP50,
  onSubmitted,
}: DoctorSegmentationModalProps) {
  const { t } = useTranslation();
  const submitMutation = useSubmitDoctorSegmentation(caseId);

  const [mode, setMode] = useState<"draw" | "upload">("draw");
  const [sequence, setSequence] = useState<SeqType>("flair");
  const [activeTool, setActiveTool] = useState<ActiveTool>(1);
  const [sliceType, setSliceType] = useState<SLICE_TYPE>(SLICE_TYPE.MULTIPLANAR);
  const [drawOpacity, setDrawOpacity] = useState<number>(0.72);
  const [showCrosshair, setShowCrosshair] = useState<boolean>(true);
  const [dims, setDims] = useState<[number, number, number]>([240, 240, 155]);
  const [slices, setSlices] = useState<[number, number, number]>([120, 120, 77]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [canvasLoading, setCanvasLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nvRef = useRef<Niivue | null>(null);
  const p50BlobRef = useRef<string | null>(null);
  const loadedSeqRef = useRef<SeqType | null>(null);
  const activeToolRef = useRef<ActiveTool>(activeTool);
  activeToolRef.current = activeTool;

  const syncSlicesFromNiivue = useCallback((nv: Niivue) => {
    if (!nv.volumes?.length) return;
    const nextDims = getVolumeDimsXYZ(nv);
    const nextVox = readCurrentVoxXYZ(nv, nextDims);
    setDims(nextDims);
    setSlices(nextVox);
  }, []);

  const initDrawingCanvas = useCallback(
    async (seq: SeqType, seedAiP50: boolean) => {
      if (!canvasRef.current) return;
      setCanvasLoading(true);
      setErrorMsg(null);
      try {
        let nv = nvRef.current;
        if (nv && nv.canvas !== canvasRef.current) {
          nv = null;
          nvRef.current = null;
        }
        if (!nv) {
          nv = new Niivue({
            isResizeCanvas: true,
            backColor: [0.04, 0.06, 0.09, 1],
            show3Dcrosshair: false,
            crosshairColor: [0, 0.85, 1, 0.75],
            crosshairWidth: showCrosshair ? 0.75 : 0,
          });
          nv.onLocationChange = () => {
            if (nvRef.current) {
              syncSlicesFromNiivue(nvRef.current);
            }
          };
          await nv.attachToCanvas(canvasRef.current);
          nv.setDrawOpacity(drawOpacity);
          nvRef.current = nv;
        }

        // Preserve any current drawing bitmap if switching MRI base sequence cleanly when seedAiP50 is false
        const prevDrawing = !seedAiP50 && nv.drawBitmap ? new Uint8Array(nv.drawBitmap) : null;

        const seqUrl = getCaseFileUrl(caseId, seq);
        await nv.loadVolumes([
          {
            url: seqUrl,
            name: `${seq}.nii.gz`,
            colormap: "gray",
            opacity: 1.0,
          },
        ]);

        nv.setSliceType(sliceType);
        nv.setDrawOpacity(drawOpacity);
        nv.setCrosshairWidth(showCrosshair ? 0.75 : 0);

        if (prevDrawing && nv.volumes?.[0]?.img && prevDrawing.length === nv.volumes[0].img.length) {
          nv.createEmptyDrawing();
          nv.drawBitmap = prevDrawing;
          nv.refreshDrawing(true);
        } else if (seedAiP50 && hasAiP50) {
          if (!p50BlobRef.current) {
            const p50Res = await fetch(getCaseFileUrl(caseId, "p50"));
            if (p50Res.ok) {
              const blob = await p50Res.blob();
              p50BlobRef.current = URL.createObjectURL(blob);
            }
          }
          if (p50BlobRef.current) {
            await nv.loadDrawingFromUrl(p50BlobRef.current, false);
          } else {
            nv.createEmptyDrawing();
          }
        } else {
          nv.createEmptyDrawing();
        }

        applyBratsDrawLut(nv);
        nv.drawAddUndoBitmap();
        applyToolToNiivue(nv, activeToolRef.current);
        nv.updateGLVolume();
        nv.drawScene();
        syncSlicesFromNiivue(nv);
        loadedSeqRef.current = seq;
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t("features.cases.errorLoadVolume", "Không thể tải ảnh MRI để chỉnh sửa."),
        );
      } finally {
        setCanvasLoading(false);
      }
    },
    [caseId, drawOpacity, hasAiP50, showCrosshair, sliceType, syncSlicesFromNiivue, t],
  );

  // Initialize when modal opens or MRI base sequence changes (keep canvas mounted across tab switches)
  useEffect(() => {
    if (!open) return;
    if (mode !== "draw") return;
    // Skip re-loading if the canvas already holds this sequence for the active session
    if (nvRef.current && loadedSeqRef.current === sequence && nvRef.current.canvas === canvasRef.current) {
      nvRef.current.resizeListener();
      nvRef.current.drawScene();
      return;
    }
    const isInitialOpen = !nvRef.current;
    const timer = window.setTimeout(() => {
      void initDrawingCanvas(sequence, isInitialOpen);
    }, 60);
    return () => window.clearTimeout(timer);
    // Only run on open/mode/sequence change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, sequence]);

  useEffect(() => {
    if (!open) {
      loadedSeqRef.current = null;
      if (p50BlobRef.current) {
        URL.revokeObjectURL(p50BlobRef.current);
        p50BlobRef.current = null;
      }
      nvRef.current = null;
    }
  }, [open]);

  const handleSelectTool = (tool: ActiveTool) => {
    setActiveTool(tool);
    const nv = nvRef.current;
    if (nv) {
      applyToolToNiivue(nv, tool);
    }
  };

  const handleSliceTypeChange = (next: SLICE_TYPE) => {
    setSliceType(next);
    const nv = nvRef.current;
    if (nv) {
      nv.setSliceType(next);
      nv.drawScene();
    }
  };

  const handleAxisSliceChange = (axis: 0 | 1 | 2, oneBasedSlice: number) => {
    const nv = nvRef.current;
    if (!nv || !nv.volumes?.length) return;
    const maxDim = dims[axis];
    const clampedZeroBased = Math.max(0, Math.min(maxDim - 1, Math.round(oneBasedSlice) - 1));
    const currentVox = readCurrentVoxXYZ(nv, dims);
    const delta: [number, number, number] = [0, 0, 0];
    delta[axis] = clampedZeroBased - currentVox[axis];
    if (delta[0] === 0 && delta[1] === 0 && delta[2] === 0) return;

    nv.moveCrosshairInVox(delta[0], delta[1], delta[2]);
    syncSlicesFromNiivue(nv);
  };

  const handleDrawOpacityChange = (val: number) => {
    setDrawOpacity(val);
    const nv = nvRef.current;
    if (nv) {
      nv.setDrawOpacity(val);
      nv.drawScene();
    }
  };

  const handleToggleCrosshair = (checked: boolean) => {
    setShowCrosshair(checked);
    const nv = nvRef.current;
    if (nv) {
      nv.setCrosshairWidth(checked ? 0.75 : 0);
      nv.drawScene();
    }
  };

  const handleResetSeed = async () => {
    await initDrawingCanvas(sequence, true);
  };

  const handleClearMask = () => {
    const nv = nvRef.current;
    if (!nv) return;
    nv.createEmptyDrawing();
    applyBratsDrawLut(nv);
    nv.drawScene();
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    let fileToSend: File | null = null;

    if (mode === "upload") {
      if (!selectedFile) {
        setErrorMsg(t("features.submissions.missingDrawOrFile"));
        return;
      }
      fileToSend = selectedFile;
    } else {
      const nv = nvRef.current;
      if (!nv || !nv.volumes?.[0] || !nv.drawBitmap) {
        setErrorMsg(t("features.submissions.missingDrawOrFile"));
        return;
      }
      const niftiBytes = await nv.volumes[0].saveToUint8Array("doctor_seg.nii.gz", nv.drawBitmap);
      fileToSend = new File([new Uint8Array(niftiBytes)], `doctor_seg_${caseId.slice(0, 8)}.nii.gz`, {
        type: "application/gzip",
      });
    }

    try {
      await submitMutation.mutateAsync({ file: fileToSend, note });
      setNote("");
      setSelectedFile(null);
      onOpenChange(false);
      onSubmitted?.();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; message?: string } }; message?: string };
      setErrorMsg(apiErr.response?.data?.detail || apiErr.response?.data?.message || apiErr.message || "Error");
    }
  };

  const axisConfigs: Array<{
    axis: 0 | 1 | 2;
    label: string;
    shortCode: string;
    focusSliceType: SLICE_TYPE;
  }> = [
    {
      axis: 0,
      label: t("features.submissions.axisSagittal"),
      shortCode: "X",
      focusSliceType: SLICE_TYPE.SAGITTAL,
    },
    {
      axis: 1,
      label: t("features.submissions.axisCoronal"),
      shortCode: "Y",
      focusSliceType: SLICE_TYPE.CORONAL,
    },
    {
      axis: 2,
      label: t("features.submissions.axisAxial"),
      shortCode: "Z",
      focusSliceType: SLICE_TYPE.AXIAL,
    },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitMutation.isPending) onOpenChange(next);
      }}
      title={t("features.submissions.submitModalTitle")}
      description={t("features.submissions.submitModalDesc")}
      contentClassName={styles.wideDialog}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {errorMsg && (
          <Alert tone="error" role="alert">
            {errorMsg}
          </Alert>
        )}

        <Tabs value={mode} onValueChange={(v) => setMode(v as "draw" | "upload")}>
          <TabsList>
            <TabsTrigger value="draw">{t("features.submissions.tabDrawInBrowser")}</TabsTrigger>
            <TabsTrigger value="upload">{t("features.submissions.tabUploadFile")}</TabsTrigger>
          </TabsList>

          <TabsContent value="draw" forceMount style={{ display: mode === "draw" ? undefined : "none" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
              {/* Primary Toolbar: Navigation Mouse vs Brush Tools + View + Mask Opacity */}
              <div className={styles.toolbar}>
                <div className={styles.toolbarRow}>
                  <span style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                    {t("features.submissions.brushTool")}
                  </span>

                  <Button
                    size="sm"
                    variant={activeTool === "mouse" ? "primary" : "secondary"}
                    aria-pressed={activeTool === "mouse"}
                    onClick={() => handleSelectTool("mouse")}
                  >
                    {t("features.submissions.toolMouse")}
                  </Button>

                  <span className={styles.toolbarDivider} aria-hidden="true" />

                  <Button
                    size="sm"
                    variant={activeTool === 1 ? "primary" : "secondary"}
                    aria-pressed={activeTool === 1}
                    onClick={() => handleSelectTool(1)}
                  >
                    <span className={styles.colorSwatch} style={{ backgroundColor: "#FFE600" }} />
                    {t("features.submissions.labelET")}
                  </Button>
                  <Button
                    size="sm"
                    variant={activeTool === 2 ? "primary" : "secondary"}
                    aria-pressed={activeTool === 2}
                    onClick={() => handleSelectTool(2)}
                  >
                    <span className={styles.colorSwatch} style={{ backgroundColor: "#E53935" }} />
                    {t("features.submissions.labelTC")}
                  </Button>
                  <Button
                    size="sm"
                    variant={activeTool === 3 ? "primary" : "secondary"}
                    aria-pressed={activeTool === 3}
                    onClick={() => handleSelectTool(3)}
                  >
                    <span className={styles.colorSwatch} style={{ backgroundColor: "#1E88E5" }} />
                    {t("features.submissions.labelED")}
                  </Button>
                  <Button
                    size="sm"
                    variant={activeTool === 0 ? "primary" : "secondary"}
                    aria-pressed={activeTool === 0}
                    onClick={() => handleSelectTool(0)}
                  >
                    {t("features.submissions.labelEraser")}
                  </Button>

                  <div style={{ marginLeft: "auto", display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <Button size="sm" variant="secondary" onClick={() => nvRef.current?.drawUndo()}>
                      {t("features.submissions.undoBtn")}
                    </Button>
                    {hasAiP50 && (
                      <Button size="sm" variant="secondary" onClick={() => void handleResetSeed()}>
                        {t("features.submissions.resetAiSeedBtn")}
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={handleClearMask}>
                      {t("features.submissions.clearMaskBtn")}
                    </Button>
                  </div>
                </div>

                {/* Secondary Row: Sequence, View Mode, Crosshair, Mask Opacity */}
                <div className={styles.toolbarRow}>
                  <label style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                    MRI:
                    <select
                      aria-label="Base MRI sequence"
                      value={sequence}
                      onChange={(e) => setSequence(e.target.value as SeqType)}
                      style={{ marginLeft: 6, padding: "4px 8px", borderRadius: 6 }}
                    >
                      <option value="flair">FLAIR</option>
                      <option value="t1ce">T1ce</option>
                      <option value="t1">T1</option>
                      <option value="t2">T2</option>
                    </select>
                  </label>

                  <span className={styles.toolbarDivider} aria-hidden="true" />

                  <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                    {t("features.submissions.viewModeLabel")}
                  </span>
                  <Button
                    size="sm"
                    variant={sliceType === SLICE_TYPE.MULTIPLANAR ? "primary" : "secondary"}
                    onClick={() => handleSliceTypeChange(SLICE_TYPE.MULTIPLANAR)}
                  >
                    {t("features.submissions.view3Axes")}
                  </Button>
                  <Button
                    size="sm"
                    variant={sliceType === SLICE_TYPE.AXIAL ? "primary" : "secondary"}
                    onClick={() => handleSliceTypeChange(SLICE_TYPE.AXIAL)}
                  >
                    Axial (Z)
                  </Button>
                  <Button
                    size="sm"
                    variant={sliceType === SLICE_TYPE.CORONAL ? "primary" : "secondary"}
                    onClick={() => handleSliceTypeChange(SLICE_TYPE.CORONAL)}
                  >
                    Coronal (Y)
                  </Button>
                  <Button
                    size="sm"
                    variant={sliceType === SLICE_TYPE.SAGITTAL ? "primary" : "secondary"}
                    onClick={() => handleSliceTypeChange(SLICE_TYPE.SAGITTAL)}
                  >
                    Sagittal (X)
                  </Button>

                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      marginLeft: "auto",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={showCrosshair}
                      onChange={(e) => handleToggleCrosshair(e.target.checked)}
                    />
                    {t("features.submissions.crosshairToggle")}
                  </label>

                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: "0.82rem",
                      fontWeight: 600,
                    }}
                  >
                    {t("features.submissions.maskOpacityLabel")}:
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={drawOpacity}
                      onChange={(e) => handleDrawOpacityChange(Number(e.target.value))}
                      style={{ width: 78 }}
                    />
                    <span>{Math.round(drawOpacity * 100)}%</span>
                  </label>
                </div>
              </div>

              {/* Roomy NiiVue 2D Canvas */}
              <div className={styles.canvasShell}>
                <canvas
                  ref={canvasRef}
                  className={`${styles.canvas} ${activeTool === "mouse" ? styles.canvasMouseMode : styles.canvasDrawMode}`}
                />
                {canvasLoading && (
                  <div className={styles.loadingOverlay} role="status">
                    <Spinner size="md" />
                    <span>{t("features.cases.streamingVolumes")}</span>
                  </div>
                )}
              </div>

              {/* Direct Per-Axis Slice Navigator (X, Y, Z) */}
              <div className={styles.axisGrid}>
                {axisConfigs.map(({ axis, label, shortCode, focusSliceType }) => {
                  const maxVal = dims[axis];
                  const curOneBased = slices[axis] + 1;
                  const isFocusedAxis = sliceType === focusSliceType;

                  return (
                    <div
                      key={shortCode}
                      className={`${styles.axisCard} ${isFocusedAxis ? styles.axisCardActive : ""}`}
                    >
                      <div className={styles.axisHeader}>
                        <strong>{label}</strong>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span className={styles.axisCounter}>
                            {curOneBased} / {maxVal}
                          </span>
                          <Button
                            size="sm"
                            variant={isFocusedAxis ? "primary" : "secondary"}
                            onClick={() =>
                              handleSliceTypeChange(
                                isFocusedAxis ? SLICE_TYPE.MULTIPLANAR : focusSliceType,
                              )
                            }
                          >
                            {isFocusedAxis
                              ? t("features.submissions.view3Axes")
                              : t("features.submissions.focusAxisBtn")}
                          </Button>
                        </div>
                      </div>

                      <div className={styles.axisControls}>
                        <Button
                          size="sm"
                          variant="secondary"
                          aria-label={`${t("features.submissions.sliceAxisPrev")} ${label}`}
                          disabled={curOneBased <= 1}
                          onClick={() => handleAxisSliceChange(axis, curOneBased - 1)}
                        >
                          -
                        </Button>
                        <input
                          type="range"
                          className={styles.axisSlider}
                          aria-label={label}
                          min={1}
                          max={maxVal}
                          value={curOneBased}
                          onChange={(e) => handleAxisSliceChange(axis, Number(e.target.value))}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          aria-label={`${t("features.submissions.sliceAxisNext")} ${label}`}
                          disabled={curOneBased >= maxVal}
                          onClick={() => handleAxisSliceChange(axis, curOneBased + 1)}
                        >
                          +
                        </Button>
                        <input
                          type="number"
                          className={styles.axisNumberInput}
                          aria-label={`${label} slice number`}
                          min={1}
                          max={maxVal}
                          value={curOneBased}
                          onChange={(e) => {
                            const parsed = Number(e.target.value);
                            if (Number.isFinite(parsed) && parsed >= 1) {
                              handleAxisSliceChange(axis, parsed);
                            }
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: "0.8rem",
                  color: "var(--ns-color-text-muted, #64748b)",
                }}
              >
                {activeTool === "mouse"
                  ? t("features.submissions.drawHintMouse")
                  : t("features.submissions.drawHintBrush")}
              </p>
            </div>
          </TabsContent>

          <TabsContent value="upload">
            <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                {t("features.submissions.uploadLabel")}
                <input
                  type="file"
                  accept=".nii,.nii.gz,application/gzip"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (!file) {
                      setSelectedFile(null);
                      return;
                    }
                    const lower = file.name.toLowerCase();
                    if ((!lower.endsWith(".nii") && !lower.endsWith(".nii.gz")) || file.size === 0) {
                      setErrorMsg(t("features.submissions.uploadHint"));
                      setSelectedFile(null);
                      e.target.value = "";
                      return;
                    }
                    setErrorMsg(null);
                    setSelectedFile(file);
                  }}
                  style={{ display: "block", marginTop: 8 }}
                />
              </label>
              <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--ns-color-text-muted, #64748b)" }}>
                {t("features.submissions.uploadHint")}
              </p>
              {selectedFile && (
                <Alert tone="info" role="status">
                  {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </Alert>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <Textarea
          label={t("features.submissions.submitterNoteLabel")}
          placeholder={t("features.submissions.submitterNotePlaceholder")}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
        />

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <Button
            variant="secondary"
            disabled={submitMutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            {t("features.cases.cancel")}
          </Button>
          <Button
            variant="primary"
            isLoading={submitMutation.isPending}
            disabled={canvasLoading}
            onClick={() => void handleSubmit()}
          >
            {submitMutation.isPending
              ? t("features.submissions.submittingBtn")
              : t("features.submissions.submitSegmentationBtn")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
