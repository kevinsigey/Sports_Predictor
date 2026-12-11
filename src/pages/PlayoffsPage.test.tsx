import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { PlayoffsPage } from "./PlayoffsPage";
import type { PlayoffOdds, SportApi } from "../types";
import cfp2026 from "./__fixtures__/cfp2026.json";
import nfl2026 from "./__fixtures__/nfl2026.json";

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
    fireEvent.click(await screen.findByRole("button", { name: "Table" }));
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

  describe("bracket", () => {
    const real = cfp2026 as unknown as PlayoffOdds;
    const box = async (id: string) => screen.findByTestId(`game-${id}`);

    it("is the default view, one column per round", async () => {
      playoffs.mockImplementation(async () => real);
      render(<PlayoffsPage />);
      const bracket = await screen.findByRole("region", { name: "Bracket" });
      for (const r of ["First round", "Quarterfinals", "Semifinals", "Final"]) expect(bracket).toHaveTextContent(r);
      expect(screen.queryByRole("region", { name: "Round by round" })).toBeNull();
    });

    it("first-round box shows both teams' chance to win it", async () => {
      playoffs.mockImplementation(async () => real);
      render(<PlayoffsPage />);
      const g = await box("R1-8v9");
      expect(g).toHaveTextContent(/BYU\s*52%/);
      expect(g).toHaveTextContent(/Indiana\s*48%/);
    });

    it("undecided slot lists who could arrive; a game's lines sum to 100%", async () => {
      playoffs.mockImplementation(async () => real);
      render(<PlayoffsPage />);
      const g = await box("QF-Peach");
      expect(g).toHaveTextContent(/Georgia\s*77%/);
      expect(g).toHaveTextContent(/Indiana\s*13%/);
      expect(g).toHaveTextContent(/BYU\s*9%/);
    });

    it("folds long candidate lists into +n others", async () => {
      playoffs.mockImplementation(async () => real);
      render(<PlayoffsPage />);
      expect(await box("F")).toHaveTextContent(/\+4 others/);
    });

    // The backend writes the winner's NAME into the next game's slot once a game is decided (not "W:<id>").
    const settle = (p: PlayoffOdds, id: string, winner: string) => {
      p.games.find((g) => g.id === id)!.winner = winner;
      for (const g of p.games) {
        if (g.a === `W:${id}`) g.a = winner;
        if (g.b === `W:${id}`) g.b = winner;
      }
    };

    it("keeps decided games in the bracket when slots hold the winner's name", async () => {
      const p = structuredClone(real);
      for (const [id, w] of [["R1-8v9", "Indiana"], ["R1-5v12", "Texas"], ["QF-Peach", "Georgia"], ["QF-Rose", "Wake Forest"], ["SF-Orange", "Georgia"]]) settle(p, id, w);
      playoffs.mockImplementation(async () => p);
      render(<PlayoffsPage />);
      for (const id of ["R1-8v9", "R1-5v12", "QF-Peach", "QF-Rose", "SF-Orange", "F", "SF-Sugar", "R1-7v10"]) expect(await box(id)).toBeInTheDocument();
    });

    it("a decided game marks the winner and drops the loser downstream", async () => {
      const decided = structuredClone(real);
      decided.games.find((g) => g.id === "R1-8v9")!.winner = "Indiana";
      for (const t of decided.teams) {
        if (t.team === "BYU") t.reach = { ...t.reach, "2": 0, "3": 0, "4": 0 };
        if (t.team === "Indiana") t.reach = { ...t.reach, "2": 1 };
      }
      playoffs.mockImplementation(async () => decided);
      render(<PlayoffsPage />);
      const r1 = await box("R1-8v9");
      expect(r1).toHaveTextContent(/Indiana\s*✓/);
      expect(r1).toHaveTextContent(/BYU\s*—/);
      expect(await box("QF-Peach")).not.toHaveTextContent("BYU");
    });
  });

  describe("NFL (real Dec 10 payload)", () => {
    const nfl = nfl2026 as unknown as PlayoffOdds;
    beforeEach(() => {
      sport = "nfl";
      playoffs.mockImplementation(async () => nfl);
    });

    it("shows seed odds per conference, top 5 by playoff chance", async () => {
      render(<PlayoffsPage />);
      expect(await screen.findByRole("region", { name: "Bracket" })).toBeInTheDocument(); // bracket stays the default
      fireEvent.click(screen.getByRole("button", { name: "Seeds" }));
      const afc = await screen.findByTestId("seeds-AFC");
      expect(afc).toHaveTextContent("BUF");
      expect(afc).toHaveTextContent("JAX");
      expect(afc).toHaveTextContent("PIT");
      expect(afc).not.toHaveTextContent("CIN"); // 6th by playoff chance
      expect(screen.getByTestId("seeds-NFC")).toBeInTheDocument();
    });

    it("seed odds are readable without hover", async () => {
      render(<PlayoffsPage />);
      fireEvent.click(await screen.findByRole("button", { name: "Seeds" }));
      const afc = await screen.findByTestId("seeds-AFC");
      const text = within(afc).getByText(/BUF seed odds: seed 1 65%, seed 2 23%/);
      expect(text.closest("[aria-hidden]")).toBeNull();
    });

    it("team button shows per-seed odds as visible text", async () => {
      render(<PlayoffsPage />);
      fireEvent.click(await screen.findByRole("button", { name: "Seeds" }));
      const afc = await screen.findByTestId("seeds-AFC");
      const btn = within(afc).getByRole("button", { name: /BUF/ });
      expect(btn).toHaveAttribute("aria-expanded", "false");
      fireEvent.click(btn);
      expect(btn).toHaveAttribute("aria-expanded", "true");
      expect(within(afc).getByTestId("seed-detail-BUF")).toHaveTextContent("1: 65% · 2: 23% · 3: 9%");
    });

    it("hides seed odds once the field is set", async () => {
      playoffs.mockImplementation(async () => ({ ...nfl, field_set: true }));
      render(<PlayoffsPage />);
      await screen.findByRole("region", { name: "Bracket" });
      expect(screen.queryByRole("button", { name: "Seeds" })).toBeNull();
    });

    it("bracket splits AFC and NFC around the Super Bowl", async () => {
      render(<PlayoffsPage />);
      const bracket = await screen.findByRole("region", { name: "Bracket" });
      expect(bracket).toHaveTextContent("Most likely bracket");
      const heads = within(bracket).getAllByRole("heading").map((h) => h.textContent);
      expect(heads).toEqual(["Wild card", "Divisional", "Conference", "Super Bowl", "Conference", "Divisional", "Wild card"]);
    });

    it("known wild-card matchup shows the game's own odds", async () => {
      render(<PlayoffsPage />);
      const wc = await screen.findByTestId("game-AFC-WC-2v7");
      expect(wc).toHaveTextContent("KC");
      expect(wc).toHaveTextContent("68%");
      expect(wc).toHaveTextContent("32%");
    });

    it("open slot says TBD", async () => {
      render(<PlayoffsPage />);
      const div = await screen.findByTestId("game-AFC-DIV-2");
      expect(div).toHaveTextContent("TBD");
      expect(within(await screen.findByTestId("game-AFC-DIV-1")).getByText("BUF")).toBeInTheDocument();
    });
  });
});
