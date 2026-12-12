# Performance & Rendering Report V3 — Stage 3

**Project:** *Chronicles of Ardenna: Steel & Watercolor*  
**Test Environment:** Headless Chromium (SwiftShader CPU WebGL), `1280 × 720` High Quality tier, `Collider Debug: OFF`.

---

## 1. Architectural Batching & Instancing Optimizations

Stage 3 dramatically increased world density—scaling from `11` buildings (`1656 × 1034`) up to **`40` buildings** (`m2_brul_quarters`) and **`66` buildings** (`m10_eisengrad_capital`, `3800 × 4400`)—while keeping GPU memory, texture count, and geometry overhead strictly bounded:

1. **Per-Building Material Merging (`mergeStaticGroupByMaterial` in `src/game/three/architecture.ts`):** Every multi-story European building (composed of 50–80 sub-primitives: plinth, facade walls, window frames/glass/sills, cornices, pitched/mansard roofs, chimneys, doorways) is flattened and merged by shared `THREE.Material` reference into ~4–6 merged `BufferGeometry` meshes—a **~10× per-building draw-call reduction**.
2. **Thoroughfare Geometry Merging (`createWorldThoroughfaresMesh`):** All roads, curbs, sidewalks, plazas, and iron tram/railway sleepers & rails are merged by material into a compact static thoroughfare group.
3. **GPU Instancing (`THREE.InstancedMesh`):**
   - Urban gas streetlamps (poles + glowing lanterns): **2 instanced draw calls** per map regardless of avenue length.
   - Park trees & alpine groves (trunks + canopies): **2 instanced draw calls** per map.
   - Off-map European city horizon silhouette & distant watercolor mountain peaks: **3–4 instanced draw calls** total, with explicit `.computeBoundingSphere()` for accurate frustum culling.
4. **Shared Material & Geometry Resource Cache (`ArchitectureSharedResources`):** Reuses procedural canvas textures and canonical unit primitives across all buildings and disposes all geometries/materials cleanly on scene teardown.
5. **No WebGL Compositor Bottlenecks:** Zero `backdrop-filter` / `backdrop-blur` overlays over the WebGL canvas; graphics quality tiers (`Low / Medium / High`) scale DPR, shadows, and particle budgets cleanly.

---

## 2. Live WebGL Renderer Telemetry (Headless Chromium, High Tier)

Measured directly from `renderer.info` via `window.__ARDENNA_CAM__` during live 3rd-person gameplay:

| Map | Footprint (`px`) | Buildings | Draw Calls (`render.calls`) | Triangles (`render.triangles`) | Geometries (`memory.geometries`) | Textures (`memory.textures`) | Console Errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| `m2_brul_quarters` (Infantry 3P) | `2300 × 3200` | 40 | `1,395` | `103,826` | `1,279` | `20` | `0` |
| `m2_brul_quarters` (Tank 3P) | `2300 × 3200` | 40 | `1,446` | `103,206` | `1,273` | `20` | `0` |
| `m10_eisengrad_capital` (Infantry 3P) | `3800 × 4400` | **66** | `1,841` | `145,868` | `1,715` | `22` | `0` |
| `sp_schwarzwald_tanks` (Tank 3P) | `4400 × 3200` | 11 | `1,021` | `66,382` | `791` | `29` | `0` |

### Observations & Headroom
- **Triangle budget:** Even the densest map in the entire campaign (`m10_eisengrad_capital`, 66 multi-story buildings + canal + tramway + 13 units + horizon) renders at only **`145.9k` triangles** and **`22` textures**—comfortably lightweight for integrated laptop GPUs and mid-range hardware.
- **Aspect-ratio stability:** Resizing across `1280×720`, `1440×900`, and `1680×720` caused zero texture leaks, zero geometry growth, and zero WebGL context loss.
- **Future optional optimization headroom:** Merging non-destructible buildings across the whole scene by material (rather than per building) can further lower `render.calls` on `m10_eisengrad_capital` from `1,841` to `< 250` if mobile/ultra-low-end targets are added later.
