import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { Niivue, NVImage, SLICE_TYPE } from "@niivue/niivue";
import { useTranslation } from "@neuroscan/i18n";
import { Card, Badge, Button, Spinner, Alert } from "@neuroscan/ui";
import { getCaseFileUrl, type CaseDetail, type UQMetrics } from "../api/cases.api";
import { getSubmissionFileUrl } from "../../submissions/api/submissions.api";
import { UQVolumeCdfChart } from "./UQVolumeCdfChart";
import styles from "./MedicalViewer.module.css";

export interface MedicalViewerProps {
  caseId: string;
  caseDetail: CaseDetail;
}

// BraTS Piecewise Continuous Step Colormap (Fallback if interpolated)
// Label 0: Background (0..10 transparent)
// Label 1: Enhancing Tumor (ET) (11..127 Yellow #FFE600)
// Label 2: Necrotic Tumor Core (NCR/TC) (128..212 Red #E53935)
// Label 3: Peritumoral Edema (ED/WT) (213..255 Blue #1E88E5)
const BRATS_COLORMAP = {
  R: [0, 0, 255, 255, 229, 229, 30, 30],
  G: [0, 0, 230, 230, 57, 57, 136, 136],
  B: [0, 0, 0, 0, 53, 53, 229, 229],
  A: [0, 0, 255, 255, 255, 255, 220, 220],
  I: [0, 10, 11, 127, 128, 212, 213, 255],
};

// Discrete Label Colormap for Exact Multi-Label Segmentation Voxels (3D & Base 2D)
const BRATS_LABEL_COLORMAP = {
  R: [0, 255, 229, 30],
  G: [0, 230, 57, 136],
  B: [0, 0, 53, 229],
  A: [0, 255, 255, 220],
  I: [0, 1, 2, 3],
  labels: ["Background", "Enhancing Tumor (ET)", "Tumor Core (TC)", "Peritumoral Edema (ED)"],
};

type SequenceType = "flair" | "t1" | "t1ce" | "t2";
type PresetMode = "full" | "tumor_only" | "margins";
type Modality = "WT" | "TC" | "ET";
type ContourModality = "NONE" | Modality;

// Distinct clinical color palettes for each modality's 3 contours (P95 bottom, P50 middle, P05 top)
const CONTOUR_PALETTES: Record<
  Modality,
  {
    p95: { rgb: [number, number, number]; hex: string };
    p50: { rgb: [number, number, number]; hex: string };
    p05: { rgb: [number, number, number]; hex: string };
  }
> = {
  WT: {
    p95: { rgb: [100, 181, 246], hex: "#64B5F6" }, // Light Sky Blue (Outer Bound P95)
    p50: { rgb: [30, 136, 229], hex: "#1E88E5" },  // Royal Blue (Median P50)
    p05: { rgb: [13, 71, 161], hex: "#0D47A1" },   // Deep Navy (Dense Core P05)
  },
  TC: {
    p95: { rgb: [255, 138, 101], hex: "#FF8A65" }, // Coral Light Red (Outer Bound P95)
    p50: { rgb: [229, 57, 53], hex: "#E53935" },   // Vivid Crimson Red (Median P50)
    p05: { rgb: [183, 28, 28], hex: "#B71C1C" },   // Deep Maroon (Dense Core P05)
  },
  ET: {
    p95: { rgb: [255, 238, 88], hex: "#FFEE58" },  // Bright Lemon Yellow (Outer Bound P95)
    p50: { rgb: [255, 179, 0], hex: "#FFB300" },   // Pure Sun Amber (Median P50)
    p05: { rgb: [255, 109, 0], hex: "#FF6D00" },   // Deep Orange (Dense Core P05)
  },
};

/**
 * Checks if a voxel label matches the target modality:
 * - WT: Any tumor voxel > 0 (ET: 1, NCR: 2, ED: 3 - Toàn bộ u)
 * - TC: Necrotic Core / Lõi u (NCR: 2 - Red)
 * - ET: Enhancing Tumor / U ngấm thuốc (ET: 1 - Yellow)
 */
function isVoxelInModality(val: number, modality: Modality): boolean {
  if (val === 0) return false;
  if (modality === "WT") return val > 0;
  if (modality === "TC") return val === 2;
  if (modality === "ET") return val === 1;
  return false;
}

type TypedVoxelArray =
  | Float32Array
  | Uint8Array
  | Int16Array
  | Float64Array
  | Uint16Array
  | Int32Array
  | Uint32Array;

/**
 * Safely extracts dimensions [3, nx, ny, nz] from an NVImage
 */
function getVolumeDims(vol: NVImage): number[] {
  if (vol?.hdr?.dims && Array.isArray(vol.hdr.dims)) return vol.hdr.dims;
  if (vol?.dimsRAS && Array.isArray(vol.dimsRAS)) return [3, vol.dimsRAS[1], vol.dimsRAS[2], vol.dimsRAS[3]];
  if (vol?.dims && Array.isArray(vol.dims)) return vol.dims;
  return [3, 240, 240, 155];
}

/**
 * Extracts contour boundaries or solid core for a specific modality in 3D.
 * Clears interior voxels so underlying MRI scan & other layers remain visible.
 * Uses distance thickness to ensure outer boundaries (P95) and contours (P50)
 * are prominent and continuous across any multiplanar slice interpolation without vanishing.
 */
function extractBoundaryMask(
  sourceImg: TypedVoxelArray | Uint8Array,
  targetImg: TypedVoxelArray | Uint8Array,
  dims: number[],
  modality: Modality,
  thickness: number = 1,
  isSolidCore: boolean = false
) {
  const nx = dims[1];
  const ny = dims[2];
  const nz = dims[3];
  if (!nx || !ny || !nz) return;

  const sliceSize = nx * ny;

  for (let z = 0; z < nz; z++) {
    const zOffset = z * sliceSize;
    for (let y = 0; y < ny; y++) {
      const yOffset = zOffset + y * nx;
      for (let x = 0; x < nx; x++) {
        const idx = yOffset + x;
        const val = sourceImg[idx];
        if (!isVoxelInModality(val, modality)) {
          targetImg[idx] = 0;
          continue;
        }

        // For P05 solid core: all interior voxels are filled
        if (isSolidCore) {
          targetImg[idx] = 1;
          continue;
        }

        // Boundary check within given distance thickness:
        // A voxel is a boundary if any neighbor within 'thickness' is outside this modality
        let isBoundary = false;
        for (let dz = -thickness; dz <= thickness && !isBoundary; dz++) {
          const nzIdx = z + dz;
          if (nzIdx < 0 || nzIdx >= nz) {
            isBoundary = true;
            break;
          }
          for (let dy = -thickness; dy <= thickness && !isBoundary; dy++) {
            const nyIdx = y + dy;
            if (nyIdx < 0 || nyIdx >= ny) {
              isBoundary = true;
              break;
            }
            for (let dx = -thickness; dx <= thickness && !isBoundary; dx++) {
              const nxIdx = x + dx;
              if (nxIdx < 0 || nxIdx >= nx) {
                isBoundary = true;
                break;
              }
              const nIdx = nzIdx * sliceSize + nyIdx * nx + nxIdx;
              if (!isVoxelInModality(sourceImg[nIdx], modality)) {
                isBoundary = true;
                break;
              }
            }
          }
        }

        targetImg[idx] = isBoundary ? 1 : 0;
      }
    }
  }
}

export function MedicalViewer({ caseId, caseDetail }: MedicalViewerProps) {
  const { t } = useTranslation();

  const canvas2DRef = useRef<HTMLCanvasElement | null>(null);
  const canvas3DRef = useRef<HTMLCanvasElement | null>(null);

  const nv2DRef = useRef<Niivue | null>(null);
  const nv3DRef = useRef<Niivue | null>(null);

  // In-memory cache for downloaded blob URLs (prevents redundant server fetches)
  const blobCacheRef = useRef<Map<string, string>>(new Map());

  // Pristine raw mask data buffers (unmodified source of truth)
  const rawP95Ref = useRef<Uint8Array | null>(null);
  const rawP50Ref = useRef<Uint8Array | null>(null);
  const rawP05Ref = useRef<Uint8Array | null>(null);

  const [activeSequence, setActiveSequence] = useState<SequenceType>("flair");
  const [sliceType, setSliceType] = useState<SLICE_TYPE>(SLICE_TYPE.MULTIPLANAR);
  const [segmentationSource, setSegmentationSource] = useState<"ai" | "doctor">("ai");

  // 2D Uncertainty Contour Modality (only 1 modality at a time to prevent clutter)
  const [activeContourModality, setActiveContourModality] = useState<ContourModality>("NONE");

  // 3D Controls
  const [showBrainAnatomy, setShowBrainAnatomy] = useState(true);
  const [brainOpacity, setBrainOpacity] = useState(0.75);
  const [showP50, setShowP50] = useState(true);
  const [showP05Core, setShowP05Core] = useState(false);
  const [p05Opacity, setP05Opacity] = useState(0.60);
  const [showP95Shell, setShowP95Shell] = useState(true);
  const [p95Opacity, setP95Opacity] = useState(0.18);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const inferenceTaskId = caseDetail.scan?.inference?.taskId || null;
  const acceptedSubmission = caseDetail.acceptedSubmission || null;
  const effectiveSource = acceptedSubmission && segmentationSource === "doctor" ? "doctor" : "ai";
  const isInferenceReady = Boolean(
    caseDetail.status !== "INFERENCE_PENDING" &&
      caseDetail.scan?.inference?.p05MaskPath &&
      caseDetail.scan?.inference?.p50MaskPath &&
      caseDetail.scan?.inference?.p95MaskPath
  );

  // Parse UQ metrics from inference JSON
  const uqMetrics: UQMetrics | null = useMemo(() => {
    if (!caseDetail.scan?.inference?.metricsJson) return null;
    try {
      return JSON.parse(caseDetail.scan.inference.metricsJson);
    } catch {
      return null;
    }
  }, [caseDetail.scan]);

  // Download and cache file as object URL (masks keyed by taskId so re-runs reload cleanly)
  const getCachedBlobUrl = useCallback(
    async (fileType: "flair" | "t1" | "t1ce" | "t2" | "p05" | "p50" | "p95"): Promise<string> => {
      const isMask = fileType === "p05" || fileType === "p50" || fileType === "p95";
      const key = isMask ? `${caseId}:${inferenceTaskId || "latest"}:${fileType}` : `${caseId}:${fileType}`;
      const existing = blobCacheRef.current.get(key);
      if (existing) return existing;

      const directUrl = getCaseFileUrl(caseId, fileType);
      const res = await fetch(directUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${fileType}`);
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      blobCacheRef.current.set(key, objUrl);
      return objUrl;
    },
    [caseId, inferenceTaskId]
  );

  // Cleanup object URLs on unmount or caseId switch
  useEffect(() => {
    const cache = blobCacheRef.current;
    return () => {
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, [caseId]);

  // Dynamic contour update for active modality (WT, TC, ET, or NONE)
  const renderContoursForModality = useCallback((modality: ContourModality) => {
    const nv2 = nv2DRef.current;
    if (!nv2 || nv2.volumes.length < 5) return;

    if (modality === "NONE") {
      // Display gốc: Base P50 visible with all 3 BraTS regions (ET yellow, TC red, ED/WT blue)
      nv2.volumes[1].opacity = 0.85;
      nv2.volumes[2].opacity = 0.0;
      nv2.volumes[3].opacity = 0.0;
      nv2.volumes[4].opacity = 0.0;
      nv2.updateGLVolume();
      nv2.drawScene();
      return;
    }

    const rawP95 = rawP95Ref.current;
    const rawP50 = rawP50Ref.current;
    const rawP05 = rawP05Ref.current;
    if (!rawP95 || !rawP50 || !rawP05) return;

    const volP95 = nv2.volumes[2];
    const volP50 = nv2.volumes[3];
    const volP05 = nv2.volumes[4];

    const dims95 = getVolumeDims(volP95);
    const dims50 = getVolumeDims(volP50);
    const dims05 = getVolumeDims(volP05);

    // Compute boundaries strictly from pristine raw source buffers
    // P95: thickness 2 (prominent outer boundary, guaranteed visible on all MPR slices)
    // P50: thickness 1 (clean median contour line)
    // P05: solid inner core
    extractBoundaryMask(rawP95, volP95.img!, dims95, modality, 2, false);
    extractBoundaryMask(rawP50, volP50.img!, dims50, modality, 1, false);
    extractBoundaryMask(rawP05, volP05.img!, dims05, modality, 1, true);

    // Clear colormapLabel so NiiVue uses standard multi-volume colormapTexture pipeline
    volP95.colormapLabel = null;
    volP50.colormapLabel = null;
    volP05.colormapLabel = null;

    volP95.colormap = `cmap_${modality}_p95`;
    volP50.colormap = `cmap_${modality}_p50`;
    volP05.colormap = `cmap_${modality}_p05`;

    volP95.cal_min = 0;
    volP95.cal_max = 1;
    volP50.cal_min = 0;
    volP50.cal_max = 1;
    volP05.cal_min = 0;
    volP05.cal_max = 1;

    // Hide base 3-color P50 so ONLY the selected modality is rendered
    nv2.volumes[1].opacity = 0.0;

    // Strict physical order: 95 at bottom, 50 in middle, 05 on top
    nv2.volumes[2].opacity = 1.0;
    nv2.volumes[3].opacity = 1.0;
    nv2.volumes[4].opacity = 0.65;

    nv2.updateGLVolume();
    nv2.drawScene();
  }, []);

  // Handle user selecting contour modality
  const handleSelectContourModality = (modality: ContourModality) => {
    setActiveContourModality(modality);
    renderContoursForModality(modality);
  };

  // Load and apply volumes for both viewers (only triggers on mount, caseId, or activeSequence change)
  useEffect(() => {
    let isCancelled = false;

    async function loadAllVolumes() {
      if (!canvas2DRef.current || !canvas3DRef.current) return;

      setIsLoading(true);
      setLoadError(null);

      try {
        // 1. Setup 2D Viewer Instance if not created
        if (!nv2DRef.current) {
          const nv2 = new Niivue({
            isColorbar: false,
            backColor: [0.03, 0.03, 0.05, 1],
            crosshairColor: [0.2, 0.8, 0.2, 0.8],
          });
          nv2.opts.multiplanarPadPixels = 0;
          nv2.opts.multiplanarForceRender = true;
          nv2.attachToCanvas(canvas2DRef.current);
          nv2.addColormap("brats_palette", BRATS_COLORMAP);

          // Register colormaps for each modality's 3 contours
          (["WT", "TC", "ET"] as const).forEach((m) => {
            const p = CONTOUR_PALETTES[m];
            nv2.addColormap(`cmap_${m}_p95`, { R: [0, p.p95.rgb[0]], G: [0, p.p95.rgb[1]], B: [0, p.p95.rgb[2]], A: [0, 255], I: [0, 255] });
            nv2.addColormap(`cmap_${m}_p50`, { R: [0, p.p50.rgb[0]], G: [0, p.p50.rgb[1]], B: [0, p.p50.rgb[2]], A: [0, 255], I: [0, 255] });
            nv2.addColormap(`cmap_${m}_p05`, { R: [0, p.p05.rgb[0]], G: [0, p.p05.rgb[1]], B: [0, p.p05.rgb[2]], A: [0, 255], I: [0, 255] });
          });

          nv2DRef.current = nv2;
        }

        // 2. Setup 3D Viewer Instance if not created
        if (!nv3DRef.current) {
          const nv3 = new Niivue({
            isColorbar: false,
            backColor: [0.03, 0.03, 0.05, 1],
            isOrientCube: true,
          });
          nv3.attachToCanvas(canvas3DRef.current);
          nv3.addColormap("brats_palette", BRATS_COLORMAP);
          nv3DRef.current = nv3;
        }

        const nv2D = nv2DRef.current;
        const nv3D = nv3DRef.current;

        nv2D.setSliceType(sliceType);
        nv3D.setSliceType(SLICE_TYPE.RENDER);

        // Fetch base MRI sequence first; only fetch tumor masks once inference has completed
        const baseScanBlobUrl = await getCachedBlobUrl(activeSequence);
        if (isCancelled) return;

        if (effectiveSource === "doctor" && acceptedSubmission) {
          rawP95Ref.current = null;
          rawP50Ref.current = null;
          rawP05Ref.current = null;

          const docKey = `doc:${acceptedSubmission.id}`;
          let docBlobUrl = blobCacheRef.current.get(docKey);
          if (!docBlobUrl) {
            const res = await fetch(getSubmissionFileUrl(acceptedSubmission.id));
            if (!res.ok) throw new Error(`HTTP ${res.status} fetching accepted doctor segmentation`);
            const blob = await res.blob();
            docBlobUrl = URL.createObjectURL(blob);
            blobCacheRef.current.set(docKey, docBlobUrl);
          }

          if (isCancelled) return;

          const docVolumes2D = [
            { url: baseScanBlobUrl, name: `${activeSequence}.nii.gz`, colormap: "gray", opacity: 1.0 },
            { url: docBlobUrl, name: "doctor_accepted.nii.gz", colormap: "brats_palette", opacity: 0.85 },
          ];
          const docVolumes3D = [
            {
              url: baseScanBlobUrl,
              name: `${activeSequence}.nii.gz`,
              colormap: "gray",
              opacity: showBrainAnatomy ? brainOpacity : 0.0,
            },
            {
              url: docBlobUrl,
              name: "doctor_accepted.nii.gz",
              colormap: "brats_palette",
              opacity: showP50 ? 0.90 : 0.0,
            },
          ];

          await Promise.all([nv2D.loadVolumes(docVolumes2D), nv3D.loadVolumes(docVolumes3D)]);
          if (isCancelled) return;

          if (nv2D.volumes.length >= 2) {
            nv2D.volumes[1].setColormapLabel(BRATS_LABEL_COLORMAP);
            nv2D.volumes[1].cal_min = 0;
            nv2D.volumes[1].cal_max = 3;
          }
          if (nv3D.volumes.length >= 2) {
            nv3D.volumes[1].setColormapLabel(BRATS_LABEL_COLORMAP);
            nv3D.volumes[1].cal_min = 0;
            nv3D.volumes[1].cal_max = 3;
          }
        } else if (!isInferenceReady) {
          rawP95Ref.current = null;
          rawP50Ref.current = null;
          rawP05Ref.current = null;

          const baseOnly2D = [
            { url: baseScanBlobUrl, name: `${activeSequence}.nii.gz`, colormap: "gray", opacity: 1.0 },
          ];
          const baseOnly3D = [
            {
              url: baseScanBlobUrl,
              name: `${activeSequence}.nii.gz`,
              colormap: "gray",
              opacity: showBrainAnatomy ? brainOpacity : 0.0,
            },
          ];

          await Promise.all([nv2D.loadVolumes(baseOnly2D), nv3D.loadVolumes(baseOnly3D)]);
          if (isCancelled) return;
        } else {
          const [p50BlobUrl, p95BlobUrl, p05BlobUrl] = await Promise.all([
            getCachedBlobUrl("p50"),
            getCachedBlobUrl("p95"),
            getCachedBlobUrl("p05"),
          ]);

          if (isCancelled) return;

          // 2D Volumes:
          // Volume 0: Base MRI Scan (Grayscale)
          // Volume 1: P50 Tumor Mask (ET=Yellow, TC=Red, WT=Blue - Always displayed as base segmentation)
          // Volume 2: P95 Contour Layer (at bottom / đáy)
          // Volume 3: P50 Contour Layer (in middle / ở giữa)
          // Volume 4: P05 Contour Layer (on top / trên cùng)
          const volumes2D = [
            { url: baseScanBlobUrl, name: `${activeSequence}.nii.gz`, colormap: "gray", opacity: 1.0 },
            { url: p50BlobUrl, name: "p50_base.nii.gz", colormap: "brats_palette", opacity: 0.85 },
            { url: p95BlobUrl, name: "contour_p95.nii.gz", colormap: "cmap_WT_p95", opacity: activeContourModality !== "NONE" ? 1.0 : 0.0 },
            { url: p50BlobUrl, name: "contour_p50.nii.gz", colormap: "cmap_WT_p50", opacity: activeContourModality !== "NONE" ? 1.0 : 0.0 },
            { url: p05BlobUrl, name: "contour_p05.nii.gz", colormap: "cmap_WT_p05", opacity: activeContourModality !== "NONE" ? 1.0 : 0.0 },
          ];

          // 3D Volumes:
          // Volume 0: Brain Anatomy Scan
          // Volume 1: P50 Median Tumor Mesh (BraTS: ET=Yellow, TC=Red, ED=Blue)
          // Volume 2: P95 Infiltration Shell (Copper)
          // Volume 3: P05 Dense Core (Green)
          const volumes3D = [
            {
              url: baseScanBlobUrl,
              name: `${activeSequence}.nii.gz`,
              colormap: "gray",
              opacity: showBrainAnatomy ? brainOpacity : 0.0,
            },
            {
              url: p50BlobUrl,
              name: "p50.nii.gz",
              colormap: "brats_palette",
              opacity: showP50 ? 0.90 : 0.0,
            },
            {
              url: p95BlobUrl,
              name: "p95.nii.gz",
              colormap: "copper",
              opacity: showP95Shell ? p95Opacity : 0.0,
            },
            {
              url: p05BlobUrl,
              name: "p05.nii.gz",
              colormap: "green",
              opacity: showP05Core ? p05Opacity : 0.0,
            },
          ];

          await Promise.all([nv2D.loadVolumes(volumes2D), nv3D.loadVolumes(volumes3D)]);

          if (isCancelled) return;

          // Apply discrete label mapping to 2D P50 base segmentation (ET: Yellow, TC: Red, WT: Blue)
          if (nv2D.volumes.length >= 2) {
            nv2D.volumes[1].setColormapLabel(BRATS_LABEL_COLORMAP);
            nv2D.volumes[1].cal_min = 0;
            nv2D.volumes[1].cal_max = 3;
          }

          // Cache pristine raw mask buffers for dynamic contour extraction
          if (nv2D.volumes.length >= 5) {
            rawP95Ref.current = new Uint8Array(nv2D.volumes[2].img!);
            rawP50Ref.current = new Uint8Array(nv2D.volumes[1].img!);
            rawP05Ref.current = new Uint8Array(nv2D.volumes[4].img!);

            if (activeContourModality !== "NONE") {
              renderContoursForModality(activeContourModality);
            } else {
              nv2D.volumes[1].opacity = 0.85;
              nv2D.volumes[2].opacity = 0.0;
              nv2D.volumes[3].opacity = 0.0;
              nv2D.volumes[4].opacity = 0.0;
              nv2D.updateGLVolume();
              nv2D.drawScene();
            }
          }

          // Apply discrete label mapping to 3D P50 volume
          if (nv3D.volumes.length >= 2) {
            nv3D.volumes[1].setColormapLabel(BRATS_LABEL_COLORMAP);
            nv3D.volumes[1].cal_min = 0;
            nv3D.volumes[1].cal_max = 3;
          }
        }

        // Threshold out low-intensity air background noise for cleaner brain silhouette
        if (nv3D.volumes.length >= 1) {
          const v0 = nv3D.volumes[0];
          if (v0.global_max && v0.global_max > 0) {
            v0.cal_min = (v0.global_max ?? 100) * 0.05;
            v0.cal_max = (v0.global_max ?? 100) * 0.60;
          }
        }

        // Zoom 3D scene to fill viewport and set clinical default angle
        nv3D.scene.renderAzimuth = 125;
        nv3D.scene.renderElevation = 18;
        nv3D.setScale(1.25);
        nv3D.updateGLVolume();
        nv3D.drawScene();
        nv2D.drawScene();
      } catch (err: unknown) {
        console.error("Failed to load medical volumes in NiiVue:", err);
        if (!isCancelled) {
          setLoadError(
            t(
              "features.cases.errorLoadVolume",
              "Không thể tải tập tin thể tích MRI từ storage. Vui lòng kiểm tra kết nối mạng."
            )
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadAllVolumes();

    return () => {
      isCancelled = true;
    };
  }, [caseId, activeSequence, isInferenceReady, effectiveSource, acceptedSubmission, getCachedBlobUrl, t, renderContoursForModality]);

  // Window resize observer to ensure canvases always expand to 100% container width
  useEffect(() => {
    function handleResize() {
      nv2DRef.current?.resizeListener();
      nv3DRef.current?.resizeListener();
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Instant 2D Slice Mode switch without network requests
  const handleSliceTypeChange = (newSliceType: SLICE_TYPE) => {
    setSliceType(newSliceType);
    if (nv2DRef.current) {
      nv2DRef.current.setSliceType(newSliceType);
      nv2DRef.current.drawScene();
    }
  };

  // 3D Clinical Presets
  const apply3DPreset = (mode: PresetMode) => {
    const nv3 = nv3DRef.current;
    if (!nv3 || nv3.volumes.length < 4) return;

    if (mode === "full") {
      setShowBrainAnatomy(true);
      setBrainOpacity(0.75);
      setShowP50(true);
      setShowP05Core(false);
      setShowP95Shell(true);
      setP95Opacity(0.18);

      nv3.setOpacity(0, 0.18);
      nv3.setOpacity(1, 0.85);
      nv3.setOpacity(2, 0.18);
      nv3.setOpacity(3, 0.0);
    } else if (mode === "tumor_only") {
      setShowBrainAnatomy(false);
      setShowP50(true);
      setShowP05Core(false);
      setShowP95Shell(false);

      nv3.setOpacity(0, 0.0);
      nv3.setOpacity(1, 1.0);
      nv3.setOpacity(2, 0.0);
      nv3.setOpacity(3, 0.0);
    } else if (mode === "margins") {
      setShowBrainAnatomy(true);
      setBrainOpacity(0.10);
      setShowP50(true);
      setShowP05Core(true);
      setP05Opacity(0.65);
      setShowP95Shell(true);
      setP95Opacity(0.25);

      nv3.setOpacity(0, 0.10);
      nv3.setOpacity(1, 0.60);
      nv3.setOpacity(2, 0.25);
      nv3.setOpacity(3, 0.65);
    }
    nv3.updateGLVolume();
    nv3.drawScene();
  };

  // Instant 3D Brain Anatomy Toggle & Opacity (0 network calls)
  const handleToggleBrainAnatomy = (checked: boolean) => {
    setShowBrainAnatomy(checked);
    const nv3 = nv3DRef.current;
    if (nv3 && nv3.volumes.length > 0) {
      nv3.setOpacity(0, checked ? brainOpacity : 0);
      nv3.updateGLVolume();
    }
  };

  const handleBrainOpacityChange = (val: number) => {
    setBrainOpacity(val);
    const nv3 = nv3DRef.current;
    if (nv3 && nv3.volumes.length > 0 && showBrainAnatomy) {
      nv3.setOpacity(0, val);
      nv3.updateGLVolume();
    }
  };

  // Instant 3D P50 Tumor Toggle (0 network calls)
  const handleToggleP50 = (checked: boolean) => {
    setShowP50(checked);
    const nv3 = nv3DRef.current;
    if (nv3 && nv3.volumes.length > 1) {
      nv3.setOpacity(1, checked ? 0.90 : 0);
      nv3.updateGLVolume();
    }
  };

  // Instant 3D P05 Dense Core Toggle & Opacity (0 network calls)
  const handleToggleP05 = (checked: boolean) => {
    setShowP05Core(checked);
    const nv3 = nv3DRef.current;
    if (nv3 && nv3.volumes.length > 3) {
      nv3.setOpacity(3, checked ? p05Opacity : 0);
      nv3.updateGLVolume();
    }
  };

  const handleP05OpacityChange = (val: number) => {
    setP05Opacity(val);
    const nv3 = nv3DRef.current;
    if (nv3 && nv3.volumes.length > 3 && showP05Core) {
      nv3.setOpacity(3, val);
      nv3.updateGLVolume();
    }
  };

  // Instant 3D P95 Shell Toggle & Opacity (0 network calls)
  const handleToggleP95 = (checked: boolean) => {
    setShowP95Shell(checked);
    const nv3 = nv3DRef.current;
    if (nv3 && nv3.volumes.length > 2) {
      nv3.setOpacity(2, checked ? p95Opacity : 0);
      nv3.updateGLVolume();
    }
  };

  const handleP95OpacityChange = (val: number) => {
    setP95Opacity(val);
    const nv3 = nv3DRef.current;
    if (nv3 && nv3.volumes.length > 2 && showP95Shell) {
      nv3.setOpacity(2, val);
      nv3.updateGLVolume();
    }
  };

  // Reset 3D Camera & Zoom
  const handleReset3DCamera = () => {
    const nv3 = nv3DRef.current;
    if (nv3) {
      nv3.scene.renderAzimuth = 125;
      nv3.scene.renderElevation = 18;
      nv3.setScale(1.25);
      nv3.drawScene();
    }
  };

  const activePalette = activeContourModality !== "NONE" ? CONTOUR_PALETTES[activeContourModality] : null;

  return (
    <div className={styles.container}>
      {/* Top Global Sequence Control Bar */}
      <div className={styles.controlBar}>
        {/* Base Sequence Selector */}
        <div className={styles.controlGroup}>
          <span className={styles.controlLabel}>
            {t("features.cases.baseSequence", "Chuỗi xung gốc:")}
          </span>
          {(["flair", "t1", "t1ce", "t2"] as const).map((seq) => (
            <Button
              key={seq}
              size="sm"
              variant={activeSequence === seq ? "primary" : "secondary"}
              onClick={() => setActiveSequence(seq)}
            >
              {seq.toUpperCase()}
            </Button>
          ))}
        </div>

        {/* 2D Slice Mode Controls */}
        <div className={styles.controlGroup}>
          <span className={styles.controlLabel}>
            {t("features.cases.sliceType", "Lát cắt:")}
          </span>
          <Button
            size="sm"
            variant={sliceType === SLICE_TYPE.MULTIPLANAR ? "primary" : "secondary"}
            onClick={() => handleSliceTypeChange(SLICE_TYPE.MULTIPLANAR)}
          >
            {t("features.cases.multiplanar", "Multiplanar (3 Trục)")}
          </Button>
          <Button
            size="sm"
            variant={sliceType === SLICE_TYPE.AXIAL ? "primary" : "secondary"}
            onClick={() => handleSliceTypeChange(SLICE_TYPE.AXIAL)}
          >
            Axial
          </Button>
          <Button
            size="sm"
            variant={sliceType === SLICE_TYPE.CORONAL ? "primary" : "secondary"}
            onClick={() => handleSliceTypeChange(SLICE_TYPE.CORONAL)}
          >
            Coronal
          </Button>
          <Button
            size="sm"
            variant={sliceType === SLICE_TYPE.SAGITTAL ? "primary" : "secondary"}
            onClick={() => handleSliceTypeChange(SLICE_TYPE.SAGITTAL)}
          >
            Sagittal
          </Button>
        </div>

        {acceptedSubmission && (
          <div className={styles.controlGroup}>
            <Button
              size="sm"
              variant={effectiveSource === "ai" ? "primary" : "secondary"}
              onClick={() => setSegmentationSource("ai")}
            >
              {t("features.submissions.viewerTabAi", "AI Segmentation (UQ)")}
            </Button>
            <Button
              size="sm"
              variant={effectiveSource === "doctor" ? "primary" : "secondary"}
              onClick={() => setSegmentationSource("doctor")}
            >
              {t("features.submissions.viewerTabDoctor", "Doctor Accepted Seg")}
            </Button>
          </div>
        )}
      </div>

      {acceptedSubmission && effectiveSource === "doctor" && (
        <Alert tone="success" role="status">
          <strong>{t("features.submissions.doctorAcceptedBanner", "Phân vùng Bác sĩ đã duyệt 2 cấp")}:</strong>{" "}
          {t("features.submissions.submittedByLabel", "Tác giả")}: {acceptedSubmission.submitterName}
          {acceptedSubmission.submitterTitleCode ? ` (${acceptedSubmission.submitterTitleCode})` : ""} ·{" "}
          {t("features.submissions.approvedByLabel", "Duyệt bởi")}: {acceptedSubmission.reviewer1Name || "R1"} &amp;{" "}
          {acceptedSubmission.reviewer2Name || "R2"} ·{" "}
          <Badge tone={acceptedSubmission.preprocessStatus === "PREPROCESSED_NPY" ? "success" : "info"}>
            {acceptedSubmission.preprocessStatus}
          </Badge>
        </Alert>
      )}

      {loadError && (
        <Alert tone="error" role="alert">
          {loadError}
        </Alert>
      )}

      {!isInferenceReady && !loadError && (
        <Alert tone="info" role="status">
          {t(
            "features.cases.aiMaskPendingNotice",
            "Đang hiển thị chuỗi MRI gốc trong lúc AI chạy 20 lượt MC-Dropout UQ. Mặt nạ khối u 2D/3D sẽ tự động tải ngay khi hoàn tất."
          )}
        </Alert>
      )}

      {/* ============================================================== */}
      {/* ROW 1: 2D Multiplanar Reconstruction (MPR) - Full Width        */}
      {/* ============================================================== */}
      <Card className={styles.cardFullWidth}>
        {/* Row 1 Header with Streamlined Single-Modality Contour Selector */}
        <div className={styles.cardHeader}>
          <div className={styles.headerTitleGroup}>
            <h3 className={styles.headerTitle}>
              {t("features.cases.render2dTitle", "2D Multiplanar Reconstruction (MPR)")}
            </h3>
            {!isInferenceReady && (
              <Badge tone="warning">{t("features.cases.aiMaskPendingBadge", "AI đang phân đoạn...")}</Badge>
            )}
            {isInferenceReady && activeContourModality === "NONE" && (
              <Badge tone="info">{t("features.cases.p50BaseBadge", "P50 gốc (WT/TC/ET)")}</Badge>
            )}
            {isInferenceReady && activeContourModality === "WT" && (
              <Badge tone="info">{t("features.cases.contoursTitleWT", "Viền bất định WT")}</Badge>
            )}
            {isInferenceReady && activeContourModality === "TC" && (
              <Badge tone="error">{t("features.cases.contoursTitleTC", "Viền bất định TC")}</Badge>
            )}
            {isInferenceReady && activeContourModality === "ET" && (
              <Badge tone="warning">{t("features.cases.contoursTitleET", "Viền bất định ET")}</Badge>
            )}
          </div>

          {/* Clean Segmented Contour Mode: [Off] | [WT] | [TC] | [ET] */}
          <div className={styles.contourSelectorGroup}>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--ns-color-text, #262626)" }}>
              {t("features.cases.contourMode", "Viền bất định (UQ):")}
            </span>
            <div className={styles.segmentedButtons}>
              <Button
                size="sm"
                disabled={!isInferenceReady}
                variant={activeContourModality === "NONE" ? "primary" : "secondary"}
                onClick={() => handleSelectContourModality("NONE")}
              >
                {t("features.cases.contourOff", "Tắt")}
              </Button>
              <Button
                size="sm"
                disabled={!isInferenceReady}
                variant={activeContourModality === "WT" ? "primary" : "secondary"}
                onClick={() => handleSelectContourModality("WT")}
              >
                {t("features.cases.contourWT", "Toàn bộ u (WT)")}
              </Button>
              <Button
                size="sm"
                disabled={!isInferenceReady}
                variant={activeContourModality === "TC" ? "primary" : "secondary"}
                onClick={() => handleSelectContourModality("TC")}
              >
                {t("features.cases.contourTC", "Lõi u (TC)")}
              </Button>
              <Button
                size="sm"
                disabled={!isInferenceReady}
                variant={activeContourModality === "ET" ? "primary" : "secondary"}
                onClick={() => handleSelectContourModality("ET")}
              >
                {t("features.cases.contourET", "U ngấm thuốc (ET)")}
              </Button>
            </div>
          </div>
        </div>

        {/* Row 1 Canvas Container (Expands full container width, 540px height) */}
        <div className={styles.canvas2DContainer}>
          {isLoading && (
            <div className={styles.loadingOverlay}>
              <Spinner size="lg" />
              <span style={{ fontSize: "0.92rem" }}>
                {t("features.cases.streamingVolumes", "Đang truyền phát thể tích MRI và mặt nạ phân đoạn...")}
              </span>
            </div>
          )}

          <canvas ref={canvas2DRef} className={styles.canvasElement} />

          {/* On-Canvas Indicator: Shows only the 3 contours for active modality */}
          {isInferenceReady && activePalette && (
            <div className={styles.uqContourOverlay}>
              <div style={{ fontWeight: 700, fontSize: "0.78rem", borderBottom: "1px solid rgba(255,255,255,0.2)", paddingBottom: 2 }}>
                {t(`features.cases.contoursTitle${activeContourModality}`, `${activeContourModality} Uncertainty Contours`)}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span
                  className={styles.lineIndicator}
                  style={{ backgroundColor: activePalette.p95.hex, width: 14, height: 3 }}
                />
                <span style={{ fontSize: "0.72rem", color: activePalette.p95.hex }}>
                  {t("features.cases.p95Bottom", "P95 (Đáy / Viền ngoài)")}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span
                  className={styles.lineIndicator}
                  style={{ backgroundColor: activePalette.p50.hex, width: 14, height: 2 }}
                />
                <span style={{ fontSize: "0.72rem", color: activePalette.p50.hex }}>
                  {t("features.cases.p50Middle", "P50 (Giữa / Viền trong)")}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span
                  className={styles.lineIndicator}
                  style={{ backgroundColor: activePalette.p05.hex, width: 14, height: 5 }}
                />
                <span style={{ fontSize: "0.72rem", color: activePalette.p05.hex }}>
                  {t("features.cases.p05Top", "P05 (Đỉnh / Lõi đặc)")}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Row 1 Clean Bottom Legend: Base P50 Colors OR Active Modality Contours */}
        {isInferenceReady && (
          <div className={styles.legendBarExtended}>
            {activeContourModality === "NONE" ? (
              <div className={styles.legendGroup}>
                <strong style={{ fontSize: "0.8rem", color: "var(--ns-color-text-muted, #737373)" }}>
                  {t("features.cases.p50BaseLegend", "P50 gốc (Display gốc):")}
                </strong>
                <div className={styles.legendItem}>
                  <span className={`${styles.legendDot} ${styles.legendDotET}`} />
                  <strong>ET</strong> ({t("features.cases.etEnhancing", "U ngấm thuốc (ET - Vàng)")})
                </div>
                <div className={styles.legendItem}>
                  <span className={`${styles.legendDot} ${styles.legendDotNCR}`} />
                  <strong>TC</strong> ({t("features.cases.ncrNecrotic", "Lõi u hoại tử (TC - Đỏ)")})
                </div>
                <div className={styles.legendItem}>
                  <span className={`${styles.legendDot} ${styles.legendDotED}`} />
                  <strong>WT</strong> ({t("features.cases.edEdema", "Phù nề quanh u (WT - Xanh)")})
                </div>
              </div>
            ) : activePalette && (
              <div className={styles.legendGroup}>
                <strong style={{ fontSize: "0.8rem", color: activePalette.p50.hex }}>
                  {t(`features.cases.contoursTitle${activeContourModality}`, `${activeContourModality} Uncertainty Contours`)}:
                </strong>
                <div className={styles.legendItem}>
                  <span
                    className={styles.lineIndicator}
                    style={{ backgroundColor: activePalette.p95.hex, height: 3 }}
                  />
                  <span style={{ fontSize: "0.8rem" }}>{t("features.cases.p95Bottom", "P95 (Đáy / Viền ngoài)")}</span>
                </div>
                <div className={styles.legendItem}>
                  <span
                    className={styles.lineIndicator}
                    style={{ backgroundColor: activePalette.p50.hex, height: 2 }}
                  />
                  <span style={{ fontSize: "0.8rem" }}>{t("features.cases.p50Middle", "P50 (Giữa / Viền trong)")}</span>
                </div>
                <div className={styles.legendItem}>
                  <span
                    className={styles.lineIndicator}
                    style={{ backgroundColor: activePalette.p05.hex, height: 5 }}
                  />
                  <span style={{ fontSize: "0.8rem" }}>{t("features.cases.p05Top", "P05 (Đỉnh / Lõi đặc)")}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* ============================================================== */}
      {/* ROW 2: 3D Interactive Surgical Mesh & Volume - Full Width     */}
      {/* ============================================================== */}
      <Card className={styles.cardFullWidth}>
        {/* Row 2 Header & Interactive Controls */}
        <div className={styles.cardHeader}>
          <div className={styles.headerTitleGroup}>
            <h3 className={styles.headerTitle}>
              {t("features.cases.render3dTitle", "3D Interactive Surgical Mesh & Volume Rendering")}
            </h3>
            {isInferenceReady ? (
              <Badge tone="success">Whole Brain + UQ Mesh</Badge>
            ) : (
              <Badge tone="warning">{t("features.cases.aiMaskPendingBadge", "AI đang phân đoạn...")}</Badge>
            )}
          </div>

          {/* Presets and Interactive Layer Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            {/* Presets Selector */}
            <div className={styles.controlGroup}>
              <span className={styles.controlLabel}>
                {t("features.cases.viewPresets", "Cấu hình xem:")}
              </span>
              <Button size="sm" variant="secondary" disabled={!isInferenceReady} onClick={() => apply3DPreset("full")}>
                {t("features.cases.presetFullView", "Toàn cảnh")}
              </Button>
              <Button size="sm" variant="secondary" disabled={!isInferenceReady} onClick={() => apply3DPreset("tumor_only")}>
                {t("features.cases.presetTumorOnly", "Chỉ vùng u")}
              </Button>
              <Button size="sm" variant="secondary" disabled={!isInferenceReady} onClick={() => apply3DPreset("margins")}>
                {t("features.cases.presetSurgicalMargins", "Biên phẫu thuật")}
              </Button>
            </div>

            {/* Checkbox Layers */}
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.85rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={showBrainAnatomy}
                onChange={(e) => handleToggleBrainAnatomy(e.target.checked)}
              />
              <span>{t("features.cases.brainAnatomy", "Mô não")}</span>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.85rem", cursor: isInferenceReady ? "pointer" : "not-allowed", opacity: isInferenceReady ? 1 : 0.55 }}>
              <input
                type="checkbox"
                checked={showP50}
                disabled={!isInferenceReady}
                onChange={(e) => handleToggleP50(e.target.checked)}
              />
              <strong>P50 Median</strong>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.85rem", cursor: isInferenceReady ? "pointer" : "not-allowed", opacity: isInferenceReady ? 1 : 0.55 }}>
              <input
                type="checkbox"
                checked={showP05Core}
                disabled={!isInferenceReady}
                onChange={(e) => handleToggleP05(e.target.checked)}
              />
              <span>{t("features.cases.innerCore", "Lõi P05")}</span>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.85rem", cursor: isInferenceReady ? "pointer" : "not-allowed", opacity: isInferenceReady ? 1 : 0.55 }}>
              <input
                type="checkbox"
                checked={showP95Shell}
                disabled={!isInferenceReady}
                onChange={(e) => handleToggleP95(e.target.checked)}
              />
              <span>{t("features.cases.p95Shell", "Vỏ P95")}</span>
            </label>

            <Button size="sm" variant="secondary" onClick={handleReset3DCamera}>
              {t("features.cases.reset3DView", "Đặt lại góc nhìn 3D")}
            </Button>
          </div>
        </div>

        {/* Row 2 3D Canvas Container (Full width, 580px height, zoomed in) */}
        <div className={styles.canvas3DContainer}>
          <canvas ref={canvas3DRef} className={styles.canvasElement} />

          {/* 3D Color & Region Clarification Legend */}
          {isInferenceReady && (
            <div className={styles.overlay3DLegend}>
              <div style={{ fontWeight: 700, fontSize: "0.85rem", borderBottom: "1px solid rgba(255,255,255,0.2)", paddingBottom: 4 }}>
                BraTS Sub-regions & UQ Quantiles
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className={`${styles.legendDot} ${styles.legendDotET}`} />
                <span><strong>ET</strong>: {t("features.cases.etEnhancing", "U bắt thuốc (Yellow)")}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className={`${styles.legendDot} ${styles.legendDotNCR}`} />
                <span><strong>NCR/TC</strong>: {t("features.cases.ncrNecrotic", "Lõi u (Red)")}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className={`${styles.legendDot} ${styles.legendDotED}`} />
                <span><strong>ED/WT</strong>: {t("features.cases.edEdema", "Phù nề quanh u (Blue)")}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className={`${styles.legendDot} ${styles.legendDotP05}`} />
                <span><strong>P05 Core</strong>: {t("features.cases.minSafeCore", "Biên an toàn tối thiểu (Green)")}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className={`${styles.legendDot} ${styles.legendDotP95}`} />
                <span><strong>P95 Shell</strong>: {t("features.cases.maxInfiltrationBound", "Biên xâm lấn tối đa (Amber)")}</span>
              </div>
            </div>
          )}

          {/* Floating Controls: Brain, P05, and P95 Opacity Sliders */}
          <div className={styles.overlay3DControls}>
            {/* Brain Opacity Slider */}
            {showBrainAnatomy && (
              <div className={styles.controlRow}>
                <span>{t("features.cases.brainOpacity", "Độ mờ mô não")}:</span>
                <div className={styles.sliderGroup}>
                  <input
                    type="range"
                    min="0.45"
                    max="1"
                    step="0.075"
                    value={brainOpacity}
                    onChange={(e) => handleBrainOpacityChange(parseFloat(e.target.value))}
                    style={{ width: 90 }}
                  />
                  <span style={{ minWidth: 32, textAlign: "right", fontSize: "0.8rem" }}>
                    {Math.round(brainOpacity * 100)}%
                  </span>
                </div>
              </div>
            )}

            {/* P05 Core Opacity Slider */}
            {isInferenceReady && showP05Core && (
              <div className={styles.controlRow}>
                <span>{t("features.cases.p05CoreOpacity", "Độ mờ lõi P05")}:</span>
                <div className={styles.sliderGroup}>
                  <input
                    type="range"
                    min="0.10"
                    max="0.85"
                    step="0.05"
                    value={p05Opacity}
                    onChange={(e) => handleP05OpacityChange(parseFloat(e.target.value))}
                    style={{ width: 90 }}
                  />
                  <span style={{ minWidth: 32, textAlign: "right", fontSize: "0.8rem" }}>
                    {Math.round(p05Opacity * 100)}%
                  </span>
                </div>
              </div>
            )}

            {/* P95 Shell Opacity Slider */}
            {isInferenceReady && showP95Shell && (
              <div className={styles.controlRow}>
                <span>{t("features.cases.opacity", "Độ mờ vỏ P95")}:</span>
                <div className={styles.sliderGroup}>
                  <input
                    type="range"
                    min="0.05"
                    max="0.45"
                    step="0.02"
                    value={p95Opacity}
                    onChange={(e) => handleP95OpacityChange(parseFloat(e.target.value))}
                    style={{ width: 90 }}
                  />
                  <span style={{ minWidth: 32, textAlign: "right", fontSize: "0.8rem" }}>
                    {Math.round(p95Opacity * 100)}%
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Row 2 Footer Explanatory Note */}
        <div className={styles.cardFooter}>
          {t(
            "features.cases.p95ShellDesc",
            "Mô não giải phẫu và khối u P50 hiển thị bề mặt không gian 3D. Vỏ màng P95 (bán trong suốt) thể hiện biên an toàn phẫu thuật tránh cắt phạm mô lành."
          )}
        </div>
      </Card>

      {/* ============================================================== */}
      {/* ROW 3: UQ Volumetric Analysis & 100-Percentile CDF Range Chart */}
      {/* ============================================================== */}
      {uqMetrics && (
        <Card className={styles.cardFullWidth}>
          <div style={{ padding: 24 }}>
            <h3 style={{ margin: "0 0 18px", fontSize: "1.15rem", fontWeight: 700 }}>
              {t("features.cases.volumetricAnalysis", "Định lượng Thể tích Khối u Bất định (UQ)")}
            </h3>

            {/* Volume Summary Metric Cards */}
            <div className={styles.metricGrid}>
              {/* WT Metric Card */}
              {uqMetrics.volumes_cm3?.WT && (
                <div className={`${styles.metricCard} ${styles.metricCardWT}`}>
                  <div className={styles.metricCardHeader}>
                    <strong style={{ color: "#0d47a1" }}>Whole Tumor (WT)</strong>
                    <Badge tone="info">{t("features.cases.wholeTumor", "Toàn bộ khối u")}</Badge>
                  </div>
                  <div className={styles.metricValue} style={{ color: "#1565c0" }}>
                    {uqMetrics.volumes_cm3.WT.median} <span style={{ fontSize: "0.9rem" }}>cm³</span>
                  </div>
                  <div className={styles.metricMeta}>
                    95% CI: [{uqMetrics.volumes_cm3.WT.ci_95[0]} - {uqMetrics.volumes_cm3.WT.ci_95[1]}] cm³
                  </div>
                </div>
              )}

              {/* TC Metric Card */}
              {uqMetrics.volumes_cm3?.TC && (
                <div className={`${styles.metricCard} ${styles.metricCardTC}`}>
                  <div className={styles.metricCardHeader}>
                    <strong style={{ color: "#b71c1c" }}>Tumor Core (TC)</strong>
                    <Badge tone="error">{t("features.cases.tumorCore", "Lõi khối u")}</Badge>
                  </div>
                  <div className={styles.metricValue} style={{ color: "#c62828" }}>
                    {uqMetrics.volumes_cm3.TC.median} <span style={{ fontSize: "0.9rem" }}>cm³</span>
                  </div>
                  <div className={styles.metricMeta}>
                    95% CI: [{uqMetrics.volumes_cm3.TC.ci_95[0]} - {uqMetrics.volumes_cm3.TC.ci_95[1]}] cm³
                  </div>
                </div>
              )}

              {/* ET Metric Card */}
              {uqMetrics.volumes_cm3?.ET && (
                <div className={`${styles.metricCard} ${styles.metricCardET}`}>
                  <div className={styles.metricCardHeader}>
                    <strong style={{ color: "#f57f17" }}>Enhancing Tumor (ET)</strong>
                    <Badge tone="warning">{t("features.cases.enhancingTumor", "U ngấm thuốc")}</Badge>
                  </div>
                  <div className={styles.metricValue} style={{ color: "#f9a825" }}>
                    {uqMetrics.volumes_cm3.ET.median} <span style={{ fontSize: "0.9rem" }}>cm³</span>
                  </div>
                  <div className={styles.metricMeta}>
                    95% CI: [{uqMetrics.volumes_cm3.ET.ci_95[0]} - {uqMetrics.volumes_cm3.ET.ci_95[1]}] cm³
                  </div>
                </div>
              )}
            </div>

            {/* Interactive 100-Percentile CDF Range Chart */}
            <div style={{ marginBottom: 20 }}>
              <UQVolumeCdfChart metrics={uqMetrics} />
            </div>

            {/* Calibration Factors Meta */}
            {uqMetrics.calibration_factors && (
              <div className={styles.calibrationMeta}>
                <span>{t("features.cases.conformalFactors", "Hệ số hiệu chuẩn Conformal (Coverage 90%):")}</span>
                <span>
                  a_WT = <strong>{uqMetrics.calibration_factors.a_wt}</strong>
                </span>
                <span>
                  a_TC = <strong>{uqMetrics.calibration_factors.a_tc}</strong>
                </span>
                <span>
                  a_ET = <strong>{uqMetrics.calibration_factors.a_et}</strong>
                </span>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
