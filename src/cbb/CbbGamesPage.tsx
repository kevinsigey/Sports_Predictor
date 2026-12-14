import { useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorState, Skeleton, kickoff, pct, stat } from "../predictor-ui";
import { loadCbbSnapshot } from "./api";
import { FullView } from "./FullView";
import { useCbbDetail } from "./CbbDetail";
import type { CbbGame, CbbSnapshot } from "./types";

const PEEK = 5;
const DASH = "—";

function teamLabel(name: string, rank: number | null): string {
  return rank == null ? name : `#${rank} ${name}`;
}

function matchup(g: CbbGame): string {
  return `${teamLabel(g.away, g.away_rank)} ${g.neutral ? "vs" : "at"} ${teamLabel(g.home, g.home_rank)}`;
}

/** The favourite with its line; under half a point is a pick'em. */
function favLine(g: CbbGame): string {
  if (Math.abs(g.pred_margin) < 0.5) return "Pick";
  const favourite = g.pred_margin > 0 ? g.home : g.away;
  return `${favourite} -${Math.abs(g.pred_margin).toFixed(1)}`;
}

function edgeText(edge: number | null): string {
  if (edge == null) return DASH;
  const pts = edge * 100;
  return `${pts > 0 ? "+" : ""}${pts.toFixed(1)} pts`;
}

/** Date ascending, then biggest |edge| within a date; nulls last (DESIGN-RULES 3). */
function sortedGames(games: CbbGame[]): CbbGame[] {
  return [...games].sort((a, b) => {
    const date = a.date.localeCompare(b.date);
    if (date !== 0) return date;
    if (a.edge == null) return b.edge == null ? 0 : 1;
    if (b.edge == null) return -1;
    return Math.abs(b.edge) - Math.abs(a.edge);
  });
}

function groupByDate(games: CbbGame[]): [string, CbbGame[]][] {
  const groups = new Map<string, CbbGame[]>();
  for (const g of games) {
    if (!groups.has(g.date)) groups.set(g.date, []);
    groups.get(g.date)!.push(g);
  }
  return [...groups];
}

function GameRow({ g, onGame }: { g: CbbGame; onGame: (g: CbbGame) => void }) {
  return (
    <li data-testid={`cbb-game-${g.home_espn_id}`}>
      <button type="button" onClick={() => onGame(g)}
        className="flex w-full min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 rounded-pr border border-pr-rule bg-pr-panel px-3 py-2 text-left text-sm text-pr-text hover:border-pr-accent">
      <span title="Home win probability" className="font-pr-display text-xl font-semibold tabular-nums text-pr-text">
        {pct(g.home_win_prob)}
      </span>
      <span className="min-w-0 break-words">{matchup(g)}</span>
      <span className="text-pr-text-dim">{favLine(g)}</span>
      <span className="text-pr-text-dim">Kalshi {g.kalshi_home_prob == null ? DASH : pct(g.kalshi_home_prob)}</span>
      <span className="text-pr-text-dim">Edge {edgeText(g.edge)}</span>
      </button>
    </li>
  );
}

function GameGroups({ games, onGame }: { games: CbbGame[]; onGame: (g: CbbGame) => void }) {
  return (
    <>
      {groupByDate(games).map(([date, rows]) => (
        <section key={date}>
          <h3 className="mb-2 font-pr-display text-xs font-semibold uppercase tracking-wide text-pr-text-dim">{kickoff(date)}</h3>
          <ul className="flex flex-col gap-2">
            {rows.map((g) => <GameRow key={`${g.date}-${g.home}-${g.away}`} g={g} onGame={onGame} />)}
          </ul>
        </section>
      ))}
    </>
  );
}

export function CbbGamesPage() {
  const [snapshot, setSnapshot] = useState<CbbSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onlyMarket, setOnlyMarket] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { showGame, panel } = useCbbDetail(snapshot);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    loadCbbSnapshot()
      .then((s) => { if (!cancelled) setSnapshot(s); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); });
    return () => { cancelled = true; };
  }, [attempt]);

  const games = useMemo(() => {
    const all = snapshot?.games ?? [];
    return sortedGames(onlyMarket ? all.filter((g) => g.kalshi_home_prob != null) : all);
  }, [snapshot, onlyMarket]);

  if (error) {
    return <ErrorState message="Couldn't load games." onRetry={() => setAttempt((n) => n + 1)} />;
  }
  if (!snapshot) {
    return <Skeleton label="Loading games…" />;
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-4">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-pr border border-pr-rule bg-pr-panel px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-pr-display text-lg font-bold uppercase tracking-wide text-pr-text">{snapshot.model.name}</h2>
          <p className="text-xs text-pr-text-dim">
            margin error 2015-26 <span className="font-mono tabular-nums text-pr-text">{stat(snapshot.model.margin_mae_2015_2026)}</span>
            {" · "}Torvik&apos;s <span className="font-mono tabular-nums text-pr-text">{stat(snapshot.model.torvik_margin_mae)}</span>
          </p>
        </div>
        <p className="text-xs text-pr-text-dim">Updated <time dateTime={snapshot.generated_at}>{new Date(snapshot.generated_at).toLocaleString()}</time></p>
      </section>

      <label className="flex w-fit items-center gap-2 text-sm text-pr-text-dim">
        <input type="checkbox" checked={onlyMarket}
          onChange={(e) => setOnlyMarket(e.target.checked)}
          className="h-4 w-4 rounded-pr border border-pr-rule bg-pr-panel" />
        Has Kalshi market
      </label>

      {games.length === 0 ? (
        <EmptyState message={onlyMarket ? "No games with a Kalshi market yet." : "No games in the next two days."} />
      ) : (
        <>
          <GameGroups games={games.slice(0, PEEK)} onGame={showGame} />
          {games.length > PEEK && (
            <button type="button" onClick={() => setAllOpen(true)}
              className="w-fit rounded-pr border border-pr-rule bg-pr-panel px-3 py-1.5 text-sm font-semibold text-pr-text hover:border-pr-accent">
              Show all {games.length} games
            </button>
          )}
        </>
      )}

      {allOpen && (
        <FullView title="All games" onClose={() => setAllOpen(false)}>
          <GameGroups games={games} onGame={showGame} />
        </FullView>
      )}
      {panel}
    </div>
  );
}
