# Map Validation & Battle Simulation Report V3 — Stage 3

**Project:** *Chronicles of Ardenna: Steel & Watercolor*  
**Validator:** `validateAllMissions` (`src/game/mapValidator.ts`)  
**Simulator:** `simulateMissionBatch` (`src/game/simulator.ts`)  
**Scope:** All 13 Stage 3 locations (`m1`–`m12` + `sp_schwarzwald_tanks`)

---

## 1. Automated Geometry, Spawn, Camp, Doorway, Ramp & Real-Walk Validation

Every single Stage 3 map passed the full automated validator with **0 errors and 0 warnings**, including real `moveUnitStep` movement walk checks for both infantry (`p_viktor`) and armored vehicles (`p_edelweiss`):

| Mission ID | Size (`px`) | Geom. Ver. | Errors | Warnings | Real Walk Tests (`moveUnitStep`) | Status |
|---|---:|---:|---:|---:|---|---|
| `m1_brul_bridge` | `2600 × 1800` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m2_brul_quarters` | `2300 × 3200` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m3_vallen_foundry` | `3400 × 2200` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m4_harbor_coast` | `3800 × 2100` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m5_verden_night` | `2800 × 3000` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m6_alpine_snow` | `3600 × 2900` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m7_osthaven_urban` | `3200 × 3600` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m8_aether_ruins` | `3000 × 2800` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m9_iron_bastion` | `3500 × 3100` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m10_eisengrad_capital` | `3800 × 4400` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m11_naval_dreadnought` | `3400 × 1500` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `m12_sky_airship` | `3000 × 1450` | v3 | `0` | `0` | `p_viktor=OK, p_edelweiss=OK` | PASS |
| `sp_schwarzwald_tanks` | `4400 × 3200` | v3 | `0` | `0` | `p_edelweiss=OK` | PASS |
| **TOTAL** | **13 Maps** | **All v3** | **`0`** | **`0`** | **25 / 25 Real Walks PASS** | **100% PASS** |

### Key Geometry Fixes Resolved During Stage 3 Validation
- `m1_brul_bridge`: Shifted `o1_tower_e` east with `ladderSide: 'south'` to clear customs doorway; moved `o1_east_hill` north so `c1_enemy` captures on flat plain (`elevation 0`), while adding Level-2 Miller Hill crest.
- `m4_harbor_coast`: Moved cover props off bridge spans onto headland approaches and cleared `e4h_car` spawn.
- `m6_alpine_snow`: Restored `baseAltitudeM: 1840` and positioned `o6_plat_n3` east of `o6_plat_n2` center so both Level 2 and Level 3 terraces have clear centers and ramp climbs.
- `m8_aether_ruins`: Separated `o8_tower_w` from `o8_arch_w` and cleared `e8r_tank` behind sandbags.
- `m11_naval_dreadnought` & `m12_sky_airship`: Added 2 enterable armored casemates / engine nacelles per vessel and oriented `o12_tower_w` ladder east away from the cloud chasm.
- `sp_schwarzwald_tanks`: Trimmed `sp7_plat_crest_l1` south boundary to clear `sp7_ramp_ne_w` (resolved tank `blocked_cliff` real-walk failure) and verified elevated Level-1 `sp7_camp_enemy_hq` at `(2780, 930)` captures cleanly in 2 consecutive turns.

---

## 2. Deterministic Battle Simulation Benchmark (130 Battles Across All 13 Stage 3 Maps)

Executed with `simulateMissionBatch(mission, missionIndex, 10, 22, { difficulty: 'normal' })` (10 deterministic seeds × 13 maps = **130 full simulated battles**):

| Mission ID | Runs | Wins | Losses | Avg Turns | Crashes / Exceptions |
|---|---:|---:|---:|---:|---:|
| `m1_brul_bridge` | 10 | 10 | 0 | `13.0` | `0` |
| `m2_brul_quarters` | 10 | 10 | 0 | `10.3` | `0` |
| `m3_vallen_foundry` | 10 | 10 | 0 | `13.2` | `0` |
| `m4_harbor_coast` | 10 | 10 | 0 | `9.3` | `0` |
| `m5_verden_night` | 10 | 8 | 1 | `11.3` | `0` |
| `m6_alpine_snow` | 10 | 10 | 0 | `6.2` | `0` |
| `m7_osthaven_urban` | 10 | 10 | 0 | `10.0` | `0` |
| `m8_aether_ruins` | 10 | 10 | 0 | `5.1` | `0` |
| `m9_iron_bastion` | 10 | 7 | 3 | `6.8` | `0` |
| `m10_eisengrad_capital` | 10 | 10 | 0 | `10.9` | `0` |
| `m11_naval_dreadnought` | 10 | 10 | 0 | `9.3` | `0` |
| `m12_sky_airship` | 10 | 4 | 6 | `7.1` | `0` |
| `sp_schwarzwald_tanks` | 10 | 5 | 5 | `10.0` | `0` |
| **TOTAL** | **130** | **114** | **15** | **`9.4`** | **`0`** |

- **Overall Win Rate (Normal Difficulty, Average Player Bot):** `87.7%` (early chapters approachable, late-game climaxes `m9_iron_bastion`, `m12_sky_airship`, and `sp_schwarzwald_tanks` provide genuine tactical challenge).
- **Zero crashes, zero infinite enemy-phase loops, zero uncompletable maps.**

---

## 3. Save Migration (`MAP_GEOMETRY_VERSION = 3`)

`migrateSaveSlot` (`src/game/saves.ts`) detects pre-Stage-3 battle saves (`mapGeometryVersion < 3`), upgrades them to `MAP_GEOMETRY_VERSION = 3`, synchronizes map dimensions/obstacles/camps from the canonical Stage 3 mission definition, and relocates any unit that would land inside a new building/chasm onto the nearest valid passable tile using `findNearestValidDestination` (verified by automated test `S3.4`).
