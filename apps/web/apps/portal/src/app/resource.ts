import { defineResources } from "@neuroscan/i18n";

export default defineResources({
  "en-US": {
    portal: {
      brand: "NeuroScan Platform",
      portalTitle: "Clinical Healthcare & MRI Segmentation",
      statusTitle: "System Status",
      backendApi: ".NET 8 WebApi (Port 5000)",
      aiWorker: "Python 3D U-Net Worker (Port 8000)",
      connected: "Ready",
      exploreUi: "UI System Demo",
      openDialog: "Open Test Dialog",
      dialogTitle: "Clinical System Confirmation",
      dialogDescription: "This dialog verifies the @neuroscan/ui component integration within the portal.",
      close: "Close",
      welcome: "Welcome to NeuroScan Medical Platform",
    },
  },
  "vi-VN": {
    portal: {
      brand: "Nền tảng NeuroScan",
      portalTitle: "Hệ thống Quản lý Y tế & Phân tích MRI Khối u Não",
      statusTitle: "Trạng thái Hệ thống",
      backendApi: ".NET 8 WebApi (Cổng 5000)",
      aiWorker: "FastAPI 3D U-Net Worker (Cổng 8000)",
      connected: "Sẵn sàng",
      exploreUi: "Demo Bộ UI Components",
      openDialog: "Mở Hộp thoại Thử nghiệm",
      dialogTitle: "Xác nhận Hệ thống Lâm sàng",
      dialogDescription: "Hộp thoại này xác thực việc tích hợp bộ component @neuroscan/ui bên trong portal.",
      close: "Đóng",
      welcome: "Chào mừng đến với Nền tảng Y tế NeuroScan",
    },
  },
});

