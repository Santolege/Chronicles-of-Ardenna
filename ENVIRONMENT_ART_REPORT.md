# Environment Art Report — Stage 4

**Project:** *Chronicles of Ardenna: Steel & Watercolor* («Хроники Арденны: Сталь и Акварель»)  
**Stage:** Stage 4 — Urban Facade Families, 1930s Street Props & Watercolor Sky  
**Primary Modules:** `src/game/three/architecture.ts`, `src/game/three/models.ts`, `src/components/TacticalScene3D.tsx`

---

## 1. 12+ Distinct European Urban Facade Families

Expanded `URBAN_FACADE_FAMILIES` in `src/game/three/architecture.ts` to **12 distinct deterministic architectural families** (`pickUrbanFacadeFamily`), replacing repetitive uniform box buildings across urban locations (`m2_brul_quarters`, `m7_osthaven_urban`, `m10_eisengrad_capital`, `m5_verden_night`, `m3_vallen_foundry`):

1. `townhouse_stucco` — Warm European cream/ochre plaster with timber shutters and pitched terracotta tiles
2. `brick_merchant` — Red-terracotta Flemish brick with stone quoins, ground-floor shop awnings, and recessed windows
3. `corner_bakery` — Ground-floor striped awning storefront with display bays and ornate upper cornice
4. `mansard_apartment` — Parisian/Central-European slate mansard roof with dormer windows and wrought-iron Juliet balconies
5. `stone_guildhall` — Ashlar limestone ground arcade with tall arched upper windows and balustrade parapet
6. `civic_hall` — Monumental town hall / HQ facade with pedimented portico and clock/spire landmarks
7. `imperial_limestone` — Grand sunlit Eisengrad neoclassical limestone facade with pilasters and red/gold imperial banners
8. `canal_warehouse` — Stepped-gable brick waterfront storage with hoist beams and loading bays
9. `clock_tower_annex` — Tall masonry campanile and pitched belfry silhouette anchoring town squares
10. `courtyard_tenement` — Warm plaster inner-block residential facade with recessed lintels and chimney stacks
11. `foundry_brick` — Industrial red/soot brick with iron tie-rods and clerestory glass bays
12. `timber_atelier` — Half-timbered northern Ardenna craft house with overhanging eaves

- Verified in unit test `S4.4`: both `m2_brul_quarters` and `m10_eisengrad_capital` deterministically distribute **>= 8 distinct facade families** per district.
- **Eisengrad Enterable Building Palette Remaster:** Replaced dark charcoal (`0x6a696d` / `0x2e343e`) enterable building walls and roofs in `m10_eisengrad_capital` with warm sunlit Imperial limestone (`0xd2c9b8`, `0xc7bea9`, `0xd8d0c0`) and sunlit slate roofs (`0x4c5868`, `0x586270`, `0x47525f`), verified visually in Chromium Round 2.

---

## 2. Instanced 1930s European Street Dressing

`createInstancedWorldDressing(...)` populates sidewalks, plazas, boulevards, and narrow alleys using GPU-instanced `InstancedMesh` batches (each with `.computeBoundingSphere()` called for accurate frustum culling):

- **Alley Atmosphere:** Overhead festive pennants & clotheslines spanning perpendicularly building-to-building across narrow alleys (`road.kind === 'alley'`, fixed `yaw` alignment verified in Chromium Round 2 `m2_brul_quarters` narrow alley).
- **1930s Civic & Street Props:** Iron gas streetlamps, cast-iron bollard chains, sidewalk flowerbeds, wood-and-iron park benches, European postboxes, wrought-iron street clocks on boulevards, road manholes, café tables, parked bicycles, prop crate/barrel clusters, and multi-lobe organic linden broadleaf + tall cypress trees.
- **Thoroughfares:** World-proportional tiled cobblestone UVs (`createTiledPlaneGeometry`) merged via `mergeStaticGroupByMaterial` so long boulevards and narrow alleys never stretch pavement textures.

---

## 3. Painted Watercolor Sky Dome & Drifting 3D Clouds

`createWatercolorSkyAndClouds(...)` replaces flat single-color sky fills with:
- A procedural **512×256 equirectangular watercolor sky texture** calibrated specifically to the **+3° to +26° street camera elevation band**, featuring zenith-to-horizon azure/cerulean/dusk/night gradients, horizontal watercolor brush washes, warm sunlit glow, and multi-layered painted cumulus cloud banks (`fog: false`).
- **Instanced 3D soft cumulus cloud puffs** (`0` on Low, `14` on Medium, `24` on High — only 1 draw call!) drifting gently above rooftops at `+8° to +22°` elevation.
- **Off-Map Distant Horizon (`createDistantWorldBackdrop`):** Instanced distant city quarters, spires, and mountain silhouettes prevent maps from reading as floating boards.
