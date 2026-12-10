// The CBB snapshot contract: CBB_Predictor docs/phase3-design.md. One file,
// data/site/cbb.json, served at /api/cbb/cbb.json. Fields that can be absent
// are `| null` on the wire; the page shows "—" for them.
export interface CbbModel {
  name: string;
  sigma: number;
  margin_mae_2015_2026: number;
  top100_margin_mae: number;
  torvik_margin_mae: number;
}

export interface CbbGame {
  date: string; // YYYY-MM-DD, the US game date
  home: string;
  away: string;
  home_espn_id: string | null;
  away_espn_id: string | null;
  neutral: boolean;
  home_rank: number | null;
  away_rank: number | null;
  pred_margin: number; // home minus away, raw model output
  pred_total: number;
  home_win_prob: number;
  kalshi_home_prob: number | null; // mid of the home team's moneyline market
  kalshi_ticker: string | null;
  edge: number | null; // home_win_prob - kalshi_home_prob
}

export interface CbbRanking {
  rank: number;
  team: string;
  espn_id: string | null;
  net: number;
  off: number;
  dfn: number; // points allowed per 100 relative to league: lower is better
  tempo: number;
  wins: number;
  losses: number;
}

export interface CbbSnapshot {
  generated_at: string;
  asof: string;
  model: CbbModel;
  games: CbbGame[];
  rankings: CbbRanking[];
}
