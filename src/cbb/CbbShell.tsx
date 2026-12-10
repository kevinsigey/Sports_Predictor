import { useState, type ReactNode } from "react";
import { AppFrame } from "../predictor-ui";
import { SITES } from "../lib/sites";
import { CbbGamesPage } from "./CbbGamesPage";
import { CbbRankingsPage } from "./CbbRankingsPage";

type CbbTab = "games" | "rankings";
const TABS: [CbbTab, string][] = [["games", "Games"], ["rankings", "Rankings"]];
const PANEL: Record<CbbTab, () => ReactNode> = { games: () => <CbbGamesPage />, rankings: () => <CbbRankingsPage /> };

function tabFromSearch(search: string): CbbTab {
  return new URLSearchParams(search).get("tab") === "rankings" ? "rankings" : "games";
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
