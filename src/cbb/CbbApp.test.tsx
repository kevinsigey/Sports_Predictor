import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import fixture from "./__fixtures__/cbb.json";
import App from "../App";

vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: () => Promise.resolve(fixture) })));

vi.mock("../context/SportContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../context/SportContext")>();
  return { ...actual, useSport: () => ({ sport: "cbb", setSport: () => {}, api: {} }) };
});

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
});
