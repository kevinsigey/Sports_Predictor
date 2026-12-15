import { useEffect, useId, useState } from "react";
import { EmptyState, ErrorState, Skeleton } from "../predictor-ui";
import { kickoff, pct, pctFine } from "../predictor-ui/fmt";
import { loadCbbSnapshot } from "./api";
import { BracketView } from "./CbbBracket";
import { FullView } from "./FullView";
import { TeamLink, useCbbDetail } from "./CbbDetail";
import type { CbbSnapshot, CbbTournamentTeam } from "./types";

const DASH = "—";
const PEEK = 5;

function TournamentTable({ rows, full = false, onTeam }: { rows: CbbTournamentTeam[]; full?: boolean; onTeam: (team: string) => void }) {
  // R32/S16/E8 are the first columns to drop on a 375px screen (DESIGN-RULES 11).
  const narrow = "hidden sm:table-cell";
  const num = "py-1.5 pr-2 text-right font-mono tabular-nums";
  const dim = "text-pr-text-dim";
  const title = "text-pr-text";
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="text-left text-pr-text-dim">
          <th className="pb-2 pr-2 font-medium">Team</th>
          <th className="pb-2 pr-2 font-medium">Conf</th>
          {full ? (
            <>
              <th className="pb-2 pr-2 text-right font-medium">Make</th>
              <th className="pb-2 pr-2 text-right font-medium">Seed</th>
              <th className={`${narrow} pb-2 pr-2 text-right font-medium`}>R32</th>
              <th className={`${narrow} pb-2 pr-2 text-right font-medium`}>S16</th>
              <th className={`${narrow} pb-2 pr-2 text-right font-medium`}>E8</th>
              <th className="pb-2 pr-2 text-right font-medium">F4</th>
              <th className="pb-2 pr-2 text-right font-medium">Final</th>
              <th className="pb-2 pr-2 text-right font-medium">Title</th>
              <th className="pb-2 text-right font-medium">Kalshi</th>
            </>
          ) : (
            <>
              <th className="pb-2 pr-2 text-right font-medium">Title</th>
              <th className="pb-2 pr-2 text-right font-medium">Kalshi</th>
              <th className="pb-2 pr-2 text-right font-medium">Make</th>
              <th className="pb-2 text-right font-medium">Seed</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.team} className="border-t border-pr-rule/40">
            <td className="py-1.5 pr-2"><TeamLink name={t.team} onOpen={onTeam} espnId={t.espn_id} /></td>
            <td className={`py-1.5 pr-2 ${dim}`}>{t.conf}</td>
            {full ? (
              <>
                <td className={`${num} ${dim}`}>{pct(t.p_make)}</td>
                <td className={`${num} ${dim}`}>{t.seed_mode ?? DASH}</td>
                <td className={`${num} ${dim} ${narrow}`}>{pct(t.p_r32)}</td>
                <td className={`${num} ${dim} ${narrow}`}>{pct(t.p_s16)}</td>
                <td className={`${num} ${dim} ${narrow}`}>{pct(t.p_e8)}</td>
                <td className={`${num} ${dim}`}>{pct(t.p_f4)}</td>
                <td className={`${num} ${dim}`}>{pct(t.p_final)}</td>
                <td className={`${num} ${title}`}>{pctFine(t.p_title)}</td>
                <td className={`py-1.5 text-right font-mono tabular-nums ${dim}`}>
                  {t.kalshi_title == null ? DASH : pctFine(t.kalshi_title)}
                </td>
              </>
            ) : (
              <>
                <td className={`${num} ${title}`}>{pctFine(t.p_title)}</td>
                <td className={`${num} ${dim}`}>{t.kalshi_title == null ? DASH : pctFine(t.kalshi_title)}</td>
                <td className={`${num} ${dim}`}>{pct(t.p_make)}</td>
                <td className={`py-1.5 text-right font-mono tabular-nums ${dim}`}>{t.seed_mode ?? DASH}</td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CbbTournamentPage() {
  const [snapshot, setSnapshot] = useState<CbbSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const { showTeam, panel } = useCbbDetail(snapshot);
  const filterId = useId();

  useEffect(() => {
    let cancelled = false;
    setError(null);
    loadCbbSnapshot()
      .then((s) => { if (!cancelled) setSnapshot(s); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : String(err)); });
    return () => { cancelled = true; };
  }, [attempt]);

  if (error) return <ErrorState message={"Couldn't load the tournament outlook."} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!snapshot) return <Skeleton label="Loading tournament outlook…" />;

  const tournament = snapshot.tournament;
  if (tournament == null || tournament.teams.length === 0) {
    return <EmptyState message="Tournament outlook starts once the backtest passes." />;
  }

  if (tournament.bracket) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-2 p-4">
        <BracketView bracket={tournament.bracket} onTeam={showTeam} espnIds={new Map(snapshot.rankings.map((r) => [r.team, r.espn_id]))} />
        {panel}
      </div>
    );
  }

  const ranked = [...tournament.teams].sort((a, b) => b.p_title - a.p_title);
  const filtered = ranked.filter((t) => t.team.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-2 p-4">
      <section className="rounded-pr border border-pr-rule bg-pr-panel p-4">
        <h2 className="font-pr-display text-lg font-semibold uppercase tracking-wide text-pr-text">Tournament outlook</h2>
        <TournamentTable rows={ranked.slice(0, PEEK)} onTeam={showTeam} />
        {ranked.length > PEEK && <button type="button" onClick={() => setShowAll(true)}
          className="mt-3 rounded-pr border border-pr-rule bg-pr-panel-2 px-3 py-1.5 text-xs font-semibold text-pr-text transition-colors hover:border-pr-accent">
          Show all {ranked.length} teams
        </button>}
      </section>
      <div className="flex flex-col gap-1">
        <p className="text-xs text-pr-text-dim">
          How this works: a projected 76-team field, {tournament.scenarios} × {tournament.sims_per_scenario} simulations;
          ratings drift to Selection Sunday ({kickoff(tournament.selection_sunday)}, {tournament.days_to_selection} days away).
          Seeds follow our ratings, not the committee.
        </p>
        <p className="text-xs text-pr-text-dim">
          Updated <time dateTime={tournament.as_of}>{new Date(tournament.as_of).toLocaleString()}</time>
        </p>
      </div>
      {showAll && (
        <FullView title="Tournament outlook" onClose={() => setShowAll(false)}>
          <div className="mb-3 flex items-center gap-2">
            <label htmlFor={filterId} className="text-xs text-pr-text-dim">Find a team</label>
            <input id={filterId} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Team name"
              className="rounded-pr border border-pr-rule bg-pr-panel px-2 py-1.5 text-sm text-pr-text placeholder:text-pr-text-faint focus:border-pr-accent focus:outline-none" />
          </div>
          <div className="overflow-x-auto">
            <TournamentTable rows={filtered} full onTeam={showTeam} />
          </div>
        </FullView>
      )}
      {panel}
    </div>
  );
}
