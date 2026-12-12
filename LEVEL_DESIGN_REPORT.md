# Level Design Report — Stage 3 (`ALL 13 BESPOKE LOCATIONS`)

**Project:** *Chronicles of Ardenna: Steel & Watercolor*  
**Architecture Pipeline:** `src/game/maps/*.ts` + `src/game/three/architecture.ts`  
**Removed Legacy Scaling:** `expandMissionScale` removed from all active `MISSIONS` and `SCHWARZWALD_TANK_MISSION` definitions.

---

## 1. Overview of All 13 Redesigned Locations

Every single campaign mission (`m1`–`m12`) and the special tank operation (`sp_schwarzwald_tanks`) has been individually re-authored with unique map dimensions, bespoke street/rail/river/chasm topologies, authentic architectural styles, multi-tier terrain, distinct districts, tactical landmarks, and synchronized 3D thoroughfares + 2D parchment staff maps.

| # | Mission ID | Dimensions (`px`) | Real Size (`m`) | Obstacles | Buildings (Enterable) | Max Elev. Tier | Chasms | Roads / Lines | Districts | Signature Identity & Landmarks |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | `m1_brul_bridge` | `2600 × 1800` | `208 × 144 m` | 40 | 14 (2) | Lv. 2 | 0 | 5 | 5 | Stone river viaduct, 2 flanking bridges, Old Brul Windmill, St. Edelweiss Chapel, Level-2 Miller Hill |
| 2 | `m2_brul_quarters` | `2300 × 3200` | `184 × 256 m` | 59 | 40 (4) | Lv. 1 | 0 | 12 | 8 | Dense provincial European town, Grand Boulevard, Market Fountain, Town Hall + Clock Tower, City Park, Elevated Upper Terrace, narrow flanking alleys |
| 3 | `m3_vallen_foundry` | `3400 × 2200` | `272 × 176 m` | 39 | 19 (2) | Lv. 2 | 1 | 6 | 5 | Multi-track railway sorting yard, armored freight cars, twin blast furnaces, gantry cranes, elevated loading terraces, SE slag quarry chasm |
| 4 | `m4_harbor_coast` | `3800 × 2100` | `304 × 168 m` | 34 | 12 (2) | Lv. 2 | 0 | 4 | 5 | Twin coastal headlands separated by Westport Bay, Central Bridge & North Pier, Lighthouse Headland, dual harbor cranes, Level-2 South Battery |
| 5 | `m5_verden_night` | `2800 × 3000` | `224 × 240 m` | 39 | 21 (3) | Lv. 1 | 0 | 7 | 5 | Nocturnal rail & canal garrison town, night-lit windows, station platform, canal crossings, courtyard ambush lanes |
| 6 | `m6_alpine_snow` | `3600 × 2900` | `288 × 232 m` | 57 | 22 (4) | **Lv. 3** | 4 | 4 | 6 | High-altitude alpine pass (`baseAltitudeM = 1840 m`), West Chasm with 3 stone viaducts, frozen river gorge, chalet village, Lv. 1→2→3 Edelweiss Ridge Summit |
| 7 | `m7_osthaven_urban` | `3200 × 3600` | `256 × 288 m` | 56 | 39 (5) | Lv. 1 | 0 | 8 | 5 | Coastal port metropolis (completely distinct from `m2` & `m10`), harbor quay, diagonal docks & boulevards, warehouse blocks, Naval HQ |
| 8 | `m8_aether_ruins` | `3000 × 2800` | `240 × 224 m` | 42 | 21 (3) | Lv. 2 | 4 | 4 | 6 | Ancient Aether Sanctuary divided by glowing Aether chasm rift + 3 stone causeways, colonnades, twin resonance obelisks, Lv. 1→2 Altar Podiums |
| 9 | `m9_iron_bastion` | `3500 × 3100` | `280 × 248 m` | 43 | 17 (4) | **Lv. 3** | 2 | 4 | 5 | Imperial fortress citadel with 7.9m curtain walls, moat bridges, flanking cliff chasms, armored casemates, Lv. 1→2→3 North Citadel Bastion |
| 10 | `m10_eisengrad_capital` | `3800 × 4400` | `304 × 352 m` | 83 | **66 (6)** | Lv. 1 | 0 | 9 | 6 | Imperial Capital metropolis: 66 distinct buildings, Triumphal Arch, dual iron tramway Grand Boulevard, Imperial Canal + 3 bridges, Crown Square, Ministry Terrace, Imperial Palace & Cathedral Spire |
| 11 | `m11_naval_dreadnought` | `3400 × 1500` | `272 × 120 m` | 25 | 9 (2) | Lv. 1 | 0 | 5 | 6 | Super-dreadnought armored warship deck, twin main gun turrets, command conning bridge, enterable armor casemates, wide port/starboard tank gangways |
| 12 | `m12_sky_airship` | `3000 × 1450` | `240 × 116 m` | 26 | 5 (2) | Lv. 1 | 8 | 4 | 6 | Giant sky-citadel Zeppelin hull suspended over cloud abysses (8 tapered perimeter chasms), enterable engine nacelles, central gondola bridge |
| 13 | `sp_schwarzwald_tanks` | `4400 × 3200` | `352 × 256 m` | 42 | 11 (0) | **Lv. 3** | 2 | 5 | 7 | Tanks-Only armored valley (`5 vs 7` tanks), Hill 420 (Lv. 1→2→3), elevated Lv. 1 `sp7_camp_enemy_hq` at `(2780, 930)`, factory & smokestack, 3 marked minefields, walled Schwarzwald European town |

---

## 2. Urban Differentiation Proof (`m2` vs. `m7` vs. `m10`)

The pre-Stage-3 audit flagged that `m2_brul_quarters`, `m7_osthaven_urban`, and `m10_eisengrad_capital` reused nearly identical 11-building grids. Stage 3 completely eliminates structural duplication:

- **`m2_brul_quarters` (`2300 × 3200`, 40 buildings):** Compact provincial market town oriented N–S around Market Fountain & Town Hall Clock Tower, warm cream/terracotta masonry, asymmetric West Upper Terrace + East City Park, 12 street/alley segments.
- **`m7_osthaven_urban` (`3200 × 3600`, 39 buildings):** Maritime port city with waterfront quay, industrial harbor cranes, coastal customs blocks, wide port freight lanes, and distinct harbor district silhouette.
- **`m10_eisengrad_capital` (`3800 × 4400`, 66 buildings):** Monumental dark-basalt Imperial capital bisected E–W by the Imperial Canal (3 bridges), bisected N–S by a double-track iron tramway boulevard from the Triumphal Arch through Crown Square to the Imperial Palace & Cathedral.

---

## 3. Architectural Kit & Off-Map Vistas (`src/game/three/architecture.ts`)

- **Modular Facades:** 1–4 story European townhouses (`pitched`, `mansard`, `gabled`, `flat`, `dome` roofs), recessed casement windows with dark mullions & warm nocturnal glow, stone plinths, cornices, doorways, chimneys, plus landmarks (`clock_tower`, `cathedral`, `palace`, `windmill`, `chapel`, `lighthouse`, `factory_hall`, `blast_furnace`, `crane`, `train_car`, `bastion_tower`, `bunker`, `archway`, `ruined_facade`).
- **3D Thoroughfares Synchronized to 2D Map:** `createWorldThoroughfaresMesh` renders cobblestone boulevards, side streets, alleys, raised curbed sidewalks, iron tramway/railway sleepers & rails, and stone plazas directly from `battle.roads` and `battle.districts`.
- **Street Furniture & Horizon:** Instanced iron gas streetlamps (`InstancedMesh`), instanced park trees, off-map European town silhouette ring, and distant watercolor mountain horizons eliminate the "floating tabletop" feel.
