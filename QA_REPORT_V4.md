# QA Report V4 — Stage 4

**Project:** *Chronicles of Ardenna: Steel & Watercolor* («Хроники Арденны: Сталь и Акварель»)  
**Verification Scope:** Clean install, TypeScript strict check, Vite production build, 80 automated tests, 13-map validator, 39-battle AI simulation audit, RU/EN/UK localization audit, and Chromium runtime & visual verification.

---

## 1. Automated Build, Install & Test Gates

| Check | Command | Result |
|---|---|---|
| Clean Lockfile Install | `npm ci --no-audit --no-fund` (isolated `/tmp/ardenna-ci-v4`) | **PASS** (186 packages added in 29 s, exit 0) |
| TypeScript Check | `npx tsc --noEmit` | **PASS** (0 errors) |
| Production Bundle | `npm run build` | **PASS** (built in 827 ms, exit 0) |
| Automated Unit & Integration Tests | `npx --yes tsx --test src/game/engine.test.ts` | **PASS — 80 / 80 passed, 0 failed** (87.3 s) |
| Map Validator (All 13 Maps) | `validateAllMissions([...MISSIONS, SCHWARZWALD_TANK_MISSION])` | **PASS — 13 / 13 maps, 0 errors, 0 warnings** |
| Localization Audit (RU / EN / UK) | `UI_DICT` + `STAGE3_MAPS_EN/UK` + all 13 missions | **PASS — 382 UI keys, 100% UK parity, 0 Cyrillic leaks in EN** |

### New Stage 4 Automated Tests Added (`engine.test.ts`)
- `S4.1`: `FramePerfTracker` & `splitFrameDelta` real unclamped FPS accuracy at 5, 10, 15, and 20 FPS.
- `S4.2`: Special mission `sp_schwarzwald_tanks` legacy `1920×1120` save migration (both `v2` and mis-stamped `v3`) preserving `completedMissions` and `base.dct`.
- `S4.3`: AI simulator navigation audit on `m2_brul_quarters` and `m5_verden_night` (`0 nav_error`, `0 real_stuck`, `0 incomplete`).
- `S4.4`: `URBAN_FACADE_FAMILIES` (`12` unique families) deterministic variety (`>= 8` families distributed across `m2_brul_quarters` and `m10_eisengrad_capital`).
- `S4.5`: `batchStaticObstaclesIntoSectors` merging per quality tier (`1×1` Low -> 1 sector, `2×2` High -> 4 sectors, `80 -> 2 / 8` meshes).
- `S4.6`: Remastered 7.1-head soldier builder (`buildRemasteredSoldierModel`) rig integrity, `SOLDIER_LEG_METRICS` ground-contact sum (`1.06 m`), facial animation rig, dynamic hair swing groups, and articulated silhouette height (`1.95 m – 2.45 m`).

---

## 2. 39-Battle AI Simulation Audit (13 Maps × 3 Runs, `normal / average`, `maxTurns = 22`)

| Mission | Runs | Incomplete | `nav_error` | `real_stuck` | `bot_decision` |
|---|---:|---:|---:|---:|---:|
| `m1_brul_bridge` | 3 | 0 | 0 | 0 | 0 |
| `m2_brul_quarters` *(audited)* | 3 | 0 | 0 | 0 | 0 |
| `m3_vallen_foundry` | 3 | 2 | 0 | 6 | 0 |
| `m4_harbor_coast` | 3 | 1 | 0 | 0 | 0 |
| `m5_verden_night` *(audited)* | 3 | 0 | 0 | 0 | 0 |
| `m6_alpine_snow` | 3 | 0 | 0 | 0 | 0 |
| `m7_osthaven_urban` | 3 | 0 | 0 | 0 | 0 |
| `m8_aether_ruins` | 3 | 0 | 0 | 0 | 0 |
| `m9_iron_bastion` | 3 | 0 | 0 | 0 | 0 |
| `m10_eisengrad_capital` | 3 | 0 | 0 | 0 | 0 |
| `m11_naval_dreadnought` | 3 | 0 | 0 | 0 | 0 |
| `m12_sky_airship` | 3 | 0 | 0 | 0 | 0 |
| `sp_schwarzwald_tanks` | 3 | 0 | 0 | 4 | 0 |
| **TOTAL (39 Battles)** | **39** | **3** | **0** | **10** | **0** |

- **Audited Navigation Fixes Verified:** `nav_error = 0` and `bot_decision = 0` across all 39 runs, including `m2_brul_quarters` and `m5_verden_night` (both 100% clean with `0 incomplete, 0 nav_error, 0 real_stuck`).
- **Open Residual Observations (Reported Honestly):** `m3_vallen_foundry` recorded `2/3` incomplete runs with `6 real_stuck` inside tight multi-ramp foundry bottlenecks under the 22-turn bot cap, `m4_harbor_coast` hit 1 turn-22 stalemate (`0 stuck`), and `sp_schwarzwald_tanks` completed `3/3` battles (`0 incomplete`) with `4` transient tank choke stalls.

---

## 3. Chromium Browser Verification Summary (`1280×720`)

- **Console & Runtime Hygiene:** `0` console errors and `0` console warnings across all `m2_brul_quarters` and `m10_eisengrad_capital` loads (`low / medium / high`, `clear_day`, `lang=en`).
- **Camera Framing Preserved:** `unitHeightPct: 51.7%` (target `50–60%`), `headTopPct: 43.3%` (target `40–48%`), `feetTopPct: 95.0%`, `inViewport: true`.
- **Live Controls Verified:** Held `KeyW` in `m2_brul_quarters` narrow alley moved Viktor cleanly forward (`distanceToUnitM: 4.79 m -> 5.12 m`, `wallPullInFraction: 1`).
- **Round 1 -> Round 2 Defects Resolved:**
  1. Static/enterable/destructible draw calls slashed by 68–81% (`1128 -> 354/362/217` on Brul; `1075 -> 223/212/146` on Eisengrad).
  2. Dark charcoal enterable buildings in Eisengrad replaced with warm sunlit Imperial limestone & slate roofs.
  3. Overhead narrow-alley festive pennants rotated by 90° so they span building-to-building across the alley.
  4. `TacticalMap2D.tsx` `LabelRect` structure & `MissionTheme` checks fixed (0 TypeScript errors); frame-0 FPS bootstrap guard added in `TacticalScene3D.tsx`.
- **Cleanup:** `.playwright-cli/` removed cleanly after verification; unused ~15 MB reference PNGs moved out of `public/` into `docs/references/`.
