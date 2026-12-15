import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import fixture from "./__fixtures__/cbb.json";
import App from "../App";

vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: () => Promise.resolve(fixture) })));

vi.mock("../context/SportContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../context/SportContext")>();
  return { ...actual, useSport: () => ({ sport: "cbb", setSport: () => {}, api: {} }) };
});

beforeEach(() => window.history.replaceState(null, "", "/?sport=cbb"));
afterEach(() => window.history.replaceState(null, "", "/?sport=cbb"));

describe("?sport=cbb", () => {
  it("shows the CBB site with its own Games and Rankings tabs, not the football tabs", async () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("CBB Predictor");
    expect(screen.getByRole("link", { name: "College basketball" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("tab", { name: "Games" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Players" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Rankings" }));
    expect(await screen.findByRole("button", { name: "Show all 32 teams" })).toBeInTheDocument();
  });

  it("opens the Tournament tab from ?tab=tournament", async () => {
    window.history.replaceState(null, "", "/?sport=cbb&tab=tournament");
    render(<App />);
    expect(screen.getByRole("tab", { name: "Tournament" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByRole("heading", { name: "Tournament outlook", level: 2 })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Show all 13 teams" })).toBeInTheDocument();
  });

  it("opens Track record from ?tab=track-record, the football sites' name, and from the old ?tab=record", () => {
    for (const tab of ["track-record", "record"]) {
      window.history.replaceState(null, "", `/?sport=cbb&tab=${tab}`);
      const { unmount } = render(<App />);
      expect(screen.getByRole("tab", { name: "Track record" })).toHaveAttribute("aria-selected", "true");
      unmount();
    }
  });
});
