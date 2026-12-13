import { defineResources } from "@neuroscan/i18n";

export default defineResources({
  "en-US": {
    features: {
      auth: {
        loginTitle: "Medical Portal Authentication",
        loginSubtitle: "Clinical Healthcare & 3D Volumetric MRI Segmentation Platform",
        vneidLogin: "Sign in with VNeID (National ID)",
        mockNotice: "This deployment is connected to the Government Mock VNeID OIDC provider. You will be prompted to select an authenticated practitioner identity.",
        logout: "Sign Out",
        doctorRole: "Doctor / Radiologist",
        cchnLabel: "Practice License (CCHN)",
        hospitalLabel: "Facility (CSKCB)",
        verifyingSession: "Verifying clinician credentials...",
        exchangingSession: "Establishing authenticated clinical session...",
        loginFailedTitle: "Authentication Failed",
        exchangeFailed: "Failed to exchange authorization code with VNeID.",
        invalidCode: "Invalid authorization code received from VNeID.",
      },
    },
  },
  "vi-VN": {
    features: {
      auth: {
        loginTitle: "Xác thực Cổng Y tế NeuroScan",
        loginSubtitle: "Nền tảng Quản lý Lâm sàng & Phân tích 3D MRI Khối u Não",
        vneidLogin: "Đăng nhập bằng VNeID (Định danh điện tử)",
        mockNotice: "Hệ thống đang kết nối trực tiếp với cổng Mock VNeID OIDC. Bạn sẽ chọn danh tính bác sĩ được cấp chứng chỉ hành nghề để đăng nhập.",
        logout: "Đăng xuất",
        doctorRole: "Bác sĩ / Chuyên gia Chẩn đoán",
        cchnLabel: "Chứng chỉ hành nghề (CCHN)",
        hospitalLabel: "Cơ sở KCB",
        verifyingSession: "Đang xác thực phiên làm việc bác sĩ...",
        exchangingSession: "Đang thiết lập phiên làm việc bác sĩ...",
        loginFailedTitle: "Đăng nhập không thành công",
        exchangeFailed: "Không thể xác thực mã đăng nhập từ VNeID.",
        invalidCode: "Mã xác thực authorization code không hợp lệ.",
      },
    },
  },
});
