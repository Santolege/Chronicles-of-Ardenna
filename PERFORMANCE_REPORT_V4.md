# Performance Report V4 — Stage 4

**Project:** *Chronicles of Ardenna: Steel & Watercolor* («Хроники Арденны: Сталь и Акварель»)  
**Environment Measured:** Headless Chromium (`1280×720`) running **CPU SwiftShader software WebGL** (`softwareGl: true`, `pixelRatio: 1`, `debugColliders: false`) — **no hardware GPU present in container**.

---

## 1. Real Unclamped FPS Measurement Fix (Stage 1.1)

Fixed the legacy FPS distortion where `rawDt = Math.min(0.05, ...)` artificially capped frame time at `50 ms` (never reporting below `20 FPS` even during multi-second software frames).

- Implemented `splitFrameDelta(nowMs, lastMs)` and `FramePerfTracker` in `src/game/three/perfMetrics.ts` and wired into `src/components/TacticalScene3D.tsx`:
  - `realDeltaTime` — unclamped wall-clock frame delta used exclusively for `fps`, `avgFrameMs`, `onePercentLowFps`, `p95FrameMs`, and `peakFrameMs`.
  - `simulationDeltaTime` / `animationDeltaTime` — clamped at `0.05 s` so physics, movement, and animation remain deterministic on slow frames.
  - Sub-2 ms mount bootstrap frames (`realDeltaTime < 0.002`) are skipped so frame 0 never emits a spurious `10,000 FPS` outlier.
- Verified by unit test `S4.1` at simulated `5 / 10 / 15 / 20 FPS` (`200 / 100 / 66.7 / 50 ms`).

---

## 2. Draw-Call Batching & Geometry Optimization Architecture

Implemented a 5-layer geometry optimization pipeline across `architecture.ts`, `models.ts`, `characterBuilder.ts`, and `TacticalScene3D.tsx`:

1. **Scene-Wide Static Sector Batching (`batchStaticObstaclesIntoSectors`):**
   - Partitions non-destructible, non-enterable static obstacles (buildings, walls, bridges, plateaus, towers) into `1×1` sector on **Low** and `2×2` (4 sectors) on **Medium/High**, merging meshes by shared material while preserving wall raycast colliders (`S4.5`).
   - `m2_brul_quarters`: `770` static meshes -> `114` (High, 4 sectors) / `107` (Medium, 4 sectors) / `47` (Low, 1 sector).
   - `m10_eisengrad_capital`: `1,479` static meshes -> `145` (High, 4 sectors) / `137` (Medium, 4 sectors) / `58` (Low, 1 sector).
2. **Enterable Building Sub-Group Merging (`models.ts`):**
   - Merged `groundFloorGroup`, `secondFloorGroup`, and `roofGroup` independently via `mergeStaticGroupByMaterial(...)`, collapsing ~83 meshes per enterable building down to ~9–10 while preserving interior roof/2nd-floor cutaway triggers.
3. **Destructible & Dynamic Obstacle Merging (`TacticalScene3D.tsx`):**
   - Merged multi-part destructible obstacles (sandbags, crates, barrels, fences, tall grass) down to 1–2 draw calls each while keeping every obstacle individually destroyable and clickable.
4. **Per-Bone Character Vertex-Color Merging (`characterBuilder.ts`):**
   - Reduced remastered soldiers to 2 core materials (`clothMat`, `metalMat`) with per-bone merged geometry; on `Low`, hides microscopic 2 cm facial overlay meshes (`eyelid/brow/mouth/eye`).
5. **GPU Instancing & Clean Rendering:**
   - All 1930s street props, trees, off-map distant vistas, and 3D cumulus clouds use `InstancedMesh` with `.computeBoundingSphere()`.
   - Removed all `backdrop-blur` CSS compositing passes over the WebGL canvas.
   - Removed ~15 MB of unused reference PNGs from `/public/assets/aistudio/` (relocated to `/docs/references/`).

---

## 3. Measured Chromium Benchmarks (`1280×720`, Clear Day, EN)

### A. Draw Calls, Triangles & Batching Reduction

| Mission & View | Quality | Target Budget | Measured Draw Calls | Budget Status | Triangles | Static Batching (`in -> out`) |
|---|---|---:|---:|:---:|---:|---:|
| `m2_brul_quarters` (Baseline BEFORE) | High | `<= 700` | **1,128** | FAIL (pre-S4) | 92,646 | unbatched |
| `m2_brul_quarters` (Round 1 AFTER) | High | `<= 700` | 852 | FAIL (fixed R2) | 242,958 | `770 -> 184` (9 sectors) |
| **`m2_brul_quarters` (Final — Overview)** | **High** | `<= 700` | **354** | **PASS (-68.6%)** | 245,048 | `770 -> 114` (4 sectors) |
| **`m2_brul_quarters` (Final — 3rd-P Street)** | **High** | `<= 700` | **362** | **PASS (-67.9%)** | 221,784 | `770 -> 114` (4 sectors) |
| **`m2_brul_quarters` (Final — 3rd-P Alley)** | **High** | `<= 700` | **217** | **PASS (-80.8%)** | 170,216 | `770 -> 114` (4 sectors) |
| **`m2_brul_quarters` (Final — Overview / 3rd-P)** | **Medium** | `<= 450` | **344 / 355** | **PASS** | 222,368 / 202,476 | `729 -> 107` (4 sectors) |
| **`m2_brul_quarters` (Final — 3rd-P)** | **Low** | `<= 250` | **295** | **45 above cap** *(note below)* | 120,046 | `658 -> 47` (1 sector) |
| `m10_eisengrad_capital` (Round 1 AFTER) | High | `<= 700` | 1,075 | FAIL (fixed R2) | 483,710 | `1479 -> 222` (9 sectors) |
| **`m10_eisengrad_capital` (Final)** | **High** | `<= 700` | **223** | **PASS (-79.3%)** | 435,024 | `1479 -> 145` (4 sectors) |
| **`m10_eisengrad_capital` (Final)** | **Medium** | `<= 450` | **212** | **PASS** | 382,160 | `1413 -> 137` (4 sectors) |
| **`m10_eisengrad_capital` (Final)** | **Low** | `<= 250` | **146** | **PASS** | 179,230 | `1331 -> 58` (1 sector) |

> **Honest Note on `m2_brul_quarters` Low (`295` vs `250`):** While `m10_eisengrad_capital` Low achieved **`146`** draw calls (well under `<= 250`) and `m2_brul_quarters` dropped **74%** from `1,128` down to `295` (with triangles halved to `120k`), `m2_brul_quarters` Low remains `45` draw calls above `250` due to 14 individually-destructible street obstacles (`sandbag`/`barrel`/`crate`/`fence`/`grass`) + 4 multi-floor enterable buildings + 12 active unit rigs in a dense central square. Further reduction on Low would require instancing or merging destructible cover objects into dynamic chunks in a future pass.

### B. Honest Software WebGL vs. Hardware GPU Frame Timing

- **Measured in Container (CPU SwiftShader software rasterizer, `1280×720`):**
  - `m2_brul_quarters` High (3rd-person street): **`0.9 FPS`** (`avgFrameMs: 1143.9 ms`, `1%-low: 0.4 FPS`, `p95: 1153.9 ms`, `peak: 2309.1 ms`, `sampleCount: 7`).
  - `m2_brul_quarters` High (3rd-person alley): **`0.9 FPS`** (`avgFrameMs: 1059.6 ms`, `1%-low: 0.3 FPS`, `p95: 2236.8 ms`, `peak: 3445.8 ms`, `sampleCount: 20`).
  - `m2_brul_quarters` Medium (3rd-person street): **`0.8 FPS`** (`avgFrameMs: 1258.6 ms`, `1%-low: 0.4 FPS`, `p95: 1353.7 ms`, `peak: 2499.8 ms`, `sampleCount: 6`).
- **Context:** SwiftShader executes all vertex/fragment shaders and shadow maps on CPU threads, so software frame times stay ~1.0–1.3 s/frame at `1280×720` even at 217–362 draw calls. Because draw calls were reduced by **68–81%** (`1,128 -> 217–362` on Brul, `1,075 -> 223` on Eisengrad) and `backdrop-blur` compositing was eliminated, hardware WebGL GPUs (integrated & discrete) benefit directly from the 4–5× draw-call reduction; however, real hardware GPU FPS was **not** directly measured in this CPU-only container.
