import { useEffect, useState } from "react";
import type { PlayoffGame, PlayoffOdds, PlayoffTeamOdds } from "../types";
import { useSport } from "../context/SportContext";
import { TeamLogo } from "../components/TeamName";
import { pct } from "../predictor-ui/fmt";

const PEEK = 5;
const FALLBACK_SEASON = 2026;

/** A probability, or a dash when there is none. Exactly 0 or 1 are settled facts, not live odds. */
function odds(p: number | null | undefined): string {
  if (p == null) return "—";
  if (p === 0) return "—";
  if (p === 1) return "✓";
  return pct(p);
}

function asOf(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** This team's games where both sides are known, from its own point of view. */
function teamGames(games: PlayoffGame[], team: string) {
  return games
    .filter((g) => g.p_a != null && (g.a === team || g.b === team))
    .map((g) => {
      const isA = g.a === team;
      const flip = (p: number | null) => (p == null ? null : isA ? p : 1 - p);
      return { id: g.id, round: g.round, date: g.date, bowl: g.bowl, opponent: isA ? g.b : g.a, p: flip(g.p_a), market: flip(g.market_p_a), winner: g.winner };
    });
}

function TitleOdds({ teams }: { teams: PlayoffTeamOdds[] }) {
  const { sport } = useSport();
  const [all, setAll] = useState(false);
  const shown = all ? teams : teams.slice(0, PEEK);
  return (
    <section aria-label="Title odds" className="rounded-xl border border-sp-border bg-sp-850/40 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-sp-text-faint">Title odds</h3>
        <span className="text-xs text-sp-text-faint">model · Kalshi</span>
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {shown.map((t) => (
          <li key={t.team} data-testid={`title-${t.team}`} className="flex items-center gap-2 rounded-lg border border-sp-border/50 px-3 py-2">
            <TeamLogo sport={sport} team={t.team} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-sp-text">{t.team}</span>
            <span className="font-mono text-base font-semibold text-sp-text">{odds(t.champion)}</span>
            <span className="w-10 text-right font-mono text-xs text-sp-text-faint">{odds(t.market_champion)}</span>
          </li>
        ))}
      </ul>
      {teams.length > PEEK && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 text-xs text-sp-text-dim underline">
          {all ? "Show fewer" : `Show all ${teams.length}`}
        </button>
      )}
    </section>
  );
}

function RoundTable({ data }: { data: PlayoffOdds }) {
  const { sport } = useSport();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const rounds = Object.keys(data.rounds).sort();
  const shown = all ? data.teams : data.teams.slice(0, PEEK);
  return (
    <section aria-label="Round by round" className="rounded-xl border border-sp-border bg-sp-850/40 p-4">
      <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-sp-text-faint">Chance to reach each round</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-sp-text-faint">
              <th className="pb-2 pr-2 font-medium">Seed · team</th>
              {rounds.map((r) => (
                <th key={r} className="pb-2 pr-2 text-right font-medium">{data.rounds[r]}</th>
              ))}
              <th className="pb-2 text-right font-medium">Title</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((t) => {
              const isOpen = open === t.team;
              return [
                <tr key={t.team} className="border-t border-sp-border/40">
                  <td className="py-1.5 pr-2">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpen(isOpen ? null : t.team)}
                      className="flex items-center gap-2 font-medium text-sp-text"
                    >
                      <span className="w-5 font-mono text-sp-text-faint">{t.seed ?? "—"}</span>
                      <TeamLogo sport={sport} team={t.team} size="sm" />
                      {t.team}
                      <span aria-hidden className="text-sp-text-faint">{isOpen ? "▾" : "▸"}</span>
                    </button>
                  </td>
                  {rounds.map((r) => (
                    <td key={r} className="py-1.5 pr-2 text-right font-mono text-sp-text-dim">{odds(t.reach[r])}</td>
                  ))}
                  <td className="py-1.5 text-right font-mono font-semibold text-sp-text">{odds(t.champion)}</td>
                </tr>,
                isOpen && (
                  <tr key={`${t.team}-detail`}>
                    <td colSpan={rounds.length + 2} data-testid={`detail-${t.team}`} className="pb-3 pl-7 text-sp-text-dim">
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {rounds.map((r) => (
                          <span key={r}>{data.rounds[r]} {odds(t.reach[r])}</span>
                        ))}
                        <span>Kalshi title {odds(t.market_champion)}</span>
                      </div>
                      {teamGames(data.games, t.team).map((g) => (
                        <div key={g.id} className="mt-1">
                          {data.rounds[String(g.round)]} · {g.bowl ?? g.date} vs {g.opponent}: model {odds(g.p)}, Kalshi {odds(g.market)}
                          {g.winner && ` · final: ${g.winner} won`}
                        </div>
                      ))}
                    </td>
                  </tr>
                ),
              ];
            })}
          </tbody>
        </table>
      </div>
      {data.teams.length > PEEK && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 text-xs text-sp-text-dim underline">
          {all ? "Show fewer" : `Show all ${data.teams.length}`}
        </button>
      )}
    </section>
  );
}

export function PlayoffsPage() {
  const { api, sport } = useSport();
  const [season, setSeason] = useState(FALLBACK_SEASON);
  const [data, setData] = useState<PlayoffOdds | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.currentWeek().then((cw) => { if (!cancelled) setSeason(cw.season); }).catch(() => {});
    return () => { cancelled = true; };
  }, [api, sport]);

  useEffect(() => {
    let cancelled = false;
    setData(undefined); setError(null);
    (api.playoffs ? api.playoffs(season) : Promise.resolve(null))
      .then((r) => { if (!cancelled) setData(r); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : String(err)); });
    return () => { cancelled = true; };
  }, [api, sport, season]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold uppercase tracking-wide text-sp-text">{season} Playoffs</h2>
        {data && <span className="text-xs text-sp-text-faint">as of {asOf(data.generated_at)} · {data.n_sims.toLocaleString()} simulations</span>}
      </div>
      {data === undefined && !error && <p className="text-sm text-sp-text-faint">Loading…</p>}
      {error && <p role="alert" className="text-sm text-loss">{error}</p>}
      {data === null && (
        <p className="text-sm text-sp-text-faint">{sport === "nfl" ? "NFL bracket arrives in January, once seeding is close." : "No bracket yet."}</p>
      )}
      {data && (
        <>
          <TitleOdds teams={data.teams} />
          <RoundTable data={data} />
          <p className="text-xs text-sp-text-faint">Playoff samples are small; one season can't show accuracy.</p>
        </>
      )}
    </div>
  );
}
