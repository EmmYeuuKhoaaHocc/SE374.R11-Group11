import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Button } from "./Button";
import { ButtonGroup } from "./ButtonGroup";
import { DescriptionList } from "./DescriptionList";
import { Divider } from "./Divider";
import { Skeleton } from "./Skeleton";

describe("layout and loading primitives", () => {
  it("uses separator semantics and responsive description-list semantics", () => {
    render(
      <>
        <Divider />
        <Divider orientation="vertical" />
        <DescriptionList items={[{ label: "Status", value: "Active" }]} />
      </>,
    );

    expect(screen.getAllByRole("separator")).toHaveLength(2);
    expect(screen.getByText("Status").tagName).toBe("DT");
    expect(screen.getByText("Active").tagName).toBe("DD");
  });

  it("keeps skeletons quiet and gives named button groups group semantics", () => {
    render(
      <>
        <Skeleton width="10rem" />
        <ButtonGroup aria-label="Record actions"><Button>Save</Button><Button variant="outline">Cancel</Button></ButtonGroup>
      </>,
    );

    expect(document.querySelector("[aria-hidden='true']")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Record actions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });
});
