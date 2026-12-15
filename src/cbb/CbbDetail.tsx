import { useState, type ReactNode } from "react";
import { AI_PROMISE, ExplainerPanel, ProbabilityBar, RankDuel, SummaryButton, kickoff, pct, signed, stat, type Explanation } from "../predictor-ui";
import { cbbExplain } from "../api/client";
import { calibration } from "./cards";
import { CbbLogo } from "./CbbLogo";
import { FullView } from "./FullView";
import type { CbbGame, CbbPick, CbbRanking, CbbSnapshot } from "./types";

const DASH = "—";
const MINUS = "−";

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${s}`;
}

/** National place on one rating; Def is points allowed, so lower ranks higher. */
function place(rankings: CbbRanking[], team: string, key: "net" | "off" | "dfn" | "tempo"): number {
  const sorted = [...rankings].sort((a, b) => (key === "dfn" ? a[key] - b[key] : b[key] - a[key]));
  return sorted.findIndex((r) => r.team === team) + 1;
}

function label(name: string, rank: number | null): string {
  return rank == null ? name : `#${rank} ${name}`;
}

const sectionCls = "rounded-pr border border-pr-rule bg-pr-panel p-3";
const headCls = "mb-2 font-pr-display text-xs font-semibold uppercase tracking-wide text-pr-text-dim";

const RATINGS: [string, "net" | "off" | "dfn" | "tempo"][] = [["Net", "net"], ["Off", "off"], ["Def", "dfn"], ["Tempo", "tempo"]];
const ROUNDS: [string, "p_r32" | "p_s16" | "p_e8" | "p_f4" | "p_final" | "p_title"][] = [
  ["R32", "p_r32"], ["S16", "p_s16"], ["E8", "p_e8"], ["F4", "p_f4"], ["Final", "p_final"], ["Title", "p_title"],
];

export function CbbTeamView({ snapshot, team, onClose, onGame }: {
  snapshot: CbbSnapshot; team: string; onClose: () => void; onGame: (g: CbbGame) => void;
}) {
  const r = snapshot.rankings.find((x) => x.team === team);
  const t = snapshot.tournament?.teams.find((x) => x.team === team);
  const games = snapshot.games.filter((g) => g.home === team || g.away === team);
  const header = [r ? `#${r.rank}` : null, r ? `${r.wins}-${r.losses}` : null, t?.conf ?? null].filter(Boolean).join(" · ");
  return (
    <FullView title={team} onClose={onClose}>
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        <p className="text-sm text-pr-text-dim">{header || DASH}</p>
        {r && (
          <section className={sectionCls}>
            <h3 className={headCls}>Ratings · per 100 possessions</h3>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {RATINGS.map(([name, key]) => (
                <div key={name} data-testid={`rating-${name}`}>
                  <dt className="text-xs text-pr-text-dim">{name}</dt>
                  <dd className="font-mono text-lg tabular-nums text-pr-text">
                    {key === "net" ? signed(r.net) : stat(r[key])}
                    <span className="ml-2 text-xs text-pr-text-dim">{ordinal(place(snapshot.rankings, team, key))}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {snapshot.tournament && (
          <section className={sectionCls}>
            <h3 className={headCls}>Tournament outlook</h3>
            {t ? (
              <>
                <p className="mb-2 text-sm text-pr-text">
                  Makes the field {pct(t.p_make)} · likely seed {t.seed_mode ?? DASH}
                  {t.kalshi_title != null && <span className="text-pr-text-dim"> · Kalshi title {pct(t.kalshi_title)}</span>}
                </p>
                <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {ROUNDS.map(([name, key]) => (
                    <div key={name} data-testid={`round-${name}`}>
                      <dt className="text-xs text-pr-text-dim">{name}</dt>
                      <dd className="font-mono tabular-nums text-pr-text">{pct(t[key])}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <p className="text-sm text-pr-text-dim">Under 1% to make the field.</p>
            )}
          </section>
        )}
        <section className={sectionCls}>
          <h3 className={headCls}>Next games</h3>
          {games.length === 0 ? (
            <p className="text-sm text-pr-text-dim">No games in the next two days.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {games.map((g) => {
                const home = g.home === team;
                const opp = home ? label(g.away, g.away_rank) : label(g.home, g.home_rank);
                const where = g.neutral ? "vs" : home ? "vs" : "at";
                return (
                  <li key={`${g.date}-${g.home}-${g.away}`}>
                    <button type="button" onClick={() => onGame(g)}
                      className="flex w-full flex-wrap items-baseline gap-x-3 rounded-pr border border-pr-rule bg-pr-panel-2 px-3 py-2 text-left text-sm text-pr-text hover:border-pr-accent">
                      <span className="font-mono text-lg tabular-nums">{pct(home ? g.home_win_prob : 1 - g.home_win_prob)}</span>
                      <span>{where} {opp}</span>
                      <span className="text-pr-text-dim">{kickoff(g.date)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </FullView>
  );
}

/** The AI summary, behind a button: nothing is fetched until a reader asks. */
function CbbSummary({ id, game: g, explain }: { id: string; game: CbbGame; explain: (id: string) => Promise<unknown> }) {
  const [summary, setSummary] = useState<Explanation | null>(null);
  const [failed, setFailed] = useState(false);
  const segments = [{ label: g.away, prob: 1 - g.home_win_prob }, { label: g.home, prob: g.home_win_prob }];
  return (
    <section className={sectionCls}>
      {/* The panel draws its own "In plain English" heading once the summary is in. */}
      {!summary && <h3 className={headCls}>In plain English</h3>}
      {summary ? (
        <ExplainerPanel data={summary} loading={false} error={false} onRetry={() => {}} segments={segments} moment="tip-off" />
      ) : (
        <div className="flex flex-col gap-1">
          <SummaryButton
            request={() => explain(id)}
            onSummary={(s) => { setFailed(false); setSummary(s); }}
            onUnavailable={() => setFailed(true)}
            label={failed ? "Try again" : "Get the AI summary"}
          />
          <p className="max-w-[70ch] text-sm text-pr-text-faint">{AI_PROMISE}</p>
        </div>
      )}
    </section>
  );
}

export function CbbGameView({ snapshot, game: g, onClose, onTeam, explain = cbbExplain }: {
  snapshot: CbbSnapshot; game: CbbGame; onClose: () => void; onTeam: (team: string) => void;
  explain?: (id: string) => Promise<unknown>;
}) {
  const home = snapshot.rankings.find((x) => x.team === g.home);
  const away = snapshot.rankings.find((x) => x.team === g.away);
  const fav = g.pred_margin >= 0 ? g.home : g.away;
  const line = Math.abs(g.pred_margin) < 0.5 ? "Pick" : `${fav} ${MINUS}${Math.abs(g.pred_margin).toFixed(1)}`;
  const homePts = Math.round((g.pred_total + g.pred_margin) / 2);
  const awayPts = Math.round((g.pred_total - g.pred_margin) / 2);
  const score = homePts >= awayPts ? `${g.home} ${homePts} · ${g.away} ${awayPts}` : `${g.away} ${awayPts} · ${g.home} ${homePts}`;
  const market = g.edge == null || g.kalshi_home_prob == null
    ? `Kalshi ${DASH} · edge ${DASH}`
    : `Kalshi ${pct(g.kalshi_home_prob)} · edge +${(Math.abs(g.edge) * 100).toFixed(1)} pts on ${g.edge >= 0 ? g.home : g.away}`;
  const rows: [string, (r: CbbRanking) => ReactNode][] = [
    ["Rank", (r) => r.rank],
    ["Record", (r) => `${r.wins}-${r.losses}`],
    ["Net", (r) => signed(r.net)],
    ["Off", (r) => stat(r.off)],
    ["Def", (r) => stat(r.dfn)],
    ["Tempo", (r) => stat(r.tempo)],
  ];
  const teamBtn = (name: string) => (
    <button type="button" onClick={() => onTeam(name)} className="font-semibold text-pr-text underline-offset-2 hover:underline">{name}</button>
  );
  const pickProb = Math.max(g.home_win_prob, 1 - g.home_win_prob);
  const calib = calibration(snapshot.results?.picks ?? [], pickProb);
  const n = snapshot.rankings.length;
  const offRank = (t: string) => place(snapshot.rankings, t, "off");
  const defRank = (t: string) => place(snapshot.rankings, t, "dfn");
  const duel = (att: string, def: string) => offRank(att) > 0 && defRank(def) > 0 && n >= 2
    ? <RankDuel attacker={att} attackerStat="Offence" attackerRank={offRank(att)} defender={def} defenderStat="Defence" defenderRank={defRank(def)} nTeams={n} />
    : null;
  return (
    <FullView title={`${g.away} ${g.neutral ? "vs" : "at"} ${g.home}`} onClose={onClose}>
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        <div className="flex items-center justify-center gap-6 py-2">
          <span className="flex flex-col items-center gap-1 text-sm font-semibold text-pr-text"><CbbLogo team={g.away} espnId={g.away_espn_id} size="lg" />{g.away}</span>
          <span className="font-pr-display text-lg text-pr-text-dim">{g.neutral ? "vs" : "at"}</span>
          <span className="flex flex-col items-center gap-1 text-sm font-semibold text-pr-text"><CbbLogo team={g.home} espnId={g.home_espn_id} size="lg" />{g.home}</span>
        </div>
        <p className="text-sm text-pr-text-dim">{kickoff(g.tip_off ?? g.date)} · {g.neutral ? "Neutral site" : `Home court: ${g.home}`}</p>
        {calib && (
          <p className="text-sm text-pr-text-dim">
            When the model says about {pct(pickProb)}, its picks landed {pct(calib.rate)} of the time ({calib.n} picks)
          </p>
        )}
        <section className={sectionCls}>
          <h3 className={headCls}>Model pick</h3>
          <p className="font-pr-display text-xl font-semibold text-pr-text">
            {g.away} {pct(1 - g.home_win_prob)} · {g.home} {pct(g.home_win_prob)}
          </p>
          <p data-testid="proj-score" className="text-sm text-pr-text">Projected {score}</p>
          <p className="text-sm text-pr-text-dim">{line} · total {stat(g.pred_total)}</p>
          <p className="text-sm text-pr-text-dim">{market}</p>
          <div className="mt-3">
            <ProbabilityBar segments={[{ label: g.away, prob: 1 - g.home_win_prob }, { label: g.home, prob: g.home_win_prob }]} />
          </div>
        </section>
        {(duel(g.away, g.home) || duel(g.home, g.away)) && (
          <section className={sectionCls}>
            <h3 className={headCls}>Matchup · offence against defence</h3>
            <div className="flex flex-col gap-3">
              {duel(g.away, g.home)}
              {duel(g.home, g.away)}
            </div>
          </section>
        )}
        {g.game_id && <CbbSummary id={g.game_id} game={g} explain={explain} />}
        <section className={sectionCls}>
          <h3 className={headCls}>Why · ratings per 100 possessions</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-pr-text-dim">
                <th className="pb-1 font-medium"><span className="sr-only">Rating</span></th>
                <th className="pb-1 text-right font-medium">{teamBtn(g.away)}</th>
                <th className="pb-1 text-right font-medium">{teamBtn(g.home)}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, fmt]) => (
                <tr key={name} aria-label={name} className="border-t border-pr-rule/40">
                  <th scope="row" className="py-1 text-left text-xs font-medium text-pr-text-dim">{name}</th>
                  <td className="py-1 text-right font-mono tabular-nums text-pr-text">{away ? fmt(away) : DASH}</td>
                  <td className="py-1 text-right font-mono tabular-nums text-pr-text">{home ? fmt(home) : DASH}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </FullView>
  );
}

/** A played game: the pick the ledger recorded before it, and how it went. */
export function CbbResultView({ pick: p, onClose, onTeam }: { pick: CbbPick; onClose: () => void; onTeam: (team: string) => void }) {
  const winner = p.home_pts > p.away_pts ? p.home : p.away;
  const verdict = !p.pre_tip ? "Made after tip-off: shown, not counted as a call" : p.hit ? "Called it" : "Missed";
  const made = p.made_at ? kickoff(p.made_at) : DASH;
  return (
    <FullView title={`${p.away} at ${p.home}`} onClose={onClose}>
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        <p className="text-sm text-pr-text-dim">{kickoff(p.date)} · Final</p>
        <section className={sectionCls}>
          <h3 className={headCls}>Result</h3>
          <p data-testid="final-score" className="font-pr-display text-xl font-semibold text-pr-text">
            {p.away} {p.away_pts} · {p.home} {p.home_pts}
          </p>
          <p className="text-sm text-pr-text-dim">{winner} won by {Math.abs(p.home_pts - p.away_pts)}</p>
        </section>
        <section className={sectionCls}>
          <h3 className={headCls}>Model pick</h3>
          <p className="text-sm text-pr-text">{p.pick} {pct(p.prob)} · <span className="font-semibold">{verdict}</span></p>
          <p className="text-sm text-pr-text-dim">Recorded {made}</p>
        </section>
        <p className="flex gap-3 text-sm">
          <TeamLink name={p.away} onOpen={onTeam} />
          <TeamLink name={p.home} onOpen={onTeam} />
        </p>
      </div>
    </FullView>
  );
}

type Detail = { kind: "team"; team: string } | { kind: "game"; game: CbbGame } | { kind: "result"; pick: CbbPick } | null;

/** One detail panel per page: a team or a game, each linking to the other. */
export function useCbbDetail(snapshot: CbbSnapshot | null) {
  const [detail, setDetail] = useState<Detail>(null);
  const close = () => setDetail(null);
  const showTeam = (team: string) => setDetail({ kind: "team", team });
  const showGame = (game: CbbGame) => setDetail({ kind: "game", game });
  const showResult = (pick: CbbPick) => setDetail({ kind: "result", pick });
  const panel = !snapshot || !detail ? null
    : detail.kind === "team"
      ? <CbbTeamView snapshot={snapshot} team={detail.team} onClose={close} onGame={showGame} />
      : detail.kind === "result"
        ? <CbbResultView pick={detail.pick} onClose={close} onTeam={showTeam} />
        : <CbbGameView snapshot={snapshot} game={detail.game} onClose={close} onTeam={showTeam} />;
  return { showTeam, showGame, showResult, panel };
}

/** A team name that opens its team page. */
export function TeamLink({ name, onOpen, espnId }: { name: string; onOpen: (team: string) => void; espnId?: string | null }) {
  return (
    <button type="button" onClick={() => onOpen(name)}
      className="inline-flex items-center gap-2 text-left font-medium text-pr-text underline-offset-2 hover:text-pr-accent hover:underline">
      {espnId && <span aria-hidden="true"><CbbLogo team={name} espnId={espnId} size="xs" /></span>}
      {name}
    </button>
  );
}
