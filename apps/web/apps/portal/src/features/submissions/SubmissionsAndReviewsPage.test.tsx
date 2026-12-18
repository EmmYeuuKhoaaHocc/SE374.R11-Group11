import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppProviders } from "../../app/providers";
import submissionsResource from "./resource";
import { i18n, registerResources } from "@neuroscan/i18n";
import { SubmissionsAndReviewsPage } from "./pages/SubmissionsAndReviewsPage";
import { ModelsAuditPage } from "./pages/ModelsAuditPage";
import { DoctorSegmentationModal } from "./components/DoctorSegmentationModal";
import * as submissionsApi from "./api/submissions.api";
import * as authHooks from "../auth/hooks/useCurrentUser";

const mockNvInstance = {
  canvas: null as HTMLCanvasElement | null,
  volumes: [
    {
      dimsRAS: [3, 240, 240, 155],
      img: new Uint8Array(10),
      setColormapLabel: vi.fn(),
      saveToUint8Array: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
    },
  ],
  scene: { crosshairPos: [0.5, 0.5, 0.5] },
  drawBitmap: new Uint8Array(10),
  drawLut: { lut: new Uint8ClampedArray(1024), labels: [] as string[] },
  onLocationChange: undefined as (() => void) | undefined,
  attachToCanvas: vi.fn(async function (this: typeof mockNvInstance, c: HTMLCanvasElement) {
    this.canvas = c;
  }),
  addColormap: vi.fn(),
  loadVolumes: vi.fn().mockResolvedValue(undefined),
  loadDrawingFromUrl: vi.fn().mockResolvedValue(true),
  createEmptyDrawing: vi.fn(),
  refreshDrawing: vi.fn(),
  drawAddUndoBitmap: vi.fn(),
  drawUndo: vi.fn(),
  setSliceType: vi.fn(),
  setDrawOpacity: vi.fn(),
  setCrosshairWidth: vi.fn(),
  setDrawingEnabled: vi.fn(),
  setPenValue: vi.fn(),
  setMouseEventConfig: vi.fn(),
  resizeListener: vi.fn(),
  updateGLVolume: vi.fn(),
  drawScene: vi.fn(),
  frac2vox: vi.fn(() => [120, 120, 77]),
  moveCrosshairInVox: vi.fn(),
};

vi.mock("@niivue/niivue", () => ({
  SLICE_TYPE: { AXIAL: 0, CORONAL: 1, SAGITTAL: 2, MULTIPLANAR: 3, RENDER: 4 },
  DRAG_MODE: {
    none: 0,
    contrast: 1,
    measurement: 2,
    pan: 3,
    slicer3D: 4,
    callbackOnly: 5,
    roiSelection: 6,
    angle: 7,
    crosshair: 8,
    windowing: 9,
  },
  Niivue: class MockNiivue {
    constructor() {
      return mockNvInstance;
    }
  },
}));

describe("Peer Review Submissions & Model Audit UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (!i18n.exists("features.submissions.pageTitle")) {
      registerResources([{ source: "test:submissions", resources: submissionsResource }]);
    }
    vi.spyOn(authHooks, "useCurrentUser").mockReturnValue({
      data: {
        id: "u1",
        cccd: "001201000014",
        fullName: "BS. Nguyễn Văn A",
        role: "HOSPITAL_ADMIN",
        hospitalId: "h1",
        hospitalIsActive: true,
        hospitalName: "Bệnh viện Bạch Mai",
        maCskcb: "01001",
      },
      isLoading: false,
    } as unknown as ReturnType<typeof authHooks.useCurrentUser>);
  });

  it("renders assigned reviews and my submissions tabs with PHI-marked patient name", async () => {
    vi.spyOn(submissionsApi, "getPendingReviews").mockResolvedValue([
      {
        id: "sub-1",
        caseId: "case-1",
        caseNumber: "NS-2026-0001",
        patientName: "Trần Thị Bệnh Nhân",
        submitterId: "doc-2",
        submitterName: "BS. Lê Văn B",
        submitterTitleCode: "V.08.01.03",
        segFilePath: "buckets/neuroscan-masks/cases/case-1/submissions/sub-1.nii.gz",
        status: "IS_PENDING",
        reviewer1Status: "PENDING",
        reviewer2Status: "NONE",
        preprocessStatus: "NONE",
        assignedStageForViewer: "REVIEWER_1",
        createdAt: "2026-11-19T10:00:00Z",
        updatedAt: "2026-11-19T10:00:00Z",
      },
    ]);
    vi.spyOn(submissionsApi, "getMySubmissions").mockResolvedValue([]);

    render(
      <AppProviders>
        <MemoryRouter>
          <SubmissionsAndReviewsPage />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText("NS-2026-0001")).toBeInTheDocument();
    const patientCell = screen.getByText("Trần Thị Bệnh Nhân");
    expect(patientCell).toHaveAttribute("data-phi", "true");

    // Switch to My Submissions tab (Radix Tabs responds to mouseDown / keyboard activation)
    const mySubsTab = screen.getByRole("tab", { name: /Bản phân vùng Tôi đã nộp|My Submissions/i });
    fireEvent.mouseDown(mySubsTab, { button: 0 });
    fireEvent.click(mySubsTab);
    expect(await screen.findByText(/Bạn chưa nộp bản phân vùng nào|No segmentations submitted yet/i)).toBeInTheDocument();
  });

  it("renders ModelsAuditPage with active model version and admin training trigger", async () => {
    vi.spyOn(submissionsApi, "getModelPipelineOverview").mockResolvedValue({
      activeVersion: "v1.0.1",
      readyForTrainingCount: 12,
      minimumBatchThreshold: 50,
      trainingInProgress: false,
      versions: [
        {
          id: "mv-1",
          version: "v1.0.1",
          baseVersion: "v1.0.0",
          weightsS3Key: "v1.0.1/unet3d_production_wise_ft.pth",
          calibrationS3Key: "v1.0.1/calibration_cache.json",
          status: "ACTIVE",
          isActive: true,
          diceWt: 0.9012,
          diceTc: 0.8543,
          diceEt: 0.8011,
          diceMean: 0.8522,
          coverageWt: 0.95,
          coverageTc: 0.94,
          coverageEt: 0.92,
          wiseFtLambda: 0.3,
          newCasesCount: 50,
          replayCasesCount: 50,
          createdAt: "2026-11-19T17:00:00Z",
        },
      ],
    });

    render(
      <AppProviders>
        <MemoryRouter>
          <ModelsAuditPage />
        </MemoryRouter>
      </AppProviders>,
    );

    expect((await screen.findAllByText("v1.0.1")).length).toBeGreaterThan(0);
    expect(screen.getByText("12 / 50")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Trigger Continual Training Now|Kích hoạt Train Liên tục ngay|features\.submissions\.triggerTrainingBtn/i })).toBeInTheDocument();
  });

  it("supports mouse navigation mode without drawing and direct per-axis X/Y/Z slice controls", async () => {
    vi.spyOn(window, "fetch").mockResolvedValue({
      ok: true,
      blob: async () => new Blob(["nii"]),
    } as Response);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:p50");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);

    mockNvInstance.setDrawingEnabled.mockClear();
    mockNvInstance.setMouseEventConfig.mockClear();
    mockNvInstance.moveCrosshairInVox.mockClear();
    mockNvInstance.frac2vox.mockReturnValue([120, 120, 77]);

    render(
      <AppProviders>
        <MemoryRouter>
          <DoctorSegmentationModal
            caseId="case-1"
            open={true}
            onOpenChange={() => undefined}
            hasAiP50={true}
          />
        </MemoryRouter>
      </AppProviders>,
    );

    // Wait for NiiVue initialization after 60ms mount delay
    await waitFor(() => expect(mockNvInstance.loadVolumes).toHaveBeenCalled());
    expect(screen.getByText("78 / 155")).toBeInTheDocument();
    expect(screen.getAllByText("121 / 240")).toHaveLength(2);

    // Switch to Mouse tool -> disables drawing and configures crosshair/pan navigation
    const mouseBtn = screen.getByRole("button", { name: /Mouse \(Navigate\)|Con trỏ \(Di chuyển\)/i });
    fireEvent.click(mouseBtn);
    expect(mouseBtn).toHaveAttribute("aria-pressed", "true");
    expect(mockNvInstance.setDrawingEnabled).toHaveBeenLastCalledWith(false);
    expect(mockNvInstance.setMouseEventConfig).toHaveBeenLastCalledWith(
      expect.objectContaining({
        leftButton: expect.objectContaining({ primary: 8 }),
      }),
    );

    // Switch back to ET / TC / ED / Eraser -> must keep DRAG_MODE.crosshair (8) so drawing works!
    const tcBtn = screen.getByRole("button", { name: /2 · TC/i });
    fireEvent.click(tcBtn);
    expect(mockNvInstance.setDrawingEnabled).toHaveBeenLastCalledWith(true);
    expect(mockNvInstance.setPenValue).toHaveBeenLastCalledWith(2, true);
    expect(mockNvInstance.setMouseEventConfig).toHaveBeenLastCalledWith(
      expect.objectContaining({
        leftButton: expect.objectContaining({ primary: 8 }),
      }),
    );

    const eraserBtn = screen.getByRole("button", { name: /0 · Eraser|0 · Tẩy/i });
    fireEvent.click(eraserBtn);
    expect(mockNvInstance.setDrawingEnabled).toHaveBeenLastCalledWith(true);
    expect(mockNvInstance.setPenValue).toHaveBeenLastCalledWith(0, true);

    // Switching to Upload tab without selecting a file and returning to Draw must preserve seeded segmentation
    mockNvInstance.createEmptyDrawing.mockClear();
    mockNvInstance.loadDrawingFromUrl.mockClear();
    const uploadTab = screen.getByRole("tab", { name: /Upload \.nii|Tải lên file \.nii/i });
    fireEvent.mouseDown(uploadTab, { button: 0 });
    fireEvent.click(uploadTab);
    const drawTab = screen.getByRole("tab", { name: /Edit in 2D Browser Canvas|Vẽ \/ Sửa trực tiếp/i });
    fireEvent.mouseDown(drawTab, { button: 0 });
    fireEvent.click(drawTab);
    expect(mockNvInstance.createEmptyDrawing).not.toHaveBeenCalled();
    expect(mockNvInstance.loadDrawingFromUrl).not.toHaveBeenCalled();

    // Adjust Axial Z slice directly via slider -> updates only axis Z (delta [0, 0, +10])
    const axialSlider = screen.getByRole("slider", { name: /Axial \(Z\)|Axial \(Trục Z\)/i });
    fireEvent.change(axialSlider, { target: { value: "88" } });
    expect(mockNvInstance.moveCrosshairInVox).toHaveBeenCalledWith(0, 0, 10);
  });
});
