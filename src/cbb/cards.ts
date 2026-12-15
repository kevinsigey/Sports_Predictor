import { kickoff, margin, parseKickoff, stat, type Segment, type Side, type Status } from "../predictor-ui";
import type { CbbGame, CbbPick } from "./types";

/** One CBB game as a family MatchCard: away left, home right. Upcoming games carry today's model; played games
 *  carry only the pick the ledger recorded (results.picks), never a rebuilt one. */
export type CbbCard = {
  key: string;
  left: Side;
  right: Side;
  centre: string;
  when: string;
  status?: Status;
  pick?: { label: string; prob: number };
  market?: { label: string; prob: number } | null;
  meta?: string;
  bar?: Segment[];
  game?: CbbGame;
  graded?: CbbPick;
};

export type SortMode = "tip" | "confidence";

const DASH = "—";
// Past tip with no result: Live for this long, then "Awaiting result" (the feed is behind or the game moved).
const LIVE_WINDOW_MS = 3 * 3600_000;
const tipMs = (iso?: string | null) => (iso ? parseKickoff(iso).getTime() : Number.NaN);
const pairKey = (date: string, home: string, away: string) => `${date}|${home}|${away}`;

/** Every day with a graded pick or an upcoming game, oldest first. */
export function gameDays(games: CbbGame[], picks: CbbPick[]): string[] {
  return [...new Set([...games.map((g) => g.date), ...picks.map((p) => p.date)])].sort();
}

/** The first day with a game still to play; else the latest graded day. */
export function startDay(days: string[], games: CbbGame[], now: number = Date.now()): string | undefined {
  const open = games.filter((g) => !(tipMs(g.tip_off) + LIVE_WINDOW_MS < now)).map((g) => g.date).sort();
  return open[0] ?? days[days.length - 1];
}

function localTime(iso: string | null | undefined, timeZone?: string): string {
  if (!iso) return DASH;
  return parseKickoff(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone });
}

function bar(away: string, home: string, homeProb: number): Segment[] {
  return [{ label: away, prob: 1 - homeProb }, { label: home, prob: homeProb }];
}

function favourite(home: string, away: string, homeProb: number) {
  if (homeProb === 0.5) return { label: "Toss-up", prob: 0.5 };
  return homeProb > 0.5 ? { label: home, prob: homeProb } : { label: away, prob: 1 - homeProb };
}

function upcoming(g: CbbGame, nextTip: number, now: number, timeZone?: string): CbbCard {
  const day = kickoff(g.date);
  const tip = tipMs(g.tip_off);
  const parts = [margin(g.home, g.away, g.pred_margin), `Total ${stat(g.pred_total)}`];
  if (g.edge != null) parts.push(`Edge +${(Math.abs(g.edge) * 100).toFixed(1)} pts on ${g.edge >= 0 ? g.home : g.away}`);
  if (g.away_rank != null && g.home_rank != null) parts.push(`#${g.away_rank} v #${g.home_rank}`);
  const card: CbbCard = {
    key: pairKey(g.date, g.home, g.away),
    left: { code: g.away, name: g.away },
    right: { code: g.home, name: g.home },
    centre: localTime(g.tip_off, timeZone),
    when: g.neutral ? `${day} · Neutral` : day,
    pick: favourite(g.home, g.away, g.home_win_prob),
    market: g.kalshi_home_prob == null ? null : favourite(g.home, g.away, g.kalshi_home_prob),
    meta: parts.join(" · "),
    bar: bar(g.away, g.home, g.home_win_prob),
    game: g,
  };
  if (tip <= now) {
    if (now - tip < LIVE_WINDOW_MS) card.status = "live";
    else card.when = `${day} · Awaiting result`;
  } else if (tip === nextTip) {
    card.status = "next";
  }
  return card;
}

function graded(p: CbbPick): CbbCard {
  const homeProb = p.pick === p.home ? p.prob : 1 - p.prob;
  return {
    key: pairKey(p.date, p.home, p.away),
    left: { code: p.away, name: p.away },
    right: { code: p.home, name: p.home },
    centre: `${p.away_pts}–${p.home_pts}`,
    when: `${kickoff(p.date)} · Final`,
    status: p.pre_tip ? (p.hit ? "called" : "missed") : "rebuilt",
    pick: { label: p.pick, prob: p.prob },
    bar: bar(p.away, p.home, homeProb),
    graded: p,
  };
}

/** One day's cards. A graded pick replaces the snapshot's copy of the same game; "next up" is the earliest
 *  unplayed tip across every day, so tomorrow's first game is not "next" while tonight's are still to come. */
export function dayCards(
  day: string, games: CbbGame[], picks: CbbPick[], now: number = Date.now(), timeZone?: string, sort: SortMode = "tip",
): CbbCard[] {
  const future = games.map((g) => tipMs(g.tip_off)).filter((t) => t > now);
  const nextTip = future.length ? Math.min(...future) : Number.NaN;
  const done = picks.filter((p) => p.date === day).map(graded);
  const seen = new Set(done.map((c) => c.key));
  const todo = games.filter((g) => g.date === day && !seen.has(pairKey(g.date, g.home, g.away)))
    .map((g) => upcoming(g, nextTip, now, timeZone));
  const cards = [...todo, ...done];
  const tipOf = (c: CbbCard) => tipMs(c.game?.tip_off ?? c.graded?.tip_off ?? null);
  return cards.sort(sort === "confidence"
    ? (a, b) => (b.pick?.prob ?? 0) - (a.pick?.prob ?? 0)
    : (a, b) => (Number.isNaN(tipOf(a)) ? 1 : Number.isNaN(tipOf(b)) ? -1 : tipOf(a) - tipOf(b)));
}

/** How often graded pre-tip picks within 5 points of `prob` were right; null under 20 such picks (too few to say). */
export function calibration(picks: CbbPick[], prob: number): { n: number; rate: number } | null {
  const near = picks.filter((p) => p.pre_tip && Math.abs(p.prob - prob) <= 0.05 + 1e-9);
  if (near.length < 20) return null;
  return { n: near.length, rate: near.filter((p) => p.hit).length / near.length };
}

const BUCKETS: [number, number][] = [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 1.0001]];

/** Every graded pick by stated confidence (the pick's own side, so always >= 50%), for "Does 70% mean 70%?". */
export function calibrationBuckets(picks: CbbPick[]): { bucket: string; n: number; correct: number }[] {
  return BUCKETS.map(([lo, hi]) => {
    const inside = picks.filter((p) => p.prob >= lo && p.prob < hi);
    return { bucket: `${Math.round(lo * 100)}-${Math.min(100, Math.round(hi * 100))}%`, n: inside.length, correct: inside.filter((p) => p.hit).length };
  });
}

/** Hit rate per game day, oldest first, in the shape the family strip draws. */
export function dayPoints(picks: CbbPick[]): { weekStart: string; n: number; correct: number; tracked: boolean }[] {
  const days = new Map<string, { n: number; correct: number }>();
  for (const p of picks) {
    const d = days.get(p.date) ?? { n: 0, correct: 0 };
    d.n += 1;
    d.correct += p.hit ? 1 : 0;
    days.set(p.date, d);
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([weekStart, d]) => ({ weekStart, ...d, tracked: true }));
}
