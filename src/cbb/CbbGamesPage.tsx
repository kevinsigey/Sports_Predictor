import { useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorState, MatchCard, RoundNavigator, Skeleton, kickoff, stat } from "../predictor-ui";
import { kickoffZones } from "../lib/weekCards";
import { loadCbbSnapshot } from "./api";
import { useCbbDetail } from "./CbbDetail";
import { CbbLogo } from "./CbbLogo";
import { dayCards, gameDays, startDay, type SortMode } from "./cards";
import type { CbbSnapshot } from "./types";

const GAME_CAP = 12;

const pillClass = (on: boolean) =>
  `rounded-pr px-3 py-1 text-xs font-semibold transition-colors ${on ? "bg-pr-accent text-pr-accent-ink" : "text-pr-text-dim hover:text-pr-text"}`;

export function CbbGamesPage() {
  const [snapshot, setSnapshot] = useState<CbbSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [day, setDay] = useState<string | undefined>();
  const [sort, setSort] = useState<SortMode>("tip");
  const [onlyMarket, setOnlyMarket] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const { showGame, showResult, panel } = useCbbDetail(snapshot);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    loadCbbSnapshot()
      .then((s) => { if (!cancelled) setSnapshot(s); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); });
    return () => { cancelled = true; };
  }, [attempt]);

  const picks = useMemo(() => snapshot?.results?.picks ?? [], [snapshot]);
  const days = useMemo(() => (snapshot ? gameDays(snapshot.games, picks) : []), [snapshot, picks]);
  const home = useMemo(() => (snapshot ? startDay(days, snapshot.games) : undefined), [snapshot, days]);
  const current = day ?? home;
  useEffect(() => setShowAll(false), [current, onlyMarket]);
  const espnIds = useMemo(() => new Map((snapshot?.rankings ?? []).map((r) => [r.team, r.espn_id])), [snapshot]);

  if (error) return <ErrorState message="Couldn't load games." onRetry={() => setAttempt((n) => n + 1)} />;
  if (!snapshot) return <Skeleton label="Loading games…" />;

  const all = current ? dayCards(current, snapshot.games, picks, Date.now(), undefined, sort) : [];
  const cards = onlyMarket ? all.filter((c) => c.market != null) : all;
  const graded = all.flatMap((c) => (c.graded ? [c.graded] : []));
  const record = {
    hits: graded.filter((p) => p.pre_tip && p.hit).length,
    settled: graded.filter((p) => p.pre_tip).length,
    rebuilt: graded.filter((p) => !p.pre_tip).length,
  };
  const at = current ? days.indexOf(current) : -1;
  const tips = cards.flatMap((c) => (c.game?.tip_off ? [c.game.tip_off] : []));
  const m = snapshot.model;

  return (
    <div>
      <RoundNavigator
        label={current ? kickoff(current) : "No games"}
        unit="day"
        moment="tip-off"
        canPrev={at > 0}
        canNext={at >= 0 && at < days.length - 1}
        onPrev={() => setDay(days[at - 1])}
        onNext={() => setDay(days[at + 1])}
        onJumpToCurrent={current !== home && home ? () => setDay(home) : undefined}
        record={record}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Order games" className="flex gap-1 rounded-pr border border-pr-rule bg-pr-panel p-1">
            <button type="button" aria-pressed={sort === "tip"} onClick={() => setSort("tip")} className={pillClass(sort === "tip")}>Tip-off order</button>
            <button type="button" aria-pressed={sort === "confidence"} onClick={() => setSort("confidence")} className={pillClass(sort === "confidence")}>Most confident first</button>
          </div>
          <label className="flex items-center gap-2 text-sm text-pr-text-dim">
            <input type="checkbox" checked={onlyMarket} onChange={(e) => setOnlyMarket(e.target.checked)}
              className="h-4 w-4 rounded-pr border border-pr-rule bg-pr-panel" />
            Has Kalshi market
          </label>
        </div>
        <p className="text-xs text-pr-text-dim">
          Model {m.name} · margin error <span className="font-mono tabular-nums text-pr-text">{stat(m.margin_mae_2015_2026)}</span>
          {" "}(Torvik <span className="font-mono tabular-nums text-pr-text">{stat(m.torvik_margin_mae)}</span>)
          {" · "}updated <time dateTime={snapshot.generated_at}>{kickoff(snapshot.generated_at)}</time>
        </p>
      </div>

      {tips.length > 0 && <p className="mb-3 text-xs text-pr-text-dim">Tip times in {kickoffZones(tips)}</p>}

      {cards.length === 0 ? (
        <EmptyState message={onlyMarket && all.length > 0 ? "No games with a Kalshi market this day." : "No games in the snapshot yet."} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(showAll ? cards : cards.slice(0, GAME_CAP)).map((c) => (
            <div key={c.key} data-testid="cbb-card">
              <MatchCard
                left={{ ...c.left, badge: <CbbLogo team={c.left.code} espnId={c.game?.away_espn_id ?? espnIds.get(c.left.code)} /> }}
                right={{ ...c.right, badge: <CbbLogo team={c.right.code} espnId={c.game?.home_espn_id ?? espnIds.get(c.right.code)} /> }}
                centre={c.centre}
                when={c.when}
                status={c.status}
                pick={c.pick}
                market={c.market}
                meta={c.meta}
                bar={c.bar}
                moment="tip-off"
                onOpen={() => (c.game ? showGame(c.game) : c.graded && showResult(c.graded))}
              />
            </div>
          ))}
        </div>
      )}
      {!showAll && cards.length > GAME_CAP && (
        <button type="button" onClick={() => setShowAll(true)}
          className="mt-4 rounded-pr border border-pr-rule bg-pr-panel px-3 py-1.5 text-xs font-semibold text-pr-text hover:border-pr-accent">
          Show all {cards.length} games
        </button>
      )}
      {panel}
    </div>
  );
}
