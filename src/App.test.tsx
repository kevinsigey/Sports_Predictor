import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import type { SportApi } from "./types";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
function okJson(data: unknown) { return { ok: true, status: 200, json: () => Promise.resolve(data) }; }

const api = {
  currentWeek: vi.fn(async () => ({ season: 2026, week: 7 })),
  games: vi.fn(async () => []),
  predictionsBatch: vi.fn(async () => ({})),
  playerProps: vi.fn(async () => []),
  hubTeams: vi.fn(async (season: number) => ({ season, teams: [] })),
  hubPlayers: vi.fn(async (season: number) => ({ season, players: [], leaderboards: {} })),
  standings: vi.fn(async () => []),
  trackRecord: vi.fn(async () => ({
    games: { n_resolved: 0, pct_moneyline_correct: null, pct_ats_correct: null, pct_totals_correct: null, weekly: [] },
    player_props: {
      anytime_td: { n_resolved: 0, hit_rate_when_called: null, brier_score: null },
      passing_yards: { n_resolved: 0, mean_absolute_error: null },
      rushing_yards: { n_resolved: 0, mean_absolute_error: null },
      receiving_yards: { n_resolved: 0, mean_absolute_error: null },
    },
  })),
  powerRankings: vi.fn(async () => ({ season: 2026, rankings: [] })),
  gamePrediction: vi.fn(), gameVerdict: vi.fn(), predictionsForWeek: vi.fn(async () => []),
  retrain: vi.fn(), teamForm: vi.fn(), headToHead: vi.fn(),
} as unknown as SportApi;

vi.mock("./context/SportContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./context/SportContext")>();
  return { ...actual, useSport: () => ({ sport: "nfl", setSport: () => {}, api }) };
});

describe("family frame", () => {
  it("names the site, links every Predictor sport, and marks the current one", async () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("NFL Predictor");
    const sports = screen.getByRole("navigation", { name: "Sports" });
    // GlobalNav leads with the Home entry (the hub), then lists the sports
    // in canonical order: Premier League, NFL, College football, NBA, College basketball, F1,
    // then Paper Trading.
    expect([...sports.querySelectorAll("a")].map((a) => a.textContent)).toEqual([
      "Home", "Premier League", "NFL", "College football", "NBA", "College basketball", "F1", "Paper Trading",
    ]);
    expect(screen.getByRole("link", { name: "NFL" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "College football" })).toHaveAttribute("href", "?sport=cfb");
    expect(screen.getByRole("link", { name: "College basketball" })).toHaveAttribute("href", "?sport=cbb");
    expect(screen.getByRole("link", { name: "NBA" }).getAttribute("href")).toMatch(/^https:\/\/nba\./);
    expect(screen.getByRole("link", { name: "Paper Trading" }).getAttribute("href")).toBe("https://40-160-91-131.sslip.io/paper.html");
    expect(await screen.findByText("No games scheduled for this week.")).toBeInTheDocument();
  });
});

describe("App tab shell", () => {
  it("keeps visited tabs mounted and hides inactive ones instead of unmounting", async () => {
    render(<App />);
    expect(await screen.findByText("No games scheduled for this week.")).toBeInTheDocument();
    // Teams now lives in Standings as its "Team stats" view.
    expect(screen.queryByRole("tab", { name: "Teams" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Standings" }));
    fireEvent.click(await screen.findByRole("button", { name: "Team stats" }));
    expect(await screen.findByText("No team stats for 2026 yet.")).toBeInTheDocument();
    // Games tab content is still in the document, just hidden.
    expect(screen.getByText("No games scheduled for this week.")).toBeInTheDocument();
    expect(document.querySelector('[data-tab="games"]')).toHaveStyle("display: none");
    expect(document.querySelector('[data-tab="standings"]')).not.toHaveStyle("display: none");
  });

  it("starts the cross-sport preload shortly after first paint", async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockReset();
      fetchMock.mockImplementation((url: string) =>
        String(url).endsWith("/current-week")
          ? Promise.resolve(okJson({ season: 2026, week: 7 }))
          : Promise.resolve(okJson([])),
      );
      render(<App />);
      // Nothing preloaded before the delay.
      expect(fetchMock).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1000);
      // Let the preload's promise chain settle.
      for (let i = 0; i < 20; i++) await Promise.resolve();
      const urls = fetchMock.mock.calls.map((c) => String(c[0]));
      expect(urls).toContain("/api/nfl/current-week");
      expect(urls).toContain("/api/cfb/current-week");
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-warms both sports in the background when the tab becomes visible again", async () => {
    vi.useFakeTimers();
    const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, "visibilityState");
    try {
      fetchMock.mockReset();
      fetchMock.mockImplementation((url: string) =>
        String(url).endsWith("/current-week")
          ? Promise.resolve(okJson({ season: 2026, week: 7 }))
          : Promise.resolve(okJson([])),
      );
      render(<App />);
      await vi.advanceTimersByTimeAsync(1000);
      for (let i = 0; i < 20; i++) await Promise.resolve();
      await vi.advanceTimersByTimeAsync(61 * 60_000);
      fetchMock.mockClear();
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      for (let i = 0; i < 50; i++) await Promise.resolve();
      const urls = fetchMock.mock.calls.map((c) => String(c[0]));
      expect(urls).toContain("/api/nfl/current-week");
      expect(urls).toContain("/api/cfb/current-week");
      expect(urls).toContain("/api/nfl/predictions/2026/7/batch");
      expect(urls).toContain("/api/cfb/predictions/2026/7/batch");
    } finally {
      if (visibilityDescriptor) Object.defineProperty(document, "visibilityState", visibilityDescriptor);
      vi.useRealTimers();
    }
  });
});

describe("refine 2026-12-14", () => {
  it("mounts a tab reached by Back, and never loads a week before the current one is known", async () => {
    (api.games as ReturnType<typeof vi.fn>).mockClear();
    window.history.replaceState(null, "", "/?sport=nfl");
    render(<App />);
    // Skeleton, not an empty "no games" flash, while the current week loads.
    expect(screen.getByText("Loading games…")).toBeInTheDocument();
    expect(screen.queryByText("No games scheduled for this week.")).not.toBeInTheDocument();
    expect(await screen.findByText("No games scheduled for this week.")).toBeInTheDocument();
    // Every week the Games page asked for is the current week (7), none for week 1.
    expect((api.games as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[1])).not.toContain(1);
    const { act } = await import("@testing-library/react");
    act(() => {
      window.history.replaceState(null, "", "/?sport=nfl&tab=standings");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByRole("tab", { name: "Standings" })).toHaveAttribute("aria-selected", "true");
    const panel = document.querySelector<HTMLElement>('[data-tab="standings"]');
    expect(panel).not.toBeNull();
    expect(panel!.style.display).toBe("");
  });
});
