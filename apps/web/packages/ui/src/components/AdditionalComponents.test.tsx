import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Accordion } from "./Accordion";
import { Combobox } from "./Combobox";
import { CurrencyInput } from "./CurrencyInput";
import { DatePicker } from "./DatePicker";
import { DateRangePicker } from "./DateRangePicker";
import { Drawer } from "./Drawer";
import { DropdownMenu } from "./DropdownMenu";
import { FileUpload } from "./FileUpload";
import { MultiSelect } from "./MultiSelect";
import { PasswordInput } from "./PasswordInput";
import { Stepper } from "./Stepper";
import { Switch } from "./Switch";
import { Tooltip } from "./Tooltip";

describe("Batch 4B-4D components", () => {
  it("validates selected files and reports application-owned file state", async () => {
    const user = userEvent.setup();
    const onFilesChange = vi.fn();
    render(<FileUpload label="Evidence files" accept=".pdf" maxSize={10} onFilesChange={onFilesChange} />);
    const input = screen.getByLabelText("Evidence files") as HTMLInputElement;
    await user.upload(input, new File(["this file is definitely too large"], "evidence.pdf", { type: "application/pdf" }));
    expect(screen.getByRole("alert")).toHaveTextContent("too large");
    expect(onFilesChange).toHaveBeenCalledWith([]);
  });

  it("toggles passwords, switches and clears native dates", async () => {
    const user = userEvent.setup();
    render(<><PasswordInput label="Password" /><Switch label="Enabled" /><DatePicker label="Date" defaultValue="2026-10-13" clearable /></>);
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    const toggle = screen.getByRole("switch", { name: "Enabled" });
    await user.click(toggle);
    expect(toggle).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Clear date" }));
    expect(screen.getByLabelText("Date")).toHaveValue("");
  });

  it("supports keyboard selection in accordion, combobox and multi-select", async () => {
    const user = userEvent.setup();
    const options = [{ value: "one", label: "One" }, { value: "two", label: "Two" }];
    render(<><Accordion items={[{ id: "one", title: "First section", content: <p>First content</p> }]} /><Combobox label="Single" options={options} /><MultiSelect label="Many" options={options} /></>);
    await user.click(screen.getByRole("button", { name: "First section" }));
    expect(screen.getByText("First content")).toBeVisible();
    const combo = screen.getByRole("combobox", { name: "Single" });
    await user.click(combo);
    await user.keyboard("{Enter}");
    expect(combo).toHaveValue("One");
    const multi = screen.getByRole("combobox", { name: "Many" });
    await user.click(multi);
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Remove One" })).toBeInTheDocument();
  });

  it("dismisses combobox and multi-select popups on outside interaction and Escape", async () => {
    const user = userEvent.setup();
    const options = [{ value: "one", label: "One" }, { value: "two", label: "Two" }];
    render(<><Combobox label="Single" options={options} /><MultiSelect label="Many" options={options} /><button type="button">Outside</button></>);

    const combo = screen.getByRole("combobox", { name: "Single" });
    await user.click(combo);
    expect(screen.getByRole("listbox")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    const multi = screen.getByRole("combobox", { name: "Many" });
    await user.click(multi);
    expect(screen.getByRole("listbox")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("supports enhanced combobox states, clear actions and disabled keyboard options", async () => {
    const user = userEvent.setup();
    const onLoadMore = vi.fn();
    const options = [
      { value: "disabled", label: "Unavailable", disabled: true },
      { value: "one", label: "One", description: "Primary option" },
    ];
    render(<Combobox label="Enhanced" options={options} defaultValue="one" defaultInputValue="One" clearable hasMore onLoadMore={onLoadMore} />);

    const input = screen.getByRole("combobox", { name: "Enhanced" });
    expect(input).toHaveValue("One");
    await user.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(input).toHaveValue("");
    await user.click(input);
    await user.keyboard("{ArrowDown}{Enter}");
    expect(input).toHaveValue("One");
    await user.click(input);
    await user.click(screen.getByRole("button", { name: "Load more options" }));
    expect(onLoadMore).toHaveBeenCalledOnce();
  });

  it("supports multi-select limits, chip overflow, select-all and Backspace removal", async () => {
    const user = userEvent.setup();
    const options = ["One", "Two", "Three", "Four"].map((label) => ({ value: label.toLowerCase(), label }));
    render(<MultiSelect label="Enhanced many" options={options} maxSelections={3} maxVisibleChips={2} showSelectAll />);

    const input = screen.getByRole("combobox", { name: "Enhanced many" });
    await user.click(input);
    await user.click(screen.getByRole("button", { name: "Select all" }));
    expect(screen.getAllByText("3 selected")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "+1" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+1" }));
    await user.click(screen.getByRole("button", { name: "Remove Three" }));
    await user.click(input);
    await user.keyboard("{Backspace}");
    expect(screen.queryByRole("button", { name: "Remove Two" })).not.toBeInTheDocument();
  });

  it("keeps drawer focus semantics and localized tooltip/menu affordances", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<><Drawer title="Filters" trigger={<button type="button">Open filters</button>}><p>Filter content</p></Drawer><Tooltip defaultOpen content="Helpful detail"><button type="button">Info</button></Tooltip><DropdownMenu trigger={<button type="button">Actions</button>} items={[{ id: "edit", label: "Edit", onSelect }]} /></>);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Helpful detail");
    await user.click(screen.getByRole("button", { name: "Open filters" }));
    expect(screen.getByRole("dialog", { name: "Filters" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("emits numeric currency values and exposes current step status", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<><CurrencyInput label="Budget" currency="USD" value={100} onValueChange={onValueChange} /><DateRangePicker label="Period" defaultValue={{ start: "2026-01-01", end: "2026-02-01" }} /><Stepper steps={[{ id: "one", label: "One" }, { id: "two", label: "Two" }]} defaultStep="two" /></>);
    expect(screen.getByRole("navigation", { name: "Progress" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Two/ })).toHaveAttribute("aria-current", "step");
    const budget = screen.getByLabelText("Budget");
    await user.click(budget);
    await user.clear(budget);
    await user.type(budget, "250");
    expect(onValueChange).toHaveBeenLastCalledWith(250);
  });
});
