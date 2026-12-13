# Stage 4 Progress Tracker

**Project:** *Chronicles of Ardenna: Steel & Watercolor* («Хроники Арденны: Сталь и Акварель»)  
**Stage:** STAGE 4 — Character Remaster, Environment Art, Tactical Map Polish & Performance  
**Status:** **COMPLETED & VERIFIED**

---

## Stage-by-Stage Completion Summary

| Phase | Deliverable | Status | Verification Evidence |
|---|---|---|---|
| **1.1** | Real unclamped FPS/frame-time telemetry (`perfMetrics.ts`) | **DONE** | `S4.1` PASS; verified in Chromium (`0.8–0.9 FPS` real SwiftShader telemetry, frame-0 guard) |
| **1.2** | Special mission `sp_schwarzwald_tanks` save migration (`findMissionById`, `saves.ts`) | **DONE** | `S4.2` PASS (legacy `v2` & mis-stamped `v3` `1920×1120` saves upgraded cleanly) |
| **1.3** | AI simulator navigation fixes (`simulator.ts`) | **DONE** | `S4.3` PASS; 39-battle audit across all 13 maps (`nav_error: 0`, `bot_decision: 0`) |
| **1.4** | Clean `package-lock.json` | **DONE** | Isolated `npm ci` in `/tmp/ardenna-ci-v4` exited 0 (186 packages) |
| **1.5** | Relocate unused ~15 MB reference PNGs out of `public/` | **DONE** | Moved from `public/assets/aistudio/` to `docs/references/` |
| **2–5** | Remastered 7.1-head anime characters, layered uniforms, dynamic hair, facial animation & IK (`characterBuilder.ts`, `animController.ts`) | **DONE** | `S4.6` & `P6` PASS; visually verified in Chromium street & alley captures |
| **6** | 12+ distinct European urban facade families + sunlit Eisengrad enterable limestone (`architecture.ts`, `models.ts`) | **DONE** | `S4.4` PASS (`>= 8` families per district); visually verified in `m2` & `m10` |
| **7** | Instanced 1930s street props & overhead alley pennants (`createInstancedWorldDressing`) | **DONE** | Verified building-to-building alley bunting & props in Chromium Round 2 |
| **8** | Painted watercolor sky dome + drifting 3D cumulus clouds (`createWatercolorSkyAndClouds`) | **DONE** | Calibrated to `+3°..+26°` street FOV; 2 draw calls total |
| **9** | Cream-parchment & matte-gold 6-zone HUD remaster, zero `backdrop-blur` (`BattleHUD.tsx`) | **DONE** | Verified at `1280×720`: slim `32 px` AP ruler leaves boots 100% unobstructed |
| **10** | Illustrated parchment 2D tactical staff map with off-map continuation & anti-overlap labels (`TacticalMap2D.tsx`) | **DONE** | Visually verified in Chromium; `LabelRect` & `MissionTheme` TS audit passed |
| **11** | Scene-wide static sector batching + enterable/destructible/character draw-call merging | **DONE** | `S4.5` PASS; draw calls cut 68–81% (`m2` High `1128 -> 354/362/217`; `m10` High `1075 -> 223`, Low `146`) |
| **12** | Chromium Round 1 & Round 2 visual + telemetry verification & `.playwright-cli/` cleanup | **DONE** | 0 console errors/warnings; `KeyW` movement & framing (`51.7%`) verified |
| **13** | Full QA gate (`npm ci`, `tsc`, `build`, 80/80 tests, 13-map validator, 39-sim audit, 3-locale audit) + 7 reports | **DONE** | All 7 Stage 4 reports written; all prior V1/V2/V3 reports preserved intact |

---

## Preserved Milestones (Stages 1–3)
- All 13 bespoke Stage 3 maps (`m1`–`m12` + `sp_schwarzwald_tanks`), dimensions, elevation/chasm mechanics, and `mapGeometryVersion === 3`.
- Third-person action camera framing (`50–60%` infantry, `35–50%` tank), whisker wall collision, and all 8 camera settings.
- Full **RU / EN / UK** localization (`382` UI keys + Stage 3 map tables, `0` Cyrillic leaks in EN).
- Save compatibility, campaign hub, archive, manga cutscenes, trophies, and all existing V1/V2/V3 audit reports.
