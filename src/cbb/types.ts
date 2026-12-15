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
  game_id?: string; // the explainer's id for the game; absent on older snapshots
  date: string; // YYYY-MM-DD, the US game date
  tip_off?: string | null; // ISO, from ESPN; absent on older snapshots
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

/** One team on the announced bracket (CBB_Predictor bracket/live.py), results applied as rounds finish. */
export interface CbbBracketTeam {
  team: string;
  region: string;
  seed: number;
  p_r64: number; // < 1 only for opening-round teams until their game is played; 0 = out
  p_r32: number;
  p_s16: number;
  p_e8: number;
  p_f4: number;
  p_final: number;
  p_title: number;
  kalshi_title: number | null;
  kalshi_title_ticker: string | null;
}

export interface CbbPoolPick {
  picks: string[]; // 63 winners: 0-31 round of 64, 32-47 round of 32, 48-55, 56-59, 60-61, 62 the final
  champion: string;
  final_four: string[];
  p_win: number; // P(win the pool) under the model
  chalk_champion: string;
  p_win_chalk: number;
  changes_vs_chalk: number;
}

export type CbbPool =
  | { status: "waiting_for_opening_round"; opening_games_left: number }
  | { status: "no_public_picks"; detail: string }
  | { status: "ok" | "locked"; as_of: string; order: string[]; sizes: Record<string, CbbPoolPick> };

export interface CbbBracket {
  year: number;
  semis: string[][]; // the two region pairs that meet in the national semifinals
  first_tip: string | null;
  teams: CbbBracketTeam[]; // p_title descending
  pool: CbbPool;
}

/** One game of the projected bracket, on the favourite path (CBB_Predictor bracket/projection.py). */
export interface CbbProjectedGame {
  id: string;
  round: number; // 0 opening, 1 round of 64 ... 6 championship
  region: string | null; // null for the national semifinals and final
  a: string;
  b: string;
  a_from: string | null; // the game whose pick fills this side
  b_from: string | null;
  p_a: number; // P(a beats b)
  pick: string;
}

export interface CbbProjectedTeam {
  team: string;
  seed: number;
  region: string;
  conf: string;
  auto: boolean; // conference automatic bid
  p_r32: number;
  p_s16: number;
  p_e8: number;
  p_f4: number;
  p_final: number;
  p_title: number;
}

/** "If the season ended today": seeded by our ratings, replaced by the real bracket on Selection Sunday. */
export interface CbbProjected {
  regions: string[];
  semis: [string, string][];
  games: CbbProjectedGame[];
  teams: CbbProjectedTeam[];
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
  projected?: CbbProjected | null; // absent on older snapshots, null once the real bracket is announced
  bracket?: CbbBracket | null; // from Selection Sunday: the announced bracket, which replaces the outlook
}

/** One graded pick (CBB_Predictor pipeline/ledger.py): the earliest recorded, never replaced. */
export interface CbbPick {
  date: string;
  home: string;
  away: string;
  pick: string; // the team the model favoured
  prob: number; // its win probability
  home_pts: number;
  away_pts: number;
  hit: boolean;
  made_at: string; // ISO time the pick was recorded
  tip_off: string | null;
  pre_tip: boolean; // proven made before tip-off
}

export interface CbbResults {
  counted: { correct: number; n: number }; // every graded pick
  pre_tip: { correct: number; n: number };
  margin_mae: number | null;
  vs_market: { n: number; model_brier: number; market_brier: number } | null;
  picks: CbbPick[]; // newest first, at most 200
}

export interface CbbSnapshot {
  generated_at: string;
  asof: string;
  model: CbbModel;
  games: CbbGame[];
  rankings: CbbRanking[];
  tournament?: CbbTournament | null; // absent or null until the Phase 4 backtest gate passes
  results?: CbbResults | null; // absent on snapshots before the ledger
}
