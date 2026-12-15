import { useEffect, useState } from "react";
import { EmptyState, ErrorState, Skeleton, kickoff, pct } from "../predictor-ui";
import { loadCbbSnapshot } from "./api";
import { TeamLink, useCbbDetail } from "./CbbDetail";
import type { CbbProjected, CbbProjectedGame, CbbSnapshot } from "./types";

const ROUND_NAME: Record<number, string> = {
  0: "Opening round", 1: "Round of 64", 2: "Round of 32", 3: "Sweet 16", 4: "Elite 8",
  5: "National semifinals", 6: "Championship",
};
const FINAL_FOUR = "Final Four";

function Side({ team, seed, p, pick, onTeam }: {
  team: string; seed: number | undefined; p: number; pick: boolean; onTeam: (t: string) => void;
}) {
  return (
    <div data-pick={pick} className={`flex items-baseline gap-2 ${pick ? "font-semibold text-pr-text" : "text-pr-text-dim"}`}>
      <span className="w-5 shrink-0 text-right font-mono tabular-nums text-pr-text-faint">{seed ?? "—"}</span>
      <span className="min-w-0 flex-1 truncate"><TeamLink name={team} onOpen={onTeam} /></span>
      <span className="font-mono tabular-nums">{pct(p)}</span>
    </div>
  );
}

function Game({ g, seeds, onTeam }: { g: CbbProjectedGame; seeds: Map<string, number>; onTeam: (t: string) => void }) {
  return (
    <li className="rounded-pr border border-pr-rule bg-pr-panel px-2 py-1 text-xs">
      <Side team={g.a} seed={seeds.get(g.a)} p={g.p_a} pick={g.pick === g.a} onTeam={onTeam} />
      <Side team={g.b} seed={seeds.get(g.b)} p={1 - g.p_a} pick={g.pick === g.b} onTeam={onTeam} />
    </li>
  );
}

function Round({ round, games, seeds, onTeam }: {
  round: number; games: CbbProjectedGame[]; seeds: Map<string, number>; onTeam: (t: string) => void;
}) {
  const name = ROUND_NAME[round];
  return (
    <div className="flex flex-col">
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-pr-text-dim">{name}</h4>
      <ul aria-label={name} className="flex flex-1 flex-col justify-around gap-1">
        {games.map((g) => <Game key={g.id} g={g} seeds={seeds} onTeam={onTeam} />)}
      </ul>
    </div>
  );
}

const byNumber = (a: CbbProjectedGame, b: CbbProjectedGame) => +a.id.split("-")[1] - +b.id.split("-")[1];

function Region({ data, region, seeds, onTeam }: {
  data: CbbProjected; region: string; seeds: Map<string, number>; onTeam: (t: string) => void;
}) {
  const games = data.games.filter((g) => g.region === region).sort(byNumber);
  const opening = games.filter((g) => g.round === 0);
  return (
    <section aria-label={region} className="flex flex-col gap-3">
      {opening.length > 0 && (
        <div>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-pr-text-dim">{ROUND_NAME[0]}</h4>
          <ul aria-label={ROUND_NAME[0]} className="grid grid-cols-2 gap-1 lg:grid-cols-4">
            {opening.map((g) => <Game key={g.id} g={g} seeds={seeds} onTeam={onTeam} />)}
          </ul>
        </div>
      )}
      <div className="overflow-x-auto">
        <div className="grid min-w-[44rem] grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((r) => (
            <Round key={r} round={r} games={games.filter((g) => g.round === r)} seeds={seeds} onTeam={onTeam} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalFour({ data, seeds, onTeam }: { data: CbbProjected; seeds: Map<string, number>; onTeam: (t: string) => void }) {
  const semis = data.games.filter((g) => g.round === 5).sort(byNumber);
  const final = data.games.find((g) => g.round === 6);
  const champ = data.teams.find((t) => t.team === final?.pick);
  return (
    <section aria-label={FINAL_FOUR} className="overflow-x-auto">
      <div className="grid min-w-[32rem] grid-cols-3 items-center gap-3">
        <Round round={5} games={semis} seeds={seeds} onTeam={onTeam} />
        <Round round={6} games={final ? [final] : []} seeds={seeds} onTeam={onTeam} />
        {champ && (
          <p data-testid="champion" className="rounded-pr border border-pr-accent bg-pr-panel px-3 py-2 text-sm text-pr-text">
            Champion pick: <span className="font-semibold">{champ.team}</span>
            <span className="block text-xs text-pr-text-dim">{pct(champ.p_title)} to win it all</span>
          </p>
        )}
      </div>
    </section>
  );
}

export function CbbBracketPage() {
  const [snapshot, setSnapshot] = useState<CbbSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<string | null>(null);
  const { showTeam, panel } = useCbbDetail(snapshot);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    loadCbbSnapshot()
      .then((s) => { if (!cancelled) setSnapshot(s); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : String(err)); });
    return () => { cancelled = true; };
  }, [attempt]);

  if (error) return <ErrorState message={`Couldn't load the bracket: ${error}`} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!snapshot) return <Skeleton label="Loading bracket…" />;
  const t = snapshot.tournament;
  const data = t?.projected;
  if (t?.bracket && !data) return <EmptyState message="The real bracket is out: see the Tournament tab for each team's odds." />;
  if (!t || !data) return <EmptyState message="The projected bracket appears with the next update." />;

  const seeds = new Map(data.teams.map((x) => [x.team, x.seed]));
  const shown = view ?? data.regions[0];
  const views = [...data.regions, FINAL_FOUR];
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3 p-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-pr-display text-lg font-semibold uppercase tracking-wide text-pr-text">If the season ended today</h2>
          <p className="max-w-prose text-xs text-pr-text-dim">
            76 teams seeded by our ratings, not the selection committee; each conference&apos;s top-rated team takes its
            automatic bid. Percentages are each team&apos;s chance to win that game; bold is our pick. The real bracket
            replaces this on Selection Sunday ({kickoff(t.selection_sunday)}).
          </p>
        </div>
        <div role="group" aria-label="Bracket view" className="flex flex-wrap gap-1">
          {views.map((v) => (
            <button key={v} type="button" aria-pressed={v === shown} onClick={() => setView(v)}
              className={`rounded-pr border px-3 py-1 text-xs font-semibold ${v === shown ? "border-pr-accent text-pr-text" : "border-pr-rule text-pr-text-dim hover:text-pr-text"}`}>
              {v}
            </button>
          ))}
        </div>
      </div>
      {shown === FINAL_FOUR
        ? <FinalFour data={data} seeds={seeds} onTeam={showTeam} />
        : <Region data={data} region={shown} seeds={seeds} onTeam={showTeam} />}
      {panel}
    </div>
  );
}
