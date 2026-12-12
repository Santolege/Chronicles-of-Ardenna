# World Scale Report — Stage 3 (`WORLD SCALE, LEVEL DESIGN & ENVIRONMENT OVERHAUL`)

**Project:** *Chronicles of Ardenna: Steel & Watercolor* («Хроники Арденны: Сталь и Акварель»)  
**Stage:** Stage 3 — World Scale, Level Design & Environment Overhaul  
**Geometry Schema Version:** `MAP_GEOMETRY_VERSION = 3`  
**Single Source of Truth:** `src/game/worldScale.ts`

---

## 1. Fundamental Human Scale Anchor (`H`)

All spatial proportions across 3D buildings, doorways, windows, multi-story facades, bridges, alleys, boulevards, sidewalks, plazas, streetlamps, trees, and third-person camera placement derive from a single canonical human measurement taken directly from `createSoldierModel` (`src/game/three/models.ts`):

| Parameter | Metric Value | World Units (`px`) | Ratio to `H` |
|---|---:|---:|---:|
| Coordinate scale (`BATTLE_SCALE_METERS_PER_PX`) | `0.08 m / px` | `12.5 px / m` | — |
| Canonical adult soldier height (`H`) | `2.20 m` | `27.5 px` | `1.00 H` |
| Soldier boot soles → hip pivot → neck → crown | `0.00 / 0.78 / 1.77 / 2.24 m` | `0 / 9.75 / 22.1 / 28.0 px` | `0 → 1.02 H` |
| Medium Tank (`Edelweiss-IV`) hull + turret height | `2.65 m` | `33.1 px` | `1.20 H` |

---

## 2. Architectural Vertical Proportions

| Architectural Element | `WORLD_SCALE` Constant | Height / Width (`H`) | Metric Size (`m`) |
|---|---|---:|---:|
| Standard exterior doorway | `doorHeightH / doorWidthH` | `1.22 H × 0.68 H` | `2.68 m × 1.50 m` |
| Enterable interior doorway (clear infantry + camera sightline) | `enterableDoorHeightM / WidthM` | `1.24 H × 1.07 H` | `2.72 m × 2.35 m` |
| European casement window | `windowHeightM × windowWidthM` | `0.76 H × 0.46 H` | `1.67 m × 1.01 m` |
| Window bay horizontal spacing | `windowBaySpacingM` | `1.35 H` | `2.97 m` |
| Ground floor story height | `groundFloorH` | `1.90 H` | `4.18 m` |
| Upper floor story height | `upperFloorH` | `1.72 H` | `3.78 m` |
| Enterable 1F / 2F interior ceiling | `enterableFloor1M / 2M` | `1.80 H / 1.64 H` | `3.95 m / 3.60 m` |
| 1-story building + roof | `storiesHeightH[1]` | `2.55 H` | `~5.6 m` |
| 2-story European townhouse + roof | `storiesHeightH[2]` | `4.35 H` | `~9.6 m` |
| 3-story European townhouse + roof | `storiesHeightH[3]` | `6.15 H` | `~13.5 m` |
| 4-story capital block + mansard roof | `storiesHeightH[4]` | `7.95 H` | `~17.5 m` |
| Fortress curtain wall | `fortressWallH` | `3.60 H` | `~7.9 m` |
| Fortress watchtower / bastion | `fortressBastionH` | `8.50 H` | `~18.7 m` |
| Imperial Palace facade | `palaceHeightH` | `9.20 H` | `~20.2 m` |
| Lighthouse / Smokestack / Clock Tower | `12.5–13.5 H` | `12.5–13.5 H` | `27.5–29.7 m` |
| Cathedral Spire | `cathedralSpireH` | `17.0 H` | `~37.4 m` |

---

## 3. Urban Corridor, Thoroughfare & Natural Prop Proportions

| Spatial Element | `WORLD_SCALE` Range | World Units (`px`) | Metric Width / Height (`m`) | Tactical Role |
|---|---|---:|---:|---|
| Narrow pedestrian alley | `1.8–2.8 H` | `50–77 px` (std `67 px`) | `4.0–6.2 m` | Infantry-only flanking corridors, dramatic framing |
| Standard European street | `4.2–7.0 H` | `116–193 px` (std `160 px`) | `9.3–15.4 m` | Tank-passable avenues + sidewalks & cover |
| Grand Boulevard / Avenue | `8.2–13.5 H` | `226–371 px` (std `275 px`) | `18.1–29.7 m` | Armored spearheads, dual tramway lines, parades |
| Curbed sidewalk | `0.85–1.75 H` | `23–48 px` (std `34 px`) | `1.8–3.8 m` | Infantry cover & elevated kerb edge |
| City Plaza / Market Square | `15.0–38.0 H` | `413–1045 px` (std `605 px`) | `33–84 m` | Multi-lane killboxes, fountains, objective HQs |
| Gas iron streetlamp | `2.35 H` | — | `5.17 m` | Periodic avenue rhythm & night atmosphere |
| Urban / Alpine trees | `3.4–7.8 H` | — | `7.5–17.2 m` | Park groves, alpine ridges, forest vistas |

---

## 4. Legacy Uniform Scale vs. Stage 3 Bespoke Scale

Previously, all first ten campaign missions shared an identical `1656 × 1034 px` footprint inflated by `expandMissionScale`. Stage 3 removes `expandMissionScale` from the live mission pipeline and authors every location at bespoke real-world proportions (`2300 × 3200` up to `4400 × 3200 px`, i.e., `184 × 256 m` to `352 × 256 m`).

To keep tactical pacing crisp across larger maps without artificially inflating base class AP stats, `getMapMovementApScale(width, height)` applies a bounded sublinear distance-efficiency factor (`0.45..1.00`) consistently across `calculateMovementCost`, `moveUnitStep`, `computeTacticalPath`, and 2D/3D route previews — preserving strict `<= 1 AP` parity between forecast and actual movement at 30/60/120/144 FPS (verified by automated tests `P2` and `S3.1`).
