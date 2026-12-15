import { useEffect, useId, useState } from "react";
import { CalibrationBlock, ErrorState, RecordBlock, RecordHeadline, Skeleton, WeekStrip, kickoff, pct } from "../predictor-ui";
import { calibrationBuckets, dayPoints } from "./cards";
import { loadCbbSnapshot } from "./api";
import { FullView } from "./FullView";
import type { CbbPick, CbbSnapshot } from "./types";

const PEEK = 5;

/** When the pick was made, only where it is not proven pre-tip: an unknown tip time is never called "after". */
function madeNote(p: CbbPick): string | null {
  if (p.pre_tip) return null;
  return p.tip_off ? "made after tip-off" : "made on game day, tip time unknown";
}

function Picks({ picks, labelledBy }: { picks: CbbPick[]; labelledBy: string }) {
  return (
    <ul aria-labelledby={labelledBy} className="divide-y divide-pr-rule rounded-pr border border-pr-rule bg-pr-panel text-sm">
      {picks.map((p) => {
        const note = madeNote(p);
        return (
          <li key={`${p.date}-${p.home}-${p.away}`} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 px-4 py-2">
            <span className="tabular-nums text-pr-text-faint">{kickoff(p.date)}</span>
            <span className="min-w-0">
              <span className="font-semibold text-pr-text">{p.pick} {pct(p.prob)}</span>
              <span className="text-pr-text-dim"> · {p.away} {p.away_pts}–{p.home_pts} {p.home}</span>
              {note && <span className="text-pr-text-faint"> · {note}</span>}
            </span>
            <span className={p.hit ? "font-semibold text-pr-accent" : "font-semibold text-pr-text-dim"}>{p.hit ? "Right" : "Wrong"}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function CbbTrackRecordPage() {
  const [snapshot, setSnapshot] = useState<CbbSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  const allId = useId();

  useEffect(() => {
    let cancelled = false;
    setError(null);
    loadCbbSnapshot()
      .then((s) => { if (!cancelled) setSnapshot(s); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : String(err)); });
    return () => { cancelled = true; };
  }, [attempt]);

  if (error) return <ErrorState message={`Couldn't load the track record: ${error}`} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!snapshot) return <Skeleton label="Loading track record…" />;

  const r = snapshot.results;
  if (!r || r.counted.n === 0) {
    return <p className="p-4 text-sm text-pr-text-dim">No graded picks yet: picks are graded once their games are final.</p>;
  }
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-4">
      <RecordBlock id="cbb-record" title="Record" caption="Every pick on the Games tab, graded once the game is final.">
        <RecordHeadline moment="tip-off" lead="winner"
          markets={[{ key: "winner", label: "Winner", counted: r.counted, preKickoff: r.pre_tip }]} />
        <p className="text-sm text-pr-text-dim">
          {r.margin_mae != null && <>Margin error {r.margin_mae.toFixed(1)} points a game. </>}
          {r.vs_market && (
            <>{r.vs_market.n} games with a Kalshi price: model Brier {r.vs_market.model_brier.toFixed(3)}, Kalshi {r.vs_market.market_brier.toFixed(3)} (lower is better).</>
          )}
        </p>
      </RecordBlock>
      <RecordBlock id="cbb-days" title="By day">
        <WeekStrip weeks={dayPoints(r.picks)} />
      </RecordBlock>
      <CalibrationBlock series={[{ key: "winner", label: "Winner", buckets: calibrationBuckets(r.picks) }]} />
      <section className="flex flex-col gap-2">
        <h3 id={listId} className="font-pr-display text-base font-semibold text-pr-text">Latest picks</h3>
        <Picks picks={r.picks.slice(0, PEEK)} labelledBy={listId} />
        {r.picks.length > PEEK && (
          <button type="button" onClick={() => setShowAll(true)}
            className="w-fit rounded-pr border border-pr-rule bg-pr-panel-2 px-3 py-1.5 text-xs font-semibold text-pr-text hover:border-pr-accent">
            Show all {r.picks.length} picks
          </button>
        )}
      </section>
      {showAll && (
        <FullView title="All graded picks" onClose={() => setShowAll(false)}>
          <span id={allId} className="sr-only">All graded picks</span>
          <Picks picks={r.picks} labelledBy={allId} />
        </FullView>
      )}
    </div>
  );
}
