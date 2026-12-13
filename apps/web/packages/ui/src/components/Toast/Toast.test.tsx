import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ToastProvider, useToast } from "./Toast";
function ToastTrigger() {
 const { toast } = useToast();
 return <button onClick={() => toast({ description: "Your changes are saved.", title: "Saved", variant: "success" })}>Show toast</button>;
}
describe("Toast", () => {
 it("renders a dismissible toast through the provider", async () => {
   const user = userEvent.setup();
   render(
<ToastProvider>
<ToastTrigger />
</ToastProvider>,
   );
   await user.click(screen.getByRole("button", { name: "Show toast" }));
   expect(screen.getByRole("status")).toHaveTextContent("SavedYour changes are saved.");
   await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
   expect(screen.queryByRole("status")).not.toBeInTheDocument();
 });
});