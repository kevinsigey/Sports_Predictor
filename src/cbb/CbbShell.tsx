import { useState, type ReactNode } from "react";
import { AppFrame } from "../predictor-ui";
import { SITES } from "../lib/sites";
import { CbbBracketPage } from "./CbbBracketPage";
import { CbbGamesPage } from "./CbbGamesPage";
import { CbbRankingsPage } from "./CbbRankingsPage";
import { CbbTournamentPage } from "./CbbTournamentPage";
import { CbbTrackRecordPage } from "./CbbTrackRecordPage";

type CbbTab = "games" | "rankings" | "tournament" | "bracket" | "track-record";
const TABS: [CbbTab, string][] = [["games", "Games"], ["rankings", "Rankings"], ["tournament", "Tournament"], ["bracket", "Bracket"], ["track-record", "Track record"]];
const PANEL: Record<CbbTab, () => ReactNode> = {
  games: () => <CbbGamesPage />,
  rankings: () => <CbbRankingsPage />,
  tournament: () => <CbbTournamentPage />,
  bracket: () => <CbbBracketPage />,
  "track-record": () => <CbbTrackRecordPage />,
};

function tabFromSearch(search: string): CbbTab {
  const raw = new URLSearchParams(search).get("tab");
  const tab = raw === "record" ? "track-record" : raw; // links made before the football sites' name
  return TABS.some(([id]) => id === tab) ? (tab as CbbTab) : "games";
}

/** ?sport=cbb: its own tabs, fed by one snapshot (src/cbb/api.ts), not the football API. */
export function CbbShell() {
  const [tab, setTab] = useState<CbbTab>(() => tabFromSearch(window.location.search));
  const showTab = (id: string) => {
    setTab(id as CbbTab);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  };
  return (
    <AppFrame
      sport="cbb"
      sportName="CBB"
      sites={SITES}
      tabs={TABS.map(([id, label]) => ({ id, label }))}
      activeTab={tab}
      paperTradingHref="https://40-160-91-131.sslip.io/paper.html"
      onTab={showTab}
    >
      {PANEL[tab]()}
    </AppFrame>
  );
}
