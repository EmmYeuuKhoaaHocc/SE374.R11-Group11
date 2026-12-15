import { createBrowserRouter } from "react-router";
import { AuthGuard } from "../../features/auth/components/AuthGuard";
import { LoginPage } from "../../features/auth/pages/LoginPage";
import { AuthCallbackPage } from "../../features/auth/pages/AuthCallbackPage";
import { DashboardPage } from "../../features/cases/pages/DashboardPage";
import { CaseDetailPage } from "../../features/cases/pages/CaseDetailPage";
import { HospitalAdminPage } from "../../features/hospital-admin/pages/HospitalAdminPage";
import { SubmissionsAndReviewsPage } from "../../features/submissions/pages/SubmissionsAndReviewsPage";
import { ModelsAuditPage } from "../../features/submissions/pages/ModelsAuditPage";

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/auth/callback",
    element: <AuthCallbackPage />,
  },
  {
    element: <AuthGuard />,
    children: [
      {
        path: "/",
        element: <DashboardPage />,
      },
      {
        path: "/cases/:id",
        element: <CaseDetailPage />,
      },
      {
        path: "/hospital-admin",
        element: <HospitalAdminPage />,
      },
      {
        path: "/reviews",
        element: <SubmissionsAndReviewsPage />,
      },
      {
        path: "/models",
        element: <ModelsAuditPage />,
      },
    ],
  },
]);
