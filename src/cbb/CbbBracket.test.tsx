import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import fixture from "./__fixtures__/cbb_bracket.json";
import type { CbbSnapshot } from "./types";

const base = fixture as unknown as CbbSnapshot;
const stub = (data: unknown) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => data })));
const withPool = (pool: object) => ({ ...base, tournament: { ...base.tournament!, bracket: { ...base.tournament!.bracket!, pool } } });

beforeEach(() => {
  vi.resetModules();
  stub(fixture);
});

async function renderPage() {
  const { CbbTournamentPage } = await import("./CbbTournamentPage");
  return render(<CbbTournamentPage />);
}

describe("Bracket view", () => {
  it("replaces the outlook with the real bracket's top five by title chance", async () => {
    await renderPage();
    const card = (await screen.findByRole("heading", { name: "Bracket" })).closest("section") as HTMLElement;
    expect(screen.queryByRole("heading", { name: "Tournament outlook" })).not.toBeInTheDocument();
    const rows = within(within(card).getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.map((r) => within(r).getAllByRole("cell")[0].textContent))
      .toEqual(["Illinois", "Utah St.", "Iowa St.", "Duke", "Vanderbilt"]);
    expect(within(rows[0]).getByText("South 3")).toBeInTheDocument();
    expect(within(rows[0]).getByText("26%")).toBeInTheDocument(); // Kalshi
    expect(within(rows[1]).getAllByRole("cell").at(-1)).toHaveTextContent("—"); // no Kalshi price: a dash
  });

  it("Open bracket shows all four regions in bracket order, every team, opening-round losers marked out", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Open bracket" }));
    const dialog = screen.getByRole("dialog", { name: "Bracket" });
    for (const r of ["West", "Midwest", "East", "South"]) expect(within(dialog).getByRole("heading", { name: r })).toBeInTheDocument();
    const rows = within(dialog).getAllByRole("row").filter((r) => within(r).queryAllByRole("cell").length > 0);
    expect(rows).toHaveLength(68);
    const south = within(dialog).getByRole("heading", { name: "South" }).closest("section") as HTMLElement;
    const seeds = within(south).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);
    expect(seeds.slice(0, 5)).toEqual(["1", "16", "16", "8", "9"]); // a First Four pair sits on its line
    const smu = within(dialog).getByText("SMU").closest("tr") as HTMLElement;
    expect(within(smu).getAllByRole("cell")[2]).toHaveTextContent("Out");
  });

  it("pool picks switch by pool size and list all 63 picks behind a click", async () => {
    await renderPage();
    const card = (await screen.findByRole("heading", { name: "Pool picks" })).closest("section") as HTMLElement;
    expect(within(card).getByRole("button", { name: "10", pressed: true })).toBeInTheDocument();
    expect(within(card).getByText("Champion").nextSibling).toHaveTextContent("Illinois");
    fireEvent.click(within(card).getByRole("button", { name: "1000" }));
    expect(within(card).getByRole("button", { name: "1000", pressed: true })).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "See all 63 picks" }));
    const dialog = screen.getByRole("dialog", { name: "Pool picks: pool of 1000" });
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(63);
    expect(within(dialog).getByRole("heading", { name: "Round of 64" })).toBeInTheDocument();
  });

  it("says what the picks are waiting for, never an empty table", async () => {
    stub(withPool({ status: "waiting_for_opening_round", opening_games_left: 3 }));
    await renderPage();
    expect(await screen.findByText(/once the opening round is played \(3 games left\)/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "See all 63 picks" })).not.toBeInTheDocument();
  });

  it("marks locked picks", async () => {
    stub(withPool({ ...base.tournament!.bracket!.pool, status: "locked" }));
    await renderPage();
    expect(await screen.findByText("Locked")).toBeInTheDocument();
  });
});
