import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Breadcrumb } from "./components/Breadcrumb";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Dialog } from "./components/Dialog";
import { Pagination } from "./components/Pagination";
import { Spinner } from "./components/Spinner";
import { UiLocalizationProvider, useUiLocalization, type UiLocalizationConfig } from "./localization";

function FormatProbe() {
  const { formatters } = useUiLocalization();
  return <output>{formatters.number(1234)}</output>;
}

describe("shared UI localization", () => {
  it("uses component overrides before global messages", () => {
    render(
      <UiLocalizationProvider config={{ messages: { pagination: { navigation: "Global pages", page: (page) => `Global page ${page}` } } }}>
        <Pagination
          page={1}
          totalPages={2}
          onPageChange={() => undefined}
          labels={{ navigation: "Local pages", page: (page) => `Local page ${page}` }}
        />
      </UiLocalizationProvider>,
    );

    expect(screen.getByRole("navigation", { name: "Local pages" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Local page 2" })).toBeVisible();
  });

  it("merges global messages and keeps safe fallback values", () => {
    const config: UiLocalizationConfig = {
      messages: {
        spinner: { loading: "Đang tải dữ liệu" },
        breadcrumb: { navigation: "Điều hướng phân cấp" },
      },
    };

    render(
      <UiLocalizationProvider config={config}>
        <Spinner />
        <Breadcrumb items={[{ label: "Current" }]} />
        <Pagination page={1} totalPages={1} onPageChange={() => undefined} />
      </UiLocalizationProvider>,
    );

    expect(screen.getByRole("status", { name: "Đang tải dữ liệu" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Điều hướng phân cấp" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeVisible();
  });

  it("updates messages and Intl formatters when the locale configuration changes", () => {
    const { rerender } = render(
      <UiLocalizationProvider config={{ locale: "en-US", messages: { spinner: { loading: "Loading records" } } }}>
        <Spinner />
        <FormatProbe />
      </UiLocalizationProvider>,
    );

    const englishStatus = screen.getByRole("status", { name: "Loading records" });
    expect(englishStatus).toBeVisible();
    expect(englishStatus.getAttribute("aria-label")).toBe("Loading records");

    rerender(
      <UiLocalizationProvider config={{ locale: "vi-VN", messages: { spinner: { loading: "Đang tải bản ghi" } } }}>
        <Spinner />
        <FormatProbe />
      </UiLocalizationProvider>,
    );

    expect(screen.getByRole("status", { name: "Đang tải bản ghi" })).toBeVisible();
  });

  it("applies global dialog and confirmation labels while preserving accessible names", () => {
    const dialogRender = render(
      <UiLocalizationProvider config={{
        messages: {
          dialog: { close: "Đóng" },
        },
      }}>
        <Dialog open title="Thông tin">Nội dung</Dialog>
      </UiLocalizationProvider>,
    );

    expect(screen.getByRole("dialog", { name: "Thông tin" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Đóng" })).toBeVisible();

    dialogRender.unmount();
    render(
      <UiLocalizationProvider config={{ messages: { confirmDialog: { confirm: "Xác nhận", cancel: "Hủy" } } }}>
        <ConfirmDialog open title="Xác nhận thao tác" description="Mô tả" onConfirm={() => undefined} />
      </UiLocalizationProvider>,
    );

    expect(screen.getByRole("alertdialog", { name: "Xác nhận thao tác" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Xác nhận" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Hủy" })).toBeVisible();
  });
});
