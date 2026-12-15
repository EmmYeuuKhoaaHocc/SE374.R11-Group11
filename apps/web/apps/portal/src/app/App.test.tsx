import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppProviders } from "./providers";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { AppLayout } from "./components/AppLayout";
import "./register-resources";

describe("Portal App Shell", () => {
  it("renders login page with NeuroScan branding and VNeID login action", () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(screen.getByRole("heading", { name: /NeuroScan Medical/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /VNeID/i })).toBeInTheDocument();
  });

  it("renders portal layout shell for authenticated workspace", () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <AppLayout>
            <div data-testid="dashboard-content">Doctor Dashboard</div>
          </AppLayout>
        </MemoryRouter>
      </AppProviders>,
    );

    expect(screen.getByText(/NeuroScan Medical/i)).toBeInTheDocument();
    expect(screen.getByText(/NeuroScan Hospital/i)).toBeInTheDocument();
    expect(screen.getByTestId("dashboard-content")).toBeInTheDocument();
  });
});
