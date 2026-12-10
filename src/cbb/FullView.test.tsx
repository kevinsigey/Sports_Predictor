import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FullView } from "./FullView";

describe("FullView", () => {
  it("renders a labelled modal dialog and closes on the button and on Escape", () => {
    const onClose = vi.fn();
    render(<FullView title="All games" onClose={onClose}><p>rows</p></FullView>);
    const dialog = screen.getByRole("dialog", { name: "All games" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("rows")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
