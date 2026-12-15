import { describe, expect, it } from "vitest";
import { dayCards, gameDays, startDay } from "./cards";
import type { CbbGame, CbbPick } from "./types";

const game = (over: Partial<CbbGame> = {}): CbbGame => ({
  date: "2026-12-15", tip_off: "2026-12-16T01:00:00+00:00", home: "Duke", away: "Kansas",
  home_espn_id: "150", away_espn_id: "2305", neutral: false, home_rank: 3, away_rank: 9,
  pred_margin: 4.2, pred_total: 150.4, home_win_prob: 0.64, kalshi_home_prob: 0.6,
  kalshi_ticker: "KXNCAAMBGAME-X-DUKE", edge: 0.04, ...over,
});

const pick = (over: Partial<CbbPick> = {}): CbbPick => ({
  date: "2026-12-14", home: "Duke", away: "Kansas", pick: "Duke", prob: 0.7, home_pts: 80, away_pts: 70,
  hit: true, made_at: "2026-12-13T13:00:00+00:00", tip_off: "2026-12-15T00:00:00+00:00", pre_tip: true, ...over,
});

const NOW = Date.parse("2026-12-15T18:00:00Z");

describe("gameDays and startDay", () => {
  it("lists graded and upcoming days once, oldest first, and opens on the first day with an unplayed game", () => {
    const days = gameDays([game(), game({ date: "2026-12-16" })], [pick(), pick({ date: "2026-12-12" })]);
    expect(days).toEqual(["2026-12-12", "2026-12-14", "2026-12-15", "2026-12-16"]);
    expect(startDay(days, [game(), game({ date: "2026-12-16" })], NOW)).toBe("2026-12-15");
  });

  it("opens on the last graded day when nothing is still to play", () => {
    expect(startDay(["2026-12-12", "2026-12-14"], [], NOW)).toBe("2026-12-14");
  });
});

describe("dayCards", () => {
  it("prices an upcoming game: away left, home right, model pick, Kalshi favourite, the line in words", () => {
    const [c] = dayCards("2026-12-15", [game()], [], NOW, "UTC");
    expect(c.left.name).toBe("Kansas");
    expect(c.right.name).toBe("Duke");
    expect(c.centre).toBe("1:00 AM");
    expect(c.pick).toEqual({ label: "Duke", prob: 0.64 });
    expect(c.market).toEqual({ label: "Duke", prob: 0.6 });
    expect(c.meta).toBe("Duke by 4.2 · Total 150.4 · Edge +4.0 pts on Duke · #9 v #3");
    expect(c.bar).toEqual([{ label: "Kansas", prob: expect.closeTo(0.36) }, { label: "Duke", prob: 0.64 }]);
    expect(c.status).toBe("next");
  });

  it("says no line (null) when Kalshi has no market, and edge goes unsaid", () => {
    const [c] = dayCards("2026-12-15", [game({ kalshi_home_prob: null, edge: null })], [], NOW, "UTC");
    expect(c.market).toBeNull();
    expect(c.meta).not.toMatch(/Edge/);
  });

  it("marks only the earliest unplayed tip as next up, and a game past tip with no result as live, then awaiting", () => {
    const early = game({ home: "A", tip_off: "2026-12-15T23:00:00Z" });
    const late = game({ home: "B", tip_off: "2026-12-16T02:00:00Z" });
    const cards = dayCards("2026-12-15", [late, early], [], NOW, "UTC");
    expect(cards.map((c) => [c.right.name, c.status])).toEqual([["A", "next"], ["B", undefined]]);
    const live = dayCards("2026-12-15", [game({ tip_off: "2026-12-15T17:00:00Z" })], [], NOW, "UTC")[0];
    expect(live.status).toBe("live");
    const stale = dayCards("2026-12-15", [game({ tip_off: "2026-12-15T09:00:00Z" })], [], NOW, "UTC")[0];
    expect(stale.status).toBeUndefined();
    expect(stale.when).toBe("Tue 15 Dec · Awaiting result");
  });

  it("shows a graded pick with its score and verdict, and discloses a pick made after tip-off", () => {
    const cards = dayCards("2026-12-14", [], [pick(), pick({ home: "Gonzaga", hit: false, pre_tip: false })], NOW, "UTC");
    expect(cards[0]).toMatchObject({ centre: "70–80", when: "Mon 14 Dec · Final", status: "called", pick: { label: "Duke", prob: 0.7 } });
    expect(cards[1].status).toBe("rebuilt");
  });

  it("prefers the graded pick over the snapshot's stale upcoming copy of the same game", () => {
    const cards = dayCards("2026-12-14", [game({ date: "2026-12-14" })], [pick()], NOW, "UTC");
    expect(cards).toHaveLength(1);
    expect(cards[0].status).toBe("called");
  });

  it("orders by tip-off, or by the pick's confidence", () => {
    const a = game({ home: "A", tip_off: "2026-12-16T01:00:00Z", home_win_prob: 0.55 });
    const b = game({ home: "B", tip_off: "2026-12-16T03:00:00Z", home_win_prob: 0.1 });
    expect(dayCards("2026-12-15", [b, a], [], NOW, "UTC").map((c) => c.right.name)).toEqual(["A", "B"]);
    expect(dayCards("2026-12-15", [a, b], [], NOW, "UTC", "confidence").map((c) => c.right.name)).toEqual(["B", "A"]);
  });

  it("shows a dash for an unknown tip time", () => {
    expect(dayCards("2026-12-15", [game({ tip_off: null })], [], NOW, "UTC")[0].centre).toBe("—");
  });
});

describe("calibration", () => {
  it("counts pre-tip graded picks within 5 points of the probability, and stays quiet under 20", async () => {
    const { calibration } = await import("./cards");
    const near = Array.from({ length: 20 }, (_, i) => pick({ prob: 0.62 + (i % 3) * 0.01, hit: i < 15 }));
    const far = [pick({ prob: 0.9 }), pick({ prob: 0.62, pre_tip: false })];
    expect(calibration([...near, ...far], 0.64)).toEqual({ n: 20, rate: 0.75 });
    expect(calibration(near.slice(0, 19), 0.64)).toBeNull();
  });
});

describe("track record series", () => {
  it("buckets every graded pick by its stated confidence, and counts each day oldest first", async () => {
    const { calibrationBuckets, dayPoints } = await import("./cards");
    const picks = [pick({ prob: 0.55 }), pick({ prob: 0.58, hit: false }), pick({ prob: 0.93, date: "2026-12-12" }), pick({ prob: 1 })];
    expect(calibrationBuckets(picks)).toEqual([
      { bucket: "50-60%", n: 2, correct: 1 }, { bucket: "60-70%", n: 0, correct: 0 }, { bucket: "70-80%", n: 0, correct: 0 },
      { bucket: "80-90%", n: 0, correct: 0 }, { bucket: "90-100%", n: 2, correct: 2 },
    ]);
    expect(dayPoints(picks)).toEqual([
      { weekStart: "2026-12-12", n: 1, correct: 1, tracked: true },
      { weekStart: "2026-12-14", n: 3, correct: 2, tracked: true },
    ]);
  });
});
