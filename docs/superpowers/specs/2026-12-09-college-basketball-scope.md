# College basketball (men's D-I): scope

**Date:** 2026-12-09 · **Status:** Kevin answered the decisions (below). The Kalshi collector is built; the rest waits for the implementation plan.
**Request:** "can we scope how adding college basketball could work?" (Kevin, 2026-12-09)

## Kevin's decisions (2026-12-09)

Kevin's words: "start the Kalshi CBB collector now and also i want the bracket to be the goal by march madness, use all free data sources, and it should be its own tab like college football is and build the bracket pool optimiser so we can prioritize predicting good teams throughout a season and should improve over time".

These override the original recommendation where they differ:

1. **Go. The bracket is the goal.** Selection Sunday (14 March 2027) is the hard deadline. Every phase is ordered to land the bracket and the pool optimiser first. The game-level site and paper trading follow from the same model.
2. **All free data sources:** ESPN, Barttorvik CSVs, hoopR, CollegeBasketballData (free key, 1,000 calls/month), cbbdata (if it is still up), Kalshi, and The Odds API on the existing key (current odds only). No KenPom, no paid historical odds.
3. **Its own tab in Sports_Predictor, like CFB:** NFL | CFB | CBB through `SportContext` and `?sport=cbb`. This reverses my "NBA site" pick. The football box score needs a basketball variant, and CBB gets a Bracket view.
4. **Build the bracket pool optimiser** (see §4a).
5. **"Prioritise predicting good teams, and improve over time"**, read as two concrete rules. Kevin, correct this if it's wrong:
   - Every eval and scoreboard reports a **tournament-team subset**: games where both teams are in the rating's top 100, which roughly covers every at-large and bubble team. That subset is a gated metric, not just a footnote.
   - The model **refits daily** on all games to date, and a **monthly candidate race** runs through the ship gate. It improves only when the evidence says so, never by drifting.
6. **Collector:** built 2026-12-09 in `CBB_Predictor` (see §7, phase 0).
7. **Unchanged defaults:** player props stay out of v1, and the bracket simulator is shared with the playoffs session.

**Superseded:** the original recommendation and decision list below are kept for the record.

## Recommendation (one paragraph)

Build a `CBB_Predictor` repo by copying NBA_Predictor's basketball code (possessions, four factors, ESPN client, Kalshi collector, candidate race, paired bootstrap, ship rule) and taking two things from CFB_Predictor: preseason priors and the 300+-team handling. Use **free data only**: ESPN for live slates and box scores, and Barttorvik's per-season schedule CSV for history back to 2008. That CSV also carries Torvik's own pregame line for every game, which gives us a free benchmark. The baseline model is an **opponent-adjusted, tempo-free efficiency rating** (a ridge fit of points per 100 possessions with home court). It races against rating + gradient boosting. Margin is Normal(mu, sigma); totals come from tempo × efficiency. Ship order:

1. data + ratings, before Christmas;
2. preregistered walk-forward eval, by early January;
3. a CBB tab on the **basketball site** (NBA's frontend, not Sports_Predictor), mid-January;
4. paper trading on the predictor-hub ledger from conference play.

The bracket simulator needs to be ready by **Selection Sunday, 14 March 2027**. Expect edge to be rare. Liquid games price at the sportsbook close, and thin games carry 4c+ spreads and adverse selection. Paper only until a segment proves an edge.

## Decisions Kevin needs to make

1. **Go / no-go**, and whether March Madness is the goal (a hard 14 March deadline) or nice-to-have.
2. **Where the tab lives:** the NBA site gets an NBA | CBB switch (my pick, because the pages are basketball-shaped), or Sports_Predictor (built for NFL | CFB, with football box scores).
3. **Paid data:** none (my pick), KenPom (~$25/yr, as a benchmark only), or Odds API historical odds (paid plan, for a pre-2026 closing-line benchmark).
4. **Player props:** out of v1 (my pick). Kalshi lists few CBB player markets. v1 is game, spread and total only.
5. **Pools vs markets:** market comparison only (my pick), or also a bracket-pool optimiser, which needs public pick rates.
6. **Shared bracket code** with the playoffs-predictor session: share one simulator (my pick), or keep separate copies.

## 1. Data

| Source | What | Cost / limits | History | Live reliability |
|---|---|---|---|---|
| ESPN site API (`.../mens-college-basketball/scoreboard?groups=50`) | Slate, scores, `neutralSite`, `conferenceCompetition`, box scores, injuries | Free, keyless, undocumented. NBA_Predictor already throttles and caches it (`data/espn.py`) | Box scores ~2003+ via hoopR mirrors | Good. NBA runs on it. Returned 121 D-I games for 2026-12-05 (checked today). No odds in that payload |
| Barttorvik `/{year}_super_sked.csv` | Every game: result, tempo, adjusted efficiencies, **Torvik pregame line and win %** | Free; one file per season | 2008-2026 all return HTTP 200 (checked today) | Updates daily. A scrape, not an API, so cache it and fail closed |
| hoopR / sportsdataverse | ESPN schedule, team and player box, PBP as parquet | Free | Schedule 2002+, box 2003+, PBP 2006+ ([hoopR docs](https://search.r-project.org/CRAN/refmans/hoopR/html/load_mbb_team_box.html), [pbp](https://rdrr.io/cran/hoopR/man/load_mbb_pbp.html)) | Backfill only (nightly releases) |
| CollegeBasketballData.com (CFBD's sibling) | Games, stats, lines, roster/portal | Free key, **1,000 calls/month** ([cbbd-r](https://github.com/CFBD/cbbd-r), [tiers](https://collegefootballdata.com/api-tiers)) | Multi-season | Same budget pattern as CFB. Reserve for transfers/rosters |
| cbbdata (Torvik wrapper) | Torvik ratings archive, factors | Free account ([repo](https://github.com/andreweatherman/cbbdata/)) | Multi-season | A hoopR note says the service may be defunct. **Unverified**, so don't depend on it |
| sports-reference | Results, rosters | Free site, strict scraping limits | 1950s+ | Not needed. Skip |
| KenPom | Gold-standard ratings | ~$25/yr, no API | 2002+ | Benchmark only, if Kevin pays |
| The Odds API `basketball_ncaab` | Moneyline/spread/total from books | Current: existing key. Historical: paid, from ~late 2020 ([page](https://the-odds-api.com/sports-odds-data/ncaa-basketball-odds.html)) | 2020+ (paid) | Good |
| Kalshi public markets | Game/spread/total prices with ask sizes | Free, keyless (`kalshi_lines.py` pattern) | Public endpoint returns settled `KXNCAAMBGAME` only back to **2026-11-01** (3,454 markets, checked today) | Good. Collector must start now to build a record |

**Injuries** are the weak spot. ESPN's injury feed covers major-conference teams poorly, and there is no free mid-major source. v1 goes without availability features, as CFB did.

**Team identity** is the long pole: ~365 D-I teams, plus non-D-I opponents, named differently by ESPN, Torvik and Kalshi (e.g. `SHSU`/"Sam Houston"). One alias table (`aliases/cbb.json`, as the hub already has for CFB) is reviewed by hand once, with a test that fails on any unmapped Kalshi ticker.

## 2. Scale: what carries over

- **From CFB** (`CFB_Predictor`): `features/priors.py` (last season's final rating regressed 40% to the mean), conference flags, excluding non-D-I games from the training target while keeping them for rest/form, the cache-first rule for keyed APIs, and the hub's alias-map + mapping tests. Also its lesson: the league-residual correction was a **no-ship** on CFB (`docs/cfb_league_residual_correction.md`). Don't port it blindly.
- **From NBA** (`NBA_Predictor`): `features/ratings.py` (possessions, ORtg, pace), `four_factors.py`, `rest_travel.py`, `early_season.py` shrinkage, `models/candidate_race.py`, `models/evaluate/{walk_forward_eval,paired_bootstrap,ship_rule}.py`, `data/{espn,kalshi_lines}.py`, and the frontend pages (Games, ModelSummary, Calibration, DataHub).
- **New for CBB:** few common opponents means a game-by-game Elo is too slow to connect conferences. A **simultaneous opponent-adjusted fit** (all games in one ridge) solves this, because non-conference November games tie the graph together. ~5,500 D-I games a season × 18 seasons ≈ 100k rows, which is trivial to fit.

## 3. Model

**Baseline (candidate A): adjusted efficiency, Torvik/KenPom style**
- Per game and team: points per 100 possessions ~ `off[team] − def[opp] + hca·home + league_mean`. Fit by ridge with exponential recency weights. Neutral-site games get hca = 0 (ESPN gives `neutralSite`).
- Prediction: tempo = f(adjT_a, adjT_b); expected points per side = tempo × adjusted efficiency; **mu = margin**, **total = sum**.
- Win/cover/over probabilities from Normal(mu, sigma), with sigma fitted on walk-forward residuals. Expect ~11 points for margin; measure it, don't assume it. `margin_to_probabilities` already exists in both repos.
- **Home court:** fit it, don't fix it. College HCA is larger than the NBA's; the commonly cited figure is ~3 points. Test a per-conference HCA as a candidate, not the default.
- **Early season:** a prior from last season's rating, regressed, adjusted by **returning-minutes share** (from last season's player box scores), shrunk out as games accumulate (NBA `early_season.py` pattern). Transfers are phase 2, because they need a portal source (CBBD rosters).
- **Conference play:** a `conference_game` flag. Conference tournaments are neutral or semi-home. The rating itself handles cross-conference strength.

**Candidates in the race:** (A) ratings only; (B) A + gradient-boosted residual on rest, travel, four-factor matchups, tempo mismatch and conference; (C) Elo, as the floor. NFL's and NBA's precedent is that linear beats boosting at small n. That is a hypothesis to test here, not a given. **External benchmarks, scored and never shipped:** the Torvik pregame line (free, every game since 2008) and the Kalshi/Odds API price where it exists. If A can't get near Torvik, the build is wrong.

## 4. March Madness

- **The 2027 field is 76 teams** (up from 68): Selection Sunday is **14 March 2027**, opening round 16-17 March, Final Four in Detroit 3 and 5 April ([NCAA](https://ncaa.com/news/basketball-men/article/2026-08-12/2027-selection-sunday-date-schedule-tv-times-march-madness)). The bracket format must be read from the announced bracket, not hard-coded from the 68-team layout.
- **Simulator:** a pairwise win matrix from the game model (neutral site, sigma as fitted) feeds a Monte Carlo over the bracket (~100k runs), giving P(reach round r) per team. This is the same object the playoffs-predictor session needs. Proposal: one shared `bracket_sim(p_matrix, bracket)`, where the bracket is a tree. I did not find the playoffs spec on disk, so this needs coordinating with that session.
- **Markets:** compare against `KXMARMADROUND` (reach round; 815 open markets, median spread 6c), `KXMARMAD` (champion; 76 markets, liquid) and `KXMARMADSEED*`. Pools reward contrarian picks and need public pick rates. That is a separate product; see decision 5.
- **Eval before trusting it:** backtest P(advance) on the 2008-2026 tournaments (Torvik CSV), scored by round-level log-loss against seed-only and Torvik baselines. 2020 had no tournament.

## 4a. Bracket pool optimiser (in scope per Kevin)

A pool is won by being **right where the crowd is wrong**, not by picking the most likely bracket. Steps:

- **Inputs:**
  - our P(reach round) per team (§4);
  - public pick rates per team and round: ESPN Tournament Challenge "Who Picked Whom", free and public after Selection Sunday, with the Kalshi round prices as a fallback before it publishes;
  - pool size and scoring (default ESPN 10-20-40-80-160-320).
- **Method:**
  - Simulate N tournaments from our model.
  - In each, score our candidate bracket against K opponent brackets drawn from the public pick rates.
  - Search over brackets, champion first, then Final Four, then the rest: greedy plus local swaps, which is enough at this size.
  - Maximise **P(finish 1st)** for the given pool size. Small pools converge on chalk; large pools reward leverage, meaning a high ratio of our P(win) to the public's pick share.
- **Output:** a recommended bracket for 3 pool sizes (10 / 50 / 1,000 entries), each pick tagged with our P and the public pick %, and the bracket's P(win pool).
- **Evaluation:**
  - Backtest the 2015-2026 tournaments where public pick rates can be found. If they can't be found for a year, score only the probability side (round log-loss).
  - The optimiser is judged on P(win pool) under our model and on realised finishes. It ships to the site only after the P(advance) backtest passes the gate.
- **Season-long ("prioritise good teams"):**
  - From January, a **Tournament outlook** card: top 5 title odds, P(make tournament) and projected seed, refit daily.
  - The P(make tournament) model is checked against `KXMAKEMARMAD`/`KXMARMADSEED` prices as they list.

## 5. Markets and edge

What Kalshi lists today (public `/series`, checked 2026-12-09): `KXNCAAMBGAME`, `KXNCAAMBSPREAD`, `KXNCAAMBTOTAL`, team totals, halves, winning margin, the conference tournaments and regular-season champions, AP/KenPom rank, `KXMAKEMARMAD`, `KXMARMAD*`, and others.

| Open now | Markets | Events | Median bid-ask | Median volume |
|---|---|---|---|---|
| Game (moneyline) | 348 | 174 | 4c | 19 |
| Spread | 601 | 47 | 2c | 10 |
| Total | 716 | 47 | 4c | 0 |
| March Madness round | 815 | 7 | 6c | 38 |

- **Coverage:** moneylines list across mid-majors (e.g. Sam Houston at Denver). Spreads and totals only for ~a quarter of games.
- **Where edge might be:** thinly priced small-conference games, early-season games (before priors wash out), and conference-tournament neutral games where HCA is mispriced. **Against it:** liquid games track the sportsbook close; a 4c spread plus the taker fee eats a 2-3 point edge. And the hub's own Kalshi result: fills lost 16% while skips won 72% (adverse selection, Nov 30). A thin-market "edge" may be the price we can't actually get.
- **Paper trading:** the existing predictor-hub ledger (`services/paper`). Add `"KXNCAAMB": "cbb"` to `SITE_FOR_SPORT`, plus a CBB collector in the new repo. Rules unchanged: buyable ask only, pre-tip snapshot, `ask_size`/`fill_short`, taker fee, CLV against the close. Segments are sport × market × confidence. A segment is "edge" only on evidence. No real money in this scope.

## 6. Product

- **Tab:** a CBB switch on the basketball site (decision 2). Pages carry over from NBA: Games (today's slate), Model summary (live model graph on top, shadows below), Calibration, Data hub. Add a **Bracket** view in March.
- **Design rules** (hub `docs/DESIGN-RULES.md`, binding), applied:
  - About 120 games on a Saturday means the slate is **a compact list, 5 rows shown, "Show all" opens a full view**, with filters for conference, "has Kalshi market" and "edge ≥ x".
  - Each row leads with one number (model margin vs market), and a click opens the explainer.
  - The bracket is a card showing the top 5 title odds; the full bracket opens in a full view, never as a long page.
  - Missing prices show "—". Fits 1440×900 and 375px.
- The hub's GlobalNav and the Models page get a CBB entry. There is no real-money badge, because it is paper only.

## 7. Phases, effort, timing

Effort is in focused agent-days, rough.

| Phase | What | Reuse vs new | Effort | Target |
|---|---|---|---|---|
| 0 | Preregister eval (this doc's metrics, split, ship rule) and start the Kalshi CBB collector now, so the market record grows | Collector copied from NBA | 0.5 d | Dec 10-11 |
| 1 | Data: ESPN client, Torvik CSV backfill 2008-2026, alias table, returning minutes. Ratings baseline A + Elo C | ~60% reuse (ESPN, ratings, priors); alias table and Torvik parser new | 3-4 d | by Dec 23 |
| 2 | Walk-forward eval: train ≤ season s−1 plus season s to date, predict next day, seasons 2015-2026. Candidate B. Benchmarks. Ship gate | ~80% reuse (race, bootstrap, ship rule) | 2-3 d | by Jan 8 |
| 3 | Site: CBB tab, slate list, explainer, model summary | ~70% reuse of NBA pages | 2-3 d | by Jan 20 |
| 4 | Paper trading: hub mapping, aliases, ledger segments, CLV | Mostly config + aliases | 1-2 d | from ~Jan 20 (conference play) |
| 5 | Bracket sim, P(advance), market compare, Bracket view | Shared with the playoffs session | 2-3 d | backtest by Mar 1; live Mar 14 |

The total is ~11-16 agent-days. That leaves about two months of conference-play paper record before the tournament.

### Re-ordered for "bracket is the goal" (Kevin, 2026-12-09)

| Phase | What | Target |
|---|---|---|
| 0 ✅ | Kalshi collector: `CBB_Predictor/src/cbb_predictor/data/kalshi_lines.py`, game/spread/total + `KXMAKEMARMAD`/`KXMARMADSEED`/`KXMARMADROUND`/`KXMARMAD`, twice daily. The first run backfilled 58k settled markets since 2026-11-01 | done Dec 9 (schedule pending repo on GitHub) |
| 1 | All free data + ratings baseline + alias table | Dec 23 |
| 2 | Walk-forward eval with the top-100 subset metric. P(advance) backtest 2008-2026 | Jan 15 |
| 3 | Sports_Predictor CBB tab: slate list, Tournament outlook card | Jan 31 |
| 4 | Bracket sim (76-team format) + pool optimiser + Bracket view, backtested | Mar 1 |
| 5 | Paper trading (game markets + bracket futures) on the hub ledger | from Feb |
| 6 | Live bracket + optimiser output on Selection Sunday | Mar 14 |

## Preregistration (to be frozen in a separate file before any number is run)

- **Data:** D-I vs D-I games, seasons 2015-2026 test folds (2021 kept, flagged as COVID). No game informs its own prediction. Ratings are refit with data strictly before tip-off date.
- **Primary metrics:** margin MAE and win log-loss, on all games **and on the top-100 subset** (both gated). Secondary: total MAE, Brier, AUC, calibration gap. Bracket: round-level log-loss of P(advance) against seed-only and Torvik baselines.
- **Ship rule:** NBA's `ship_rule.ship_decision`, any-improves-none-worse. Paired bootstrap resampling **games** (every market of a game is resampled together), 95% CI excluding zero in the candidate's favour, nothing significantly worse.
- **Storage:** raw model output stored beside any corrected output. Otherwise docs only, flag off.
- **Benchmarks reported, not gated:** Torvik line, Kalshi mid at T−1h where it exists.

## Non-goals and anti-goals

- **Non-goals:** women's CBB (Kalshi lists it, so maybe later), player props, live in-game win probability, real-money trading, paid data by default.
- **Anti-goal:** a model that looks good on paper only because it trades thin quotes it couldn't fill. Every paper row carries `ask_size`/`fill_short`.

## Privacy

All sources are public and read-only. Nothing personal is sent anywhere. The cbbdata and CBBD keys, if used, are stored like `CFBD_API_KEY`.
