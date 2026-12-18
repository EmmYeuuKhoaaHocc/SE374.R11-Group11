import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  DataTable,
  Dialog,
  EmptyState,
  Pagination,
  RadioGroup,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextField,
} from "./index";

describe("@neuroscan/ui public API", () => {
  it("renders the representative public component contract from the package barrel", () => {
    render(
      <>
        <Button>Save</Button>
        <TextField label="Reference" />
        <Select label="Status">
          <option value="open">Open</option>
        </Select>
        <Checkbox label="Agree" />
        <RadioGroup name="contact" label="Contact" options={[{ value: "email", label: "Email" }]} />
        <Badge>Pending</Badge>
        <Alert tone="info">Processing</Alert>
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Current" }]} />
        <Card heading="Summary">Details</Card>
        <DataTable
          rows={[{ id: "1", value: "Ready" }]}
          columns={[{ id: "value", header: "Value", cell: (row) => row.value }]}
          getRowKey={(row) => row.id}
        />
        <EmptyState title="No results" />
        <Dialog title="Info" trigger={<button type="button">Open info</button>}>Details</Dialog>
        <ConfirmDialog
          title="Confirm?"
          description="Confirm this action."
          trigger={<button type="button">Open confirm</button>}
          onConfirm={() => undefined}
        />
        <Pagination page={1} totalPages={1} onPageChange={() => undefined} />
        <Tabs defaultValue="one">
          <TabsList aria-label="Public tabs"><TabsTrigger value="one">One</TabsTrigger></TabsList>
          <TabsContent value="one">Panel</TabsContent>
        </Tabs>
      </>,
    );

    expect(screen.getByRole("button", { name: "Save" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Reference" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Status" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Agree" })).toBeVisible();
    expect(screen.getByRole("group", { name: "Contact" })).toBeVisible();
    expect(screen.getByText("Pending")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Processing");
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    expect(screen.getByRole("article", { name: "Summary" })).toHaveTextContent("Details");
    expect(screen.getByRole("table")).toHaveTextContent("Ready");
    expect(screen.getByRole("region", { name: "No results" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeVisible();
    expect(screen.getByRole("tab", { name: "One" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Open info" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Open confirm" })).toBeVisible();
  });
});
