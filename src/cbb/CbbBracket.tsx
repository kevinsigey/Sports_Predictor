import { useState } from "react";
import { kickoff, pct, pctFine } from "../predictor-ui/fmt";
import { FullView } from "./FullView";
import { TeamLink } from "./CbbDetail";
import type { CbbBracket, CbbBracketTeam, CbbPool, CbbPoolPick } from "./types";

const DASH = "—";
const PEEK = 5;
const REGION_ORDER = [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15]; // first-round pairs, top to bottom
const ROUNDS: [string, number, number][] = [
  ["Round of 64", 0, 32], ["Round of 32", 32, 48], ["Sweet 16", 48, 56], ["Elite 8", 56, 60], ["Final Four", 60, 62], ["Final", 62, 63],
];
const num = "py-1.5 pr-2 text-right font-mono tabular-nums";
const button = "rounded-pr border border-pr-rule bg-pr-panel-2 px-3 py-1.5 text-xs font-semibold text-pr-text transition-colors hover:border-pr-accent";

/** A team that can no longer reach a round shows "Out", never "<1%". */
const chance = (p: number) => (p === 0 ? "Out" : pct(p));

function RegionTable({ region, teams, onTeam, espnIds }: { region: string; teams: CbbBracketTeam[]; onTeam: (t: string) => void; espnIds?: Map<string, string | null> }) {
  const rows = teams.filter((t) => t.region === region)
    .sort((a, b) => REGION_ORDER.indexOf(a.seed) - REGION_ORDER.indexOf(b.seed) || a.team.localeCompare(b.team));
  return (
    <section className="rounded-pr border border-pr-rule bg-pr-panel p-3">
      <h3 className="mb-1 font-pr-display text-sm font-semibold uppercase tracking-wide text-pr-text">{region}</h3>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-pr-text-dim">
            <th className="pb-1 pr-2 font-medium">Seed</th>
            <th className="pb-1 pr-2 font-medium">Team</th>
            <th className="pb-1 pr-2 text-right font-medium">R32</th>
            <th className="pb-1 pr-2 text-right font-medium">S16</th>
            <th className="pb-1 pr-2 text-right font-medium">F4</th>
            <th className="pb-1 text-right font-medium">Title</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.team} className="border-t border-pr-rule/40">
              <td className="py-1.5 pr-2 font-mono tabular-nums text-pr-text-dim">{t.seed}</td>
              <td className="py-1.5 pr-2"><TeamLink name={t.team} onOpen={onTeam} espnId={espnIds?.get(t.team)} /></td>
              <td className={`${num} text-pr-text-dim`}>{chance(t.p_r32)}</td>
              <td className={`${num} text-pr-text-dim`}>{chance(t.p_s16)}</td>
              <td className={`${num} text-pr-text-dim`}>{chance(t.p_f4)}</td>
              <td className="py-1.5 text-right font-mono tabular-nums text-pr-text">{t.p_title === 0 ? "Out" : pctFine(t.p_title)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function PoolCard({ pool }: { pool: CbbPool }) {
  const sizes = pool.status === "ok" || pool.status === "locked" ? Object.keys(pool.sizes) : [];
  const [size, setSize] = useState(sizes[0]);
  const [open, setOpen] = useState(false);
  let body;
  if (pool.status === "waiting_for_opening_round") {
    body = <p className="text-xs text-pr-text-dim">Picks come once the opening round is played ({pool.opening_games_left} games left).</p>;
  } else if (pool.status === "no_public_picks") {
    body = <p className="text-xs text-pr-text-dim">Waiting for ESPN's public picks.</p>;
  } else {
    const pick: CbbPoolPick = pool.sizes[size];
    const gain = (pick.p_win - pick.p_win_chalk) * 100;
    body = (
      <>
        <div className="mb-3 flex items-center gap-2 text-xs text-pr-text-dim">
          Pool of
          {sizes.map((k) => (
            <button key={k} type="button" aria-pressed={k === size} onClick={() => setSize(k)}
              className={`rounded-pr border px-2 py-1 font-mono ${k === size ? "border-pr-accent text-pr-text" : "border-pr-rule"}`}>{k}</button>
          ))}
          {pool.status === "locked" && <span className="ml-auto rounded-pr border border-pr-rule px-2 py-0.5 text-pr-text">Locked</span>}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
          <dt className="text-pr-text-dim">Champion</dt><dd className="font-semibold text-pr-text">{pick.champion}</dd>
          <dt className="text-pr-text-dim">Final Four</dt><dd className="text-pr-text">{pick.final_four.join(", ")}</dd>
          <dt className="text-pr-text-dim">P(win pool)</dt>
          <dd className="font-mono tabular-nums text-pr-text">
            {pctFine(pick.p_win)} <span className="text-pr-text-dim">vs {pctFine(pick.p_win_chalk)} picking favourites ({gain >= 0 ? "+" : ""}{gain.toFixed(1)} pts, {pick.changes_vs_chalk} picks changed)</span>
          </dd>
        </dl>
        <button type="button" className={`mt-3 ${button}`} onClick={() => setOpen(true)}>See all 63 picks</button>
        {open && (
          <FullView title={`Pool picks: pool of ${size}`} onClose={() => setOpen(false)}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ROUNDS.map(([name, from, to]) => (
                <section key={name}>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-pr-text">{name}</h3>
                  <ol className="text-xs text-pr-text-dim">{pick.picks.slice(from, to).map((t, i) => <li key={`${from + i}`}>{t}</li>)}</ol>
                </section>
              ))}
            </div>
          </FullView>
        )}
      </>
    );
  }
  return (
    <section className="rounded-pr border border-pr-rule bg-pr-panel p-4">
      <h2 className="mb-2 font-pr-display text-lg font-semibold uppercase tracking-wide text-pr-text">Pool picks</h2>
      {body}
    </section>
  );
}

/** From Selection Sunday the Tournament tab shows the announced bracket (CBB_Predictor tournament.bracket). */
export function BracketView({ bracket, onTeam, espnIds }: { bracket: CbbBracket; onTeam: (t: string) => void; espnIds?: Map<string, string | null> }) {
  const [open, setOpen] = useState(false);
  const top = [...bracket.teams].sort((a, b) => b.p_title - a.p_title).slice(0, PEEK);
  const regions = bracket.semis.flat();
  return (
    <>
      <section className="rounded-pr border border-pr-rule bg-pr-panel p-4">
        <h2 className="font-pr-display text-lg font-semibold uppercase tracking-wide text-pr-text">Bracket</h2>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-pr-text-dim">
              <th className="pb-2 pr-2 font-medium">Team</th>
              <th className="pb-2 pr-2 font-medium">Seed</th>
              <th className="hidden pb-2 pr-2 text-right font-medium sm:table-cell">F4</th>
              <th className="pb-2 pr-2 text-right font-medium">Final</th>
              <th className="pb-2 pr-2 text-right font-medium">Title</th>
              <th className="pb-2 text-right font-medium">Kalshi</th>
            </tr>
          </thead>
          <tbody>
            {top.map((t) => (
              <tr key={t.team} className="border-t border-pr-rule/40">
                <td className="py-1.5 pr-2"><TeamLink name={t.team} onOpen={onTeam} espnId={espnIds?.get(t.team)} /></td>
                <td className="py-1.5 pr-2 text-pr-text-dim">{`${t.region} ${t.seed}`}</td>
                <td className={`${num} hidden text-pr-text-dim sm:table-cell`}>{chance(t.p_f4)}</td>
                <td className={`${num} text-pr-text-dim`}>{chance(t.p_final)}</td>
                <td className={`${num} text-pr-text`}>{pctFine(t.p_title)}</td>
                <td className="py-1.5 text-right font-mono tabular-nums text-pr-text-dim">{t.kalshi_title == null ? DASH : pctFine(t.kalshi_title)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className={`mt-3 ${button}`} onClick={() => setOpen(true)}>Open bracket</button>
      </section>
      <PoolCard pool={bracket.pool} />
      <p className="text-xs text-pr-text-dim">
        The announced field, results applied as games finish. Pool picks: ESPN scoring, against ESPN's public picks.
        {bracket.first_tip && <> First tip {kickoff(bracket.first_tip)}.</>}
      </p>
      {open && (
        <FullView title="Bracket" onClose={() => setOpen(false)}>
          <div className="grid gap-3 lg:grid-cols-2">
            {regions.map((r) => <RegionTable key={r} region={r} teams={bracket.teams} onTeam={onTeam} espnIds={espnIds} />)}
          </div>
        </FullView>
      )}
    </>
  );
}
