import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import fixture from "./__fixtures__/cbb.json";
import type { CbbSnapshot } from "./types";

const snapshot = fixture as CbbSnapshot;
const okResponse = (data: unknown) => ({ ok: true, status: 200, json: async () => data });

let fetchMock: ReturnType<typeof vi.fn>;
const stub = (data: unknown) => {
  fetchMock = vi.fn(async () => okResponse(data));
  vi.stubGlobal("fetch", fetchMock);
};

beforeEach(() => {
  // api.ts caches its promise for the page's life: a fresh module per test.
  vi.resetModules();
  stub(fixture);
});

async function renderPage() {
  const { CbbTournamentPage } = await import("./CbbTournamentPage");
  return render(<CbbTournamentPage />);
}

function rowFor(scope: HTMLElement, name: string): HTMLElement {
  return within(scope).getByText(name).closest("tr") as HTMLElement;
}

describe("CbbTournamentPage", () => {
  it("shows the top five teams in title order, not the whole field", async () => {
    await renderPage();
    expect(await screen.findByRole("heading", { name: "Tournament outlook" })).toBeInTheDocument();
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => within(r).getAllByRole("cell")[0].textContent))
      .toEqual(["Illinois", "Houston", "Duke", "Vanderbilt", "Utah St."]);
    expect(screen.queryByText("Gonzaga")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show all 13 teams" })).toBeInTheDocument();
  });

  it("shows a dash, never a number, for a null Kalshi title", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Show all 13 teams" }));
    const dialog = screen.getByRole("dialog", { name: "Tournament outlook" });
    const gonzaga = within(rowFor(dialog, "Gonzaga")).getAllByRole("cell");
    expect(gonzaga[gonzaga.length - 1]).toHaveTextContent("—");
    const illinois = within(rowFor(dialog, "Illinois")).getAllByRole("cell");
    expect(illinois[illinois.length - 1].textContent).toMatch(/%/);
  });

  it("Show all opens a dialog listing all 13 and the finder filters to one", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Show all 13 teams" }));
    const dialog = screen.getByRole("dialog", { name: "Tournament outlook" });
    const rows = within(within(dialog).getByRole("table")).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(13);
    expect(within(rows[0]).getByText("Illinois")).toBeInTheDocument();
    expect(within(rows[12]).getByText("Yale")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Find a team" }), { target: { value: "duke" } });
    const filtered = within(within(dialog).getByRole("table")).getAllByRole("row").slice(1);
    expect(filtered).toHaveLength(1);
    expect(within(filtered[0]).getByText("Duke")).toBeInTheDocument();
  });

  it("explains how the projection works and shows its local as-of time", async () => {
    await renderPage();
    await screen.findByRole("button", { name: "Show all 13 teams" });
    expect(screen.getByText(/How this works/)).toHaveTextContent("76-team");
    expect(screen.getByText(/How this works/)).toHaveTextContent("200 × 500");
    expect(screen.getByText(/How this works/)).toHaveTextContent("91 days away");
    expect(screen.getByText(/How this works/)).toHaveTextContent("not the committee");
    expect(screen.getByText(/Updated/)).toHaveTextContent(new Date(snapshot.tournament!.as_of).toLocaleString());
  });

  it("shows ErrorState when the fetch rejects", async () => {
    vi.resetModules();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const { CbbTournamentPage } = await import("./CbbTournamentPage");
    render(<CbbTournamentPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn.t load the tournament outlook/i);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("CbbTournamentPage with no tournament", () => {
  for (const [label, tournament] of [["null", null], ["missing", undefined]] as const) {
    it(`shows the backtest message and no percentages when tournament is ${label}`, async () => {
      const data = { ...snapshot } as CbbSnapshot & { tournament?: unknown };
      if (tournament === undefined) delete data.tournament;
      else data.tournament = tournament;
      stub(data);
      vi.resetModules();
      const { CbbTournamentPage } = await import("./CbbTournamentPage");
      render(<CbbTournamentPage />);
      expect(await screen.findByText("Tournament outlook starts once the backtest passes.")).toBeInTheDocument();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(document.body.textContent).not.toContain("%");
      expect(screen.queryByRole("button", { name: /Show all/ })).not.toBeInTheDocument();
    });
  }
});

describe("CbbTournamentPage team page", () => {
  it("opens a team's page from its name", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Illinois" }));
    expect(screen.getByRole("dialog", { name: "Illinois" })).toHaveTextContent("Makes the field");
  });
});
