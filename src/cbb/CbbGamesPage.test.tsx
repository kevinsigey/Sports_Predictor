import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import cbb from "./__fixtures__/cbb.json";
import type { CbbSnapshot } from "./types";

const snapshot = cbb as CbbSnapshot;
const okResponse = (data: unknown) => ({ ok: true, status: 200, json: async () => data });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  // api.ts caches its promise for the page's life: a fresh module per test.
  vi.resetModules();
  fetchMock = vi.fn(async () => okResponse(cbb));
  vi.stubGlobal("fetch", fetchMock);
});

async function renderPage() {
  const { CbbGamesPage } = await import("./CbbGamesPage");
  return render(<CbbGamesPage />);
}

describe("CbbGamesPage", () => {
  it("shows a loading skeleton until the snapshot resolves", async () => {
    let resolve!: (value: unknown) => void;
    fetchMock.mockImplementation(() => new Promise((r) => { resolve = r; }));
    const { CbbGamesPage } = await import("./CbbGamesPage");
    render(<CbbGamesPage />);
    expect(screen.getByRole("status")).toHaveTextContent(/loading games/i);
    resolve(okResponse(cbb));
    expect(await screen.findByRole("button", { name: "Show all 8 games" })).toBeInTheDocument();
  });

  it("shows five rows and a Show all 8 games button", async () => {
    await renderPage();
    expect(await screen.findByRole("button", { name: "Show all 8 games" })).toBeInTheDocument();
    expect(screen.getAllByTestId(/^cbb-game-/)).toHaveLength(5);
    // First by date, then biggest |edge| (nulls last).
    expect(screen.getByTestId("cbb-game-100")).toBeInTheDocument(); // Duke, edge .067
    expect(screen.getByTestId("cbb-game-113")).toBeInTheDocument(); // Purdue, .041
    expect(screen.getByTestId("cbb-game-109")).toBeInTheDocument(); // Gonzaga, .037
    expect(screen.getByTestId("cbb-game-120")).toBeInTheDocument(); // Kansas, .03
    expect(screen.getByTestId("cbb-game-130")).toBeInTheDocument(); // Coppin St., null
  });

  it("lists all eight games grouped by date in the full view", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Show all 8 games" }));
    const dialog = screen.getByRole("dialog", { name: "All games" });
    expect(within(dialog).getAllByTestId(/^cbb-game-/)).toHaveLength(8);
    expect(within(dialog).getByText("Thu 10 Dec")).toBeInTheDocument();
    expect(within(dialog).getByText("Fri 11 Dec")).toBeInTheDocument();
  });

  it("shows a dash, never zero, for a missing Kalshi price and edge", async () => {
    await renderPage();
    const row = await screen.findByTestId("cbb-game-130");
    expect(row).toHaveTextContent("Kalshi —");
    expect(row).toHaveTextContent("Edge —");
    expect(row.textContent?.split("—")).toHaveLength(3);
    expect(row).not.toHaveTextContent("0%");
  });

  it("the Has Kalshi market filter hides marketless games on the page and in the full view", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Has Kalshi market" }));
    expect(screen.getAllByTestId(/^cbb-game-/)).toHaveLength(5);
    expect(screen.queryByTestId("cbb-game-130")).not.toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Show all 6 games" });
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "All games" });
    expect(within(dialog).getAllByTestId(/^cbb-game-/)).toHaveLength(6);
    expect(within(dialog).queryByTestId("cbb-game-130")).not.toBeInTheDocument(); // Coppin St.
    expect(within(dialog).queryByTestId("cbb-game-115")).not.toBeInTheDocument(); // Kentucky
  });

  it("reads a neutral game as vs and shows ranks", async () => {
    await renderPage();
    expect(await screen.findByTestId("cbb-game-100")).toHaveTextContent("#2 Houston vs #1 Duke");
  });

  it("renders a home win probability of 0.632 as 63%", async () => {
    const data = structuredClone(snapshot) as CbbSnapshot;
    data.games[0].home_win_prob = 0.632;
    fetchMock.mockResolvedValue(okResponse(data));
    await renderPage();
    const row = await screen.findByTestId("cbb-game-100");
    expect(row).toHaveTextContent("63%");
  });

  it("shows the model card with margin errors and a local Updated time", async () => {
    await renderPage();
    await screen.findByRole("button", { name: "Show all 8 games" });
    expect(screen.getByText("A-tuned")).toBeInTheDocument();
    expect(screen.getByText(/margin error 2015-26/)).toHaveTextContent("9.0");
    expect(screen.getByText(/Torvik's/)).toHaveTextContent("9.0");
    expect(screen.getByText(/Updated/)).toHaveTextContent(new Date(snapshot.generated_at).toLocaleString());
  });

  it("shows ErrorState when the fetch rejects", async () => {
    fetchMock.mockRejectedValue(new Error("boom"));
    await renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn.t load games/i);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("CbbGamesPage empty slate", () => {
  it("says there are no games when the snapshot has none, not that none have a market", async () => {
    const { CbbGamesPage } = await import("./CbbGamesPage");
    const { render: r, screen: s } = await import("@testing-library/react");
    const api = await import("./api");
    const spy = vi.spyOn(api, "loadCbbSnapshot").mockResolvedValue({ ...snapshot, games: [] });
    r(<CbbGamesPage />);
    expect(await s.findByText("No games in the next two days.")).toBeInTheDocument();
    spy.mockRestore();
  });
});

describe("CbbGamesPage game detail", () => {
  it("opens a game's detail from its row", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Houston vs #1 Duke/ }));
    expect(screen.getByRole("dialog", { name: "Houston vs Duke" })).toHaveTextContent("Model pick");
  });
});
