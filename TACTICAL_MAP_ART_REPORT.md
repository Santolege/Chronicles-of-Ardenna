# Tactical Map Art Report — Stage 4

**Project:** *Chronicles of Ardenna: Steel & Watercolor* («Хроники Арденны: Сталь и Акварель»)  
**Stage:** Stage 4 — Illustrated Parchment Staff Map Overhaul  
**Primary Module:** `src/components/TacticalMap2D.tsx`

---

## 1. Hand-Illustrated European Cartography

Upgraded the interactive 2D Canvas tactical staff map (`TacticalMap2D.tsx`) from a simple box diagram into a hand-illustrated watercolor parchment campaign map:

- **Aged Parchment Base & Biome Washes:** Radial parchment paper gradient with deterministic watercolor pigment blooms and paper-fiber strokes adapted per biome (`brul_city`, `eisengrad_capital`, `osthaven_urban`, `foundry_dusk`, `verden_night`, `alpine_snow`, `harbor_coast`, `valley_bridge`, `iron_bastion`).
- **Full-Viewport Off-Map Continuation:** Clipped strictly outside the playable rectangle (`ctx.clip('evenodd')`), urban maps extend seamlessly with muted European city blocks, alleyways, and pitched roof ridge lines across the entire screen; alpine/highland/coastal maps continue with contour hills and watercolor tree groves.
- **Signature 45° Golden-Ochre Hatched Frontier:** Crisp diagonal brass-ochre hatching frames the exact playable battlefield perimeter, matching classic tactical RPG staff cartography.
- **Architectural Roofs, Enterable Floorplans & Ladders:**
  - Non-enterable buildings render with hand-drawn pitched/mansard roof ridge lines and subtle SE drop shadows (`drawArchitecturalRoof`).
  - Enterable buildings render as illuminated architectural floorplan cutouts with masonry borders and amber doorway markers.
  - Watchtowers render with explicit ladder rung glyphs on `ladderSide`.
  - Parks and tall grass render with multi-lobe organic watercolor canopy clusters (`drawTreeCanopyCluster`).
- **Military Coordinate Grid:** Crisp `20 m` (`250 px`) gridlines with alphanumeric margin indices (`01..09`, `A..M`).

---

## 2. Calligraphy, Anti-Overlap Label Placement & Round 2 Fix

- **Priority Label Registry (`placedLabelRects`):**
  - Renders italic serif street and railway calligraphy aligned along each thoroughfare's longest straight segment (`North Way`, `South Boulevard`, `Baker's Alley`, `Market Lane`, `City Hall Avenue`), plus district landmarks (`Inner Courtyard`, `City Park`, `Merchant Yard`).
  - Pre-registers alive unit medallion bounding boxes (`{ x, y, w, h }`) before placing camp captions, street names, and district labels, and automatically flips camp captions above the flag square if a unit stands below it.
  - **TypeScript Audit Catch & Fix:** During final QA (`npx tsc --noEmit`), caught a `LabelRect` key mismatch (`x0/y0/x1/y1` vs `{ x, y, w, h }`) and legacy theme string comparisons in `TacticalMap2D.tsx`; fixed cleanly so unit-box collision exclusion executes deterministically on every render.
- **Zero Regressions:** All interactive features — clicking blue squad medallions to deploy straight into 3rd-person, route & AP hover preview, floor filters (`All Levels / Ground / Heights`), zoom/pan, and collapsible Map Legend — remain 100% functional across RU, EN, and UK.
