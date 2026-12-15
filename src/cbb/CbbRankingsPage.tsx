import { useEffect, useId, useState } from "react";
import { EmptyState, ErrorState, Skeleton } from "../predictor-ui";
import { loadCbbSnapshot } from "./api";
import { FullView } from "./FullView";
import { TeamLink, useCbbDetail } from "./CbbDetail";
import type { CbbRanking, CbbSnapshot } from "./types";

const DEF_HINT = "Points allowed per 100 possessions relative to the league; lower is better";

function RankingsTable({ rows, full, onTeam }: { rows: CbbRanking[]; full?: boolean; onTeam: (team: string) => void }) {
  // Off/Def/Tempo are the first columns to drop on a 375px screen (DESIGN-RULES 11).
  const narrow = full ? "" : "hidden sm:table-cell";
  return (
    <table className={`w-full text-xs ${full ? "min-w-[34rem]" : ""}`}>
      <thead>
        <tr className="text-left text-pr-text-dim">
          <th className="pb-2 pr-2 font-medium">Rank</th>
          <th className="pb-2 pr-2 font-medium">Team</th>
          <th className="pb-2 pr-2 text-right font-medium">Net</th>
          <th className={`${narrow} pb-2 pr-2 text-right font-medium`}>Off</th>
          <th title={DEF_HINT} className={`${narrow} pb-2 pr-2 text-right font-medium`}>Def</th>
          <th className={`${narrow} pb-2 pr-2 text-right font-medium`}>Tempo</th>
          <th className="pb-2 text-right font-medium">Record</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.rank} className="border-t border-pr-rule/40">
            <td className="py-1.5 pr-2 font-mono text-pr-text-dim">{r.rank}</td>
            <td className="py-1.5 pr-2"><TeamLink name={r.team} onOpen={onTeam} espnId={r.espn_id} /></td>
            <td className="py-1.5 pr-2 text-right font-mono tabular-nums text-pr-text">
              {r.net >= 0 ? "+" : ""}{r.net.toFixed(1)}
            </td>
            <td className={`${narrow} py-1.5 pr-2 text-right font-mono tabular-nums text-pr-text-dim`}>{r.off.toFixed(1)}</td>
            <td className={`${narrow} py-1.5 pr-2 text-right font-mono tabular-nums text-pr-text-dim`}>{r.dfn.toFixed(1)}</td>
            <td className={`${narrow} py-1.5 pr-2 text-right font-mono tabular-nums text-pr-text-dim`}>{r.tempo.toFixed(1)}</td>
            <td className="py-1.5 text-right font-mono tabular-nums text-pr-text-dim">{r.wins}-{r.losses}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CbbRankingsPage() {
  const [snapshot, setSnapshot] = useState<CbbSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const filterId = useId();
  const { showTeam, panel } = useCbbDetail(snapshot);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    loadCbbSnapshot()
      .then((s) => { if (!cancelled) setSnapshot(s); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : String(err)); });
    return () => { cancelled = true; };
  }, [attempt]);

  if (error) return <ErrorState message={`Couldn't load rankings: ${error}`} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!snapshot) return <Skeleton label="Loading rankings…" />;

  const ranked = [...snapshot.rankings].sort((a, b) => a.rank - b.rank);
  if (ranked.length === 0) return <EmptyState message="No rankings available yet." />;

  const filtered = ranked.filter((r) => r.team.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div>
      <section className="rounded-pr border border-pr-rule bg-pr-panel p-4">
        <h2 className="font-pr-display text-lg font-semibold uppercase tracking-wide text-pr-text">Rankings</h2>
        <p className="mb-3 text-xs text-pr-text-dim">
          Opponent-adjusted points per 100 possessions, fitted through {snapshot.asof}.
        </p>
        <RankingsTable rows={ranked.slice(0, 5)} onTeam={showTeam} />
        <button type="button" onClick={() => setShowAll(true)}
          className="mt-3 rounded-pr border border-pr-rule bg-pr-panel-2 px-3 py-1.5 text-xs font-semibold text-pr-text transition-colors hover:border-pr-accent">
          Show all {ranked.length} teams
        </button>
      </section>
      {showAll && (
        <FullView title="All teams" onClose={() => setShowAll(false)}>
          <div className="mb-3 flex items-center gap-2">
            <label htmlFor={filterId} className="text-xs text-pr-text-dim">Find team</label>
            <input id={filterId} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Team name"
              className="rounded-pr border border-pr-rule bg-pr-panel px-2 py-1.5 text-sm text-pr-text placeholder:text-pr-text-faint focus:border-pr-accent focus:outline-none" />
          </div>
          <div className="overflow-x-auto">
            <RankingsTable rows={filtered} full onTeam={showTeam} />
          </div>
        </FullView>
      )}
      {panel}
    </div>
  );
}
