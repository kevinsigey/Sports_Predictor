import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { PlayoffsPage } from "./PlayoffsPage";
import type { PlayoffOdds, SportApi } from "../types";

const TEAMS = ["Georgia", "Notre Dame", "Wake Forest", "Utah", "Texas", "Miami"];
const payload: PlayoffOdds = {
  sport: "cfb", season: 2026, generated_at: "2026-12-10T12:00:00+00:00", model_version: "ridge@x", n_sims: 100000,
  rounds: { "1": "First round", "2": "Quarterfinals", "3": "Semifinals", "4": "Final" },
  teams: TEAMS.map((team, i) => ({
    team, seed: i + 1, reach: { "1": i < 4 ? 0 : 1, "2": 1 - i * 0.1, "3": 0.5 - i * 0.05, "4": 0.3 - i * 0.04 },
    champion: [0.41, 0.2, 0.09, 0.07, 0.05, 0.004][i], market_champion: i === 1 ? null : 0.3,
  })),
  games: [
    { id: "R1-5v12", round: 1, date: "2026-12-19", site: "a_home", bowl: null, a: "Texas", b: "Boise State", winner: null,
      p_a_raw_a_home: 0.78, p_a_raw_b_home: null, p_a: 0.78, market_p_a: null },
  ],
};

let sport = "cfb";
const playoffs = vi.fn(async (): Promise<PlayoffOdds | null> => payload);
const api = { currentWeek: vi.fn(async () => ({ season: 2026, week: 16 })), playoffs } as unknown as SportApi;

vi.mock("../context/SportContext", () => ({
  useSport: () => ({ sport, setSport: () => {}, api }),
}));

beforeEach(() => {
  sport = "cfb";
  playoffs.mockImplementation(async () => payload);
});

describe("PlayoffsPage", () => {
  it("renders title odds top 5 with Show all", async () => {
    render(<PlayoffsPage />);
    const title = await screen.findByRole("region", { name: "Title odds" });
    expect(title).toHaveTextContent("Georgia");
    expect(title).toHaveTextContent("41%");
    expect(title).not.toHaveTextContent("Miami");
    fireEvent.click(within(title).getByRole("button", { name: /show all/i }));
    expect(title).toHaveTextContent("Miami");
    expect(title).toHaveTextContent("<1%");
  });

  it("missing market shows dash", async () => {
    render(<PlayoffsPage />);
    const row = await screen.findByTestId("title-Notre Dame");
    expect(row).toHaveTextContent("—");
  });

  it("null payload shows January note on NFL", async () => {
    sport = "nfl";
    playoffs.mockImplementation(async () => null);
    render(<PlayoffsPage />);
    expect(await screen.findByText(/NFL bracket arrives in January/)).toBeInTheDocument();
  });

  it("null payload on CFB says no bracket yet", async () => {
    playoffs.mockImplementation(async () => null);
    render(<PlayoffsPage />);
    expect(await screen.findByText(/No bracket yet/)).toBeInTheDocument();
  });

  it("row expands to per-round odds", async () => {
    render(<PlayoffsPage />);
    const btn = await screen.findByRole("button", { name: /Texas/ });
    expect(screen.queryByTestId("detail-Texas")).toBeNull();
    fireEvent.click(btn);
    const detail = screen.getByTestId("detail-Texas");
    expect(detail).toHaveTextContent("Quarterfinals");
    expect(detail).toHaveTextContent("Boise State");
    expect(detail).toHaveTextContent("78%");
  });

  it("shows as-of time", async () => {
    render(<PlayoffsPage />);
    expect(await screen.findByText(/as of/i)).toBeInTheDocument();
  });

  it("eliminated team shows dash, not <1%", async () => {
    const out = { ...payload, teams: payload.teams.map((t, i) => (i === 0 ? { ...t, champion: 0 } : t)) };
    playoffs.mockImplementation(async () => out);
    render(<PlayoffsPage />);
    const chip = await screen.findByTestId("title-Georgia");
    expect(chip).not.toHaveTextContent("<1%");
    expect(chip).toHaveTextContent("—");
  });
});
