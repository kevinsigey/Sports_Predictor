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

const cards = () => screen.getAllByTestId("cbb-card");

describe("CbbGamesPage", () => {
  it("shows a loading skeleton until the snapshot resolves", async () => {
    let resolve!: (value: unknown) => void;
    fetchMock.mockImplementation(() => new Promise((r) => { resolve = r; }));
    const { CbbGamesPage } = await import("./CbbGamesPage");
    render(<CbbGamesPage />);
    expect(screen.getByRole("status")).toHaveTextContent(/loading games/i);
    resolve(okResponse(cbb));
    expect(await screen.findByRole("heading", { name: "Thu 10 Dec" })).toBeInTheDocument();
  });

  it("opens on the first day with games to play, one match card per game with both teams", async () => {
    await renderPage();
    expect(await screen.findByRole("heading", { name: "Thu 10 Dec" })).toBeInTheDocument();
    expect(cards()).toHaveLength(6);
    expect(cards()[0]).toHaveTextContent("Houston");
    expect(cards()[0]).toHaveTextContent("Duke");
    expect(cards()[0]).toHaveTextContent("Model: Duke · 59%");
    expect(cards()[0]).toHaveTextContent("Market: Duke · 52%");
  });

  it("steps forward to the next day and back to a graded day with scores and verdicts", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /next day/i }));
    expect(await screen.findByRole("heading", { name: "Fri 11 Dec" })).toBeInTheDocument();
    expect(cards()).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /previous day/i }));
    fireEvent.click(screen.getByRole("button", { name: /previous day/i }));
    expect(await screen.findByRole("heading", { name: "Wed 9 Dec" })).toBeInTheDocument();
    expect(cards().some((c) => /Final/.test(c.textContent ?? ""))).toBe(true);
    expect(cards().some((c) => /Called it|Missed/.test(c.textContent ?? ""))).toBe(true);
  });

  it("the Has Kalshi market filter keeps only priced games", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Has Kalshi market" }));
    expect(cards()).toHaveLength(4);
    expect(screen.queryByText("Coppin St.")).not.toBeInTheDocument();
  });

  it("a game with no Kalshi market shows the model pick, never a 0% market", async () => {
    await renderPage();
    const card = (await screen.findAllByTestId("cbb-card")).find((c) => /Coppin St\./.test(c.textContent ?? ""))!;
    expect(card).not.toHaveTextContent("Market:");
    expect(card).not.toHaveTextContent("0%");
  });

  it("Most confident first puts the strongest pick first", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Most confident first" }));
    expect(cards()[0]).toHaveTextContent("Purdue");
  });

  it("states the model and its margin error beside Torvik's", async () => {
    await renderPage();
    const line = await screen.findByText(/margin error/);
    expect(line).toHaveTextContent("Model A-tuned");
    expect(line).toHaveTextContent("9.0");
  });

  it("shows ErrorState when the fetch rejects", async () => {
    fetchMock.mockRejectedValue(new Error("boom"));
    await renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn.t load games/i);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("says there are no games when the snapshot has none", async () => {
    fetchMock.mockResolvedValue(okResponse({ ...snapshot, games: [], results: { ...snapshot.results, picks: [] } }));
    await renderPage();
    expect(await screen.findByText("No games in the snapshot yet.")).toBeInTheDocument();
  });

  it("opens a game's detail from its card, and a played game's result", async () => {
    await renderPage();
    fireEvent.click(within((await screen.findAllByTestId("cbb-card"))[0]).getByRole("button"));
    expect(screen.getByRole("dialog", { name: "Houston vs Duke" })).toHaveTextContent("Model pick");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /close/i }));
    fireEvent.click(screen.getByRole("button", { name: /previous day/i }));
    fireEvent.click(within(cards()[0]).getByRole("button"));
    expect(screen.getByTestId("final-score")).toBeInTheDocument();
  });
});
