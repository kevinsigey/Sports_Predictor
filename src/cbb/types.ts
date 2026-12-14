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
  dfn: number; // points allowed per 100 possessions: lower is better
  tempo: number;
  wins: number;
  losses: number;
}

/** One team's projected tournament path (CBB_Predictor docs/preregistration-phase4.md). */
export interface CbbTournamentTeam {
  team: string;
  espn_id: string | null;
  conf: string;
  p_make: number; // P(in the 76-team field)
  seed_mode: number | null; // most likely seed when in the field
  p_r32: number; // P(reach the round of 32); opening-round teams must win that game first
  p_s16: number;
  p_e8: number;
  p_f4: number;
  p_final: number;
  p_title: number;
  kalshi_title: number | null; // KXMARMAD mid, a comparison only
}

export interface CbbTournament {
  as_of: string; // ISO time the projection ran
  selection_sunday: string; // YYYY-MM-DD
  days_to_selection: number;
  scenarios: number;
  sims_per_scenario: number;
  drift_sd: number; // SD of net-rating drift to Selection Sunday, points per 100
  backtest: { years: number; model_logloss: number; seed_logloss: number };
  teams: CbbTournamentTeam[]; // p_title descending; only teams with p_make >= 0.005
}

export interface CbbSnapshot {
  generated_at: string;
  asof: string;
  model: CbbModel;
  games: CbbGame[];
  rankings: CbbRanking[];
  tournament?: CbbTournament | null; // absent or null until the Phase 4 backtest gate passes
}
