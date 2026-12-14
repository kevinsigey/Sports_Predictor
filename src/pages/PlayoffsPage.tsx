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

/** NFL only, until the field is set: each team's chance of each seed (1-7) and of making the playoffs. Shown as a
 *  view inside OddsView, not its own card, so the tab still fits one screen. */
function SeedOdds({ teams }: { teams: PlayoffTeamOdds[] }) {
  const { sport } = useSport();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const confs = [...new Set(teams.map((t) => t.conference).filter((c): c is string => !!c))].sort();
  return (
    <section aria-label="Seed odds">
      <p className="mb-2 text-xs text-sp-text-faint">Chance of each seed, 1 to 7 left to right, then of making the playoffs. Select a team for exact odds.</p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {confs.map((conf) => {
          const rows = teams.filter((t) => t.conference === conf).sort((a, b) => (b.make_playoffs ?? 0) - (a.make_playoffs ?? 0));
          return (
            <div key={conf} data-testid={`seeds-${conf}`}>
              <h4 className="mb-1 text-xs font-medium text-sp-text-faint">{conf}</h4>
              <ul>
                {(all ? rows : rows.slice(0, PEEK)).map((t) => (
                  <li key={t.team} className="py-0.5 text-xs">
                  <div className="flex items-center gap-2">
                    <TeamLogo sport={sport} team={t.team} size="sm" />
                    <button type="button" aria-expanded={open === t.team} onClick={() => setOpen(open === t.team ? null : t.team)}
                      className="w-12 text-left font-medium text-sp-text underline decoration-dotted">{t.team}</button>
                    <span className="sr-only">
                      {`${t.team} seed odds: ${[1, 2, 3, 4, 5, 6, 7].map((k) => `seed ${k} ${odds(t.seed_odds?.[String(k)] ?? 0)}`).join(", ")}`}
                    </span>
                    <span className="flex flex-1 gap-0.5" aria-hidden>
                      {[1, 2, 3, 4, 5, 6, 7].map((k) => {
                        const p = t.seed_odds?.[String(k)] ?? 0;
                        return (
                          <span key={k} title={`seed ${k}: ${odds(p)}`} className="relative h-3 flex-1 rounded-sm bg-sp-700">
                            <span className="absolute inset-0 rounded-sm bg-sp-text" style={{ opacity: p > 0 ? Math.max(p, 0.08) : 0 }} />
                          </span>
                        );
                      })}
                    </span>
                    <span className="w-10 text-right font-mono text-sp-text">{odds(t.make_playoffs)}</span>
                  </div>
                  {open === t.team && (
                    <p data-testid={`seed-detail-${t.team}`} className="pl-8 pt-0.5 font-mono text-sp-text-dim">
                      {[1, 2, 3, 4, 5, 6, 7].map((k) => `${k}: ${odds(t.seed_odds?.[String(k)] ?? 0)}`).join(" · ")}
                    </p>
                  )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      {teams.length > PEEK * confs.length && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 text-xs text-sp-text-dim underline">
          {all ? "Show fewer" : `Show all ${Math.max(...confs.map((c) => teams.filter((t) => t.conference === c).length))}`}
        </button>
      )}
    </section>
  );
}

const SLOT_CANDIDATES = 2;

/** Teams that can come out of a slot: the team itself, or everyone below that earlier game. */
function slotTeams(value: string | null, byId: Map<string, PlayoffGame>): string[] {
  if (value == null) return [];
  if (!value.startsWith("W:")) return [value];
  const g = byId.get(value.slice(2));
  return g ? [...slotTeams(g.a, byId), ...slotTeams(g.b, byId)] : [];
}

/** The earlier game that fills slot `value` of a game in `round`: "W:<id>" while undecided, or, once decided, the
 *  latest earlier game that team won (the backend writes the winner's name into the slot). None for a bye. */
function feeder(value: string | null, round: number, games: PlayoffGame[], byId: Map<string, PlayoffGame>): PlayoffGame | undefined {
  if (value == null) return undefined;
  if (value.startsWith("W:")) return byId.get(value.slice(2));
  return games.filter((g) => g.winner === value && g.round < round).sort((a, b) => b.round - a.round)[0];
}

/** Games per round under `root`, ordered by walking down from it so each column lines up with the game it feeds. */
function columns(root: PlayoffGame, games: PlayoffGame[], byId: Map<string, PlayoffGame>): [number, PlayoffGame[]][] {
  const cols = new Map<number, PlayoffGame[]>();
  const walk = (g: PlayoffGame) => {
    cols.set(g.round, [...(cols.get(g.round) ?? []), g]);
    for (const v of [g.a, g.b]) {
      const child = feeder(v, g.round, games, byId);
      if (child) walk(child);
    }
  };
  walk(root);
  return [...cols].sort(([a], [b]) => a - b);
}

function BracketGame({ game, data, byId, last }: { game: PlayoffGame; data: PlayoffOdds; byId: Map<string, PlayoffGame>; last: boolean }) {
  const { sport } = useSport();
  const byTeam = new Map(data.teams.map((t) => [t.team, t]));
  const r = String(game.round);
  // Chance to win THIS game, from today: reaching the next round (or the title, in the final).
  const win = (t: PlayoffTeamOdds) => (last ? t.champion : (t.reach[String(game.round + 1)] ?? 0));
  // A matchup with both teams known shows the model's odds for that game; a decided one shows the result.
  const known = !!game.a && !!game.b && !game.a.startsWith("W:") && !game.b.startsWith("W:");
  const lineP = (t: PlayoffTeamOdds, side: number) =>
    game.winner ? (t.team === game.winner ? 1 : 0) : known && game.p_a != null ? (side === 0 ? game.p_a : 1 - game.p_a) : win(t);
  const slot = (value: string | null) => {
    const cands = slotTeams(value, byId)
      .map((name) => byTeam.get(name))
      .filter((t): t is PlayoffTeamOdds => !!t && (t.reach[r] ?? 0) > 0)
      .sort((a, b) => win(b) - win(a));
    return { shown: cands.slice(0, SLOT_CANDIDATES), rest: cands.slice(SLOT_CANDIDATES) };
  };
  return (
    <div data-testid={`game-${game.id}`} className="rounded-lg border border-sp-border/60 bg-sp-900/40 px-2 py-1.5">
      <div className="mb-1 truncate text-xs uppercase tracking-wide text-sp-text-faint">
        {[game.bowl, game.date && new Date(`${game.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })].filter(Boolean).join(" · ")}
      </div>
      {[game.a, game.b].map((value, i) => {
        const { shown, rest } = slot(value);
        return (
          <div key={i} className={i ? "mt-1 border-t border-sp-border/30 pt-1" : ""}>
            {value == null && <div className="pl-5 text-xs text-sp-text-faint">TBD</div>}
            {shown.map((t) => {
              const settled = (t.reach[r] ?? 0) >= 1;
              const p = lineP(t, i);
              const out = p === 0;
              return (
                <div key={t.team} className={`flex items-center gap-1.5 text-xs ${out ? "text-sp-text-faint line-through" : settled ? "text-sp-text" : "text-sp-text-dim"}`}>
                  <span className="w-4 font-mono text-xs text-sp-text-faint">{t.seed ?? ""}</span>
                  <TeamLogo sport={sport} team={t.team} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{t.team}</span>
                  <span className="font-mono">{odds(p)}</span>
                </div>
              );
            })}
            {rest.length > 0 && (
              <div className="flex justify-between pl-5 text-xs text-sp-text-faint" title={rest.map((t) => `${t.team} ${odds(win(t))}`).join(", ")}>
                <span>+{rest.length} others</span>
                <span className="font-mono">{odds(rest.reduce((sum, t) => sum + win(t), 0))}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Bracket({ data }: { data: PlayoffOdds }) {
  const byId = new Map(data.games.map((g) => [g.id, g]));
  const final = data.games.reduce((a, b) => (b.round > a.round ? b : a));
  const half = (v: string | null) => {
    const root = feeder(v, final.round, data.games, byId);
    return root ? columns(root, data.games, byId) : [];
  };
  // NFL games name their half (AFC, NFC): reseeding means later slots have no fixed feeder game to walk.
  const halves = [...new Set(data.games.map((g) => g.half).filter((h): h is string => !!h))];
  const byHalf = (h: string): [number, PlayoffGame[]][] => {
    const m = new Map<number, PlayoffGame[]>();
    for (const g of data.games) if (g.half === h) m.set(g.round, [...(m.get(g.round) ?? []), g]);
    return [...m].sort(([a], [b]) => a - b);
  };
  const [left, right] = halves.length === 2 ? [byHalf(halves[0]), byHalf(halves[1])] : [half(final.a), half(final.b)];
  // Two halves meeting at the final: the left half reads outward-in, the right half is its mirror.
  const cols: [number, PlayoffGame[]][] = [...left, [final.round, [final]], ...right.reverse()];
  const column = ([round, games]: [number, PlayoffGame[]], i: number) => (
    <div key={i} className="flex flex-col">
      <h4 className="mb-2 text-center text-xs font-medium text-sp-text-faint">{data.rounds[String(round)] ?? `Round ${round}`}</h4>
      <div className="flex flex-1 flex-col justify-around gap-2">
        {games.map((g) => <BracketGame key={g.id} game={g} data={data} byId={byId} last={g.id === final.id} />)}
      </div>
    </div>
  );
  return (
    <section aria-label="Bracket" className="overflow-x-auto">
      {data.field_set === false && data.modal && (
        <p className="mb-2 text-xs text-sp-text-dim">Most likely bracket: the single likeliest path. Even this exact bracket comes up in only {pct(data.modal.freq)} of simulations, so expect some upsets.</p>
      )}
      <div className="grid min-w-[1040px] gap-2" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
        {cols.map(column)}
      </div>
      <p className="mt-2 text-xs text-sp-text-faint">Known matchups show the model's odds for that game; open slots show each team's chance to win it from today. Faded names haven't got there yet.</p>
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
    <section aria-label="Round by round">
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

function OddsView({ data }: { data: PlayoffOdds }) {
  const [view, setView] = useState<"bracket" | "seeds" | "table">("bracket");
  // NFL until the field is set: seeding is still open, so offer each team's seed odds.
  const seeds = data.field_set === false && data.teams.some((t) => t.seed_odds);
  const views = [["bracket", "Bracket"], ...(seeds ? [["seeds", "Seeds"]] : []), ["table", "Table"]] as const;
  return (
    <div className="rounded-xl border border-sp-border bg-sp-850/40 p-4">
      <div className="mb-3 flex items-center justify-end gap-1" role="group" aria-label="View">
        {views.map(([v, label]) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v as typeof view)}
            className={`rounded px-2 py-0.5 text-xs ${view === v ? "bg-sp-700 text-sp-text" : "text-sp-text-dim"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {view === "seeds" && seeds ? <SeedOdds teams={data.teams} /> : view === "bracket" && data.games.length > 0 ? <Bracket data={data} /> : <RoundTable data={data} />}
    </div>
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
          <OddsView data={data} />
          <p className="text-xs text-sp-text-faint">Playoff samples are small; one season can't show accuracy.</p>
        </>
      )}
    </div>
  );
}
