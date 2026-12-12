# Development Progress — *Chronicles of Ardenna: Steel & Watercolor*

Cumulative milestone ledger covering Stage 1, Stage 2, and Stage 3. All V1 and V2 audit reports remain preserved alongside the new V3 engineering reports.

---

## Completed Stages

### Stage 1 — Core Engine Audit, Combat Parity, Verticality & Localization
- Unified 2D/3D coordinate pipeline (`BATTLE_SCALE = 0.08`), terrain elevation (`elevation.ts`), chasms, viaducts, and 2-story enterable interiors.
- Achieved exact combat preview vs. execution parity, anti-farming economy scaling, full RU/EN/UK localization (0 Cyrillic leaks in EN), and save schema v2 migration.
- **Reports preserved:** `GAMEPLAY_AUDIT.md`, `BALANCE_REPORT.md`, `MAP_VALIDATION_REPORT.md`, `QA_REPORT.md`.

### Stage 2 — Deep Polish (Elevated Camp Capture, FPS-Independent AP, Swept Tank OBB, 4 Difficulties, 2-Bone Leg IK)
- Fixed elevated camp capture (`isUnitOnCampSurface`) for plains, Level 1–3 plateaus, and `sp7_camp_enemy_hq`.
- Unified FPS-independent AP calculation (`calculateMovementCost`) matching real `moveUnitStep` within `<= 1 AP` across 30/60/120/144 FPS.
- Implemented swept tank rotation OBB checks, 4 difficulty presets (`story / normal / hard / expert`), analytical 2-bone leg IK, zero-idle-spin tank tracks/wheels, and expanded real-walk map validation.
- **Reports preserved:** `SECOND_AUDIT.md`, `ANIMATION_REPORT_V2.md`, `BALANCE_REPORT_V2.md`, `COLLISION_REPORT_V2.md`, `QA_REPORT_V2.md`.

### Stage 3 — `WORLD SCALE, LEVEL DESIGN & ENVIRONMENT OVERHAUL` (Current)
- **Unified World Scale (`src/game/worldScale.ts`):** Anchored all buildings, doorways, windows, alleys, streets, boulevards, plazas, streetlamps, trees, and adaptive AP scaling to adult soldier height `H = 2.20 m` (`27.5 px`).
- **Third-Person Action Camera (`src/game/three/cameraController.ts`):** Recalibrated framing verified in live WebGL across 16:9, 16:10, and 21:9 (**infantry `51.7%` height / `43.1%` head from top**; **tank `37.8%` height**), 5-ray whisker wall collision avoidance, and 8 persisted user camera settings in `BattleHUD.tsx`.
- **Modular 3D European Architecture & Vistas (`src/game/three/architecture.ts`):** 1–4 story European facades, iconic landmarks (Town Hall, Clock Tower, Cathedral, Imperial Palace, Windmill, Lighthouse, Blast Furnaces, Cranes, Freight Cars, Bastions), material-merged buildings (`mergeStaticGroupByMaterial`), 3D thoroughfares/sidewalks/railways synced to `battle.roads`, instanced streetlamps/trees, and distant off-map city & mountain horizons.
- **Live 2D Hand-Drawn Parchment Tactical Staff Map (`src/components/TacticalMap2D.tsx`):** 100% live SVG driven by `BattleState`, pan/zoom, floor filters, live AP route preview, click-to-deploy squad badges, `[M]` / `[Esc]` / `[N]` hotkeys, fully localized in RU/EN/UK.
- **All 13 Bespoke Stage 3 Maps (`src/game/maps/*.ts`):** Individually designed maps (`2300 × 3200` up to `4400 × 3200 px`, `m10_eisengrad_capital` with 66 buildings, completely differentiated `m2` / `m7` / `m10`), `expandMissionScale` retired from live missions, `MAP_GEOMETRY_VERSION = 3` save migration, and 460+ Stage 3 EN/UK map translations (`src/game/locales/stage3MapsData.ts`).
- **Reports created:** `WORLD_SCALE_REPORT.md`, `LEVEL_DESIGN_REPORT.md`, `CAMERA_REPORT.md`, `TACTICAL_MAP_REPORT.md`, `PERFORMANCE_REPORT_V3.md`, `MAP_VALIDATION_REPORT_V3.md`, `DEVELOPMENT_PROGRESS.md`.

---

## Final Verification Gate Summary (Stage 3)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **0 errors** |
| `npm ci --dry-run` | **Clean / lockfile in sync** |
| `npx --yes tsx --test src/game/engine.test.ts` | **74 / 74 passed (0 failures)** |
| `validateAllMissions` (all 13 Stage 3 maps) | **0 errors, 0 warnings, 25 / 25 real walks PASS** |
| Multi-map battle simulations (13 maps × 10 seeds) | **130 / 130 completed, 0 crashes, 87.7% win rate** |
| Headless Chromium Visual & WebGL QA (`m2`, `m10`, `sp_schwarzwald`) | **0 console errors, 0 warnings, 0 EN Cyrillic leaks, UK & EN verified, framing targets met** |
| Production build & lint (`compile_applet` + `lint_applet`) | Verified on final turn |
