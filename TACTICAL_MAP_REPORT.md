# Tactical 2D Staff Map Report — Stage 3

**Project:** *Chronicles of Ardenna: Steel & Watercolor*  
**Component:** `src/components/TacticalMap2D.tsx`  
**Hotkeys:** `[M]` toggles Tactical Staff Map · `[Esc]` closes Tactical Staff Map before opening Pause · `[N]` toggles audio mute.

---

## 1. Live Procedural Synchronization (`BattleState` Single Source of Truth)

The Stage 3 Tactical Staff Map is rendered 100% live via SVG directly from the active `BattleState` geometry—zero static pre-baked images and zero divergence between the 3D scene and the 2D staff overlay:

- **Topography & Elevation:** Natural elevation plateaus (`Lv. 1`, `Lv. 2`, `Lv. 3`) rendered with stepped parchment contour fills, directional ramp chevrons (`^ / v / < / >`), and height callouts; rivers, sea coves, and chasms rendered with blue watercolor crosshatching; bridges and viaducts drawn cleanly over waterways and abysses.
- **Urban & Industrial Geometry:** Every `building` obstacle renders with diagonal architectural hatching (`40` blocks in Brul-Grad, `39` in Osthaven, `66` in Eisengrad); enterable buildings render with distinct cream interiors and doorway notches; destructible cover and crates disappear live the instant they are destroyed in 3D combat.
- **Roads, Railways & Districts:** `battle.roads` render boulevards, side streets, alleys, dirt roads, and double-rail tramway/train lines; `battle.districts` render parks (sage crosshatch), plazas, landmarks, and localized district typography (`RU / EN / UK`).
- **Tactical Advance Arrows & Secrets:** Staff planning arrows (`battle.tacticalArrows`), objective/allied camps with live capture progress rings, and discovered/undiscovered secret cache markers.

---

## 2. Interactive Features & Controls

| Feature | Implementation |
|---|---|
| **Pan & Zoom** | Mouse wheel zoom (`75%–240%`), click-drag pan, `+ / - / Reset` toolbar buttons |
| **Floor / Elevation Filter** | `All Levels` · `Ground / 1F` · `Heights / 2F` filter pills in the top header |
| **Live Unit Badges** | Class-coded Ardenna (blue) & Imperial (red) roundels with directional facing arrowheads, HP bars, elevation tags (`+1 / +2 / +3`), and active-unit pulse ring |
| **Direct Unit Deployment** | Clicking any friendly squad badge selects that unit and returns straight into 3rd-person action mode |
| **Live Route & AP Preview** | Hovering anywhere on the battlefield during `player_action` invokes `computeTacticalPath` + `calculateMovementCost` to draw the exact dotted movement path and projected AP cost |
| **Collapsible Map Legend** | Toggleable parchment legend card matching every symbol on the map |
| **Full RU / EN / UK Localization** | Verified live in Chromium on `m2_brul_quarters` (EN & UK) and `m10_eisengrad_capital` (EN): **0 Cyrillic leaks in EN** and **100% localized UK labels** |

---

## 3. Scale Grid & Coordinate Reference

Each tactical map displays an alphanumeric military grid (`01..N` along the top edge, `A..Z` along the left edge) calibrated to `1 grid ≈ 20 m` (`250 px` at `BATTLE_SCALE = 0.08`) alongside the exact real-world theater dimensions in the header (e.g., `184 × 256 m` for Brul-Grad, `304 × 352 m` for Eisengrad Capital, `352 × 256 m` for Schwarzwald).
