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

describe("FullView focus and stacking", () => {
  it("moves focus into the dialog, wraps Tab inside it, and returns focus to the opener on close", () => {
    const { rerender } = render(<><button type="button">opener</button></>);
    const opener = screen.getByRole("button", { name: "opener" });
    opener.focus();
    rerender(<><button type="button">opener</button>
      <FullView title="Duke" onClose={() => {}}><button type="button">inside</button></FullView></>);
    const close = screen.getByRole("button", { name: "Close" });
    const inside = screen.getByRole("button", { name: "inside" });
    expect(close).toHaveFocus();
    inside.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(close).toHaveFocus(); // past the last, back to the first
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(inside).toHaveFocus(); // before the first, round to the last
    rerender(<><button type="button">opener</button></>);
    expect(screen.getByRole("button", { name: "opener" })).toHaveFocus();
  });

  it("lets Escape close only the topmost of two stacked dialogs", () => {
    const list = vi.fn();
    const detail = vi.fn();
    render(<>
      <FullView title="All games" onClose={list}><p>rows</p></FullView>
      <FullView title="Duke" onClose={detail}><p>team</p></FullView>
    </>);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(detail).toHaveBeenCalledTimes(1);
    expect(list).not.toHaveBeenCalled();
  });
});
