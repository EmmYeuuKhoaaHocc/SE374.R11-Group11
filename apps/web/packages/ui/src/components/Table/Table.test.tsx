import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Body, Caption, Cell, Head, Header, Row, Table } from "./index";

describe("Table", () => {
  it("preserves native table semantics and forwards attributes", () => {
    render(
      <Table data-testid="requests">
        <Caption>Requests</Caption>
        <Header><Row><Head scope="col">Reference</Head></Row></Header>
        <Body><Row><Cell>EDU-001</Cell></Row></Body>
      </Table>,
    );

    expect(screen.getByRole("table", { name: "Requests" })).toHaveAttribute("data-testid", "requests");
    expect(screen.getByRole("columnheader", { name: "Reference" })).toHaveAttribute("scope", "col");
    expect(screen.getByRole("cell", { name: "EDU-001" })).toBeVisible();
  });
});
