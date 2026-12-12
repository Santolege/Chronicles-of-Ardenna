# Third-Person Camera Report — Stage 3

**Project:** *Chronicles of Ardenna: Steel & Watercolor*  
**Core Files:** `src/game/three/cameraController.ts`, `src/components/TacticalScene3D.tsx`, `src/components/BattleHUD.tsx`

---

## 1. Framing Targets & Live Chromium Verification

The Stage 3 third-person action camera was recalibrated to human scale (`H = 2.20 m`, default `FOV = 48°`, shoulder offset `+0.24 m`) and verified both mathematically in automated test `S3.2` and live inside headless Chromium via `window.__ARDENNA_CAM__` (`measureUnitScreenFraming`):

| Unit Profile | Viewport / Aspect | Target Height % | Measured Height % | Target Head From Top % | Measured Head % | Feet % | Distance (`m`) | Status |
|---|---|---:|---:|---:|---:|---:|---:|---|
| Infantry (`p_viktor`, `m2_brul_quarters`) | `1280 × 720` (16:9) | `50–60%` | **`51.7%`** | `40–48%` | **`43.1%`** | `94.8%` | `4.79 m` | PASS |
| Infantry (`p_viktor`, `m2_brul_quarters`) | `1440 × 900` (16:10) | `50–60%` | **`51.7%`** | `40–48%` | **`43.1%`** | `94.8%` | `4.79 m` | PASS |
| Infantry (`p_viktor`, `m2_brul_quarters`) | `1680 × 720` (21:9) | `50–60%` | **`51.7%`** | `40–48%` | **`43.1%`** | `94.8%` | `4.79 m` | PASS |
| Infantry (`p_viktor`, `m10_eisengrad_capital`) | `1280 × 720` (16:9) | `50–60%` | **`51.7%`** | `40–48%` | **`43.1%`** | `94.8%` | `4.79 m` | PASS |
| Tank (`p_edelweiss`, `m2_brul_quarters`) | `1280 × 720` (16:9) | `35–50%` | **`37.8%`** | Clear road ahead | `51.6%` | `89.5%` | `8.47 m` | PASS |
| Tank (`p_edelweiss`, `sp_schwarzwald_tanks`) | `1280 × 720` (16:9) | `35–50%` | **`37.8%`** | Clear valley ahead | `51.6%` | `89.5%` | `8.47 m` | PASS |

All measurements maintain full vertical framing stability across 16:9, 16:10, and 21:9 because Three.js `PerspectiveCamera` locks vertical FOV while expanding horizontal peripheral street architecture naturally on ultrawide monitors.

---

## 2. Multi-Ray Whisker Wall Collision Avoidance

`resolveCameraWallCollision` (`src/game/three/cameraController.ts`) replaces hard single-ray camera snapping with a **5-ray spherical whisker bundle** (center + left, right, up, slight-down offsets of `0.42 m` infantry / `0.65 m` tank) cast from the unit's upper-chest anchor toward the desired camera position:

- **Fast pull-in on obstruction:** Exponential damping (`lambda = 18`) pulls the camera cleanly inside narrow alleys (`50–77 px` wide) with a `0.52 m` (`0.72 m` tank) masonry clearance pad so the near clipping plane never intersects facades.
- **Smooth release on exit:** Exponential damping (`lambda = 5.5`) eases the camera back out when stepping into boulevards and plazas.
- **Automated coverage:** Verified in unit test `S3.3` (contracts cleanly in front of a blocking masonry wall and smoothly restores `> 0.96` fraction once unobstructed).

---

## 3. User-Configurable Camera Settings (8 Live Controls)

Accessible directly from the Battle HUD settings popover (localized in **RU / EN / UK**) and persisted via `localStorage` (`ardenna_camera_settings_v3`) with full clamping (`clampCameraSettings`) and a one-click **Reset** button:

1. **Distance** (`distanceScale`: `0.70×` – `1.45×`, default `1.00×`)
2. **Height** (`heightOffset`: `-0.60 m` – `+1.00 m`, default `+0.00 m`)
3. **Field of View (FOV)** (`fov`: `42°` – `62°`, default `48°`)
4. **Turn Sensitivity** (`rotationSensitivity`: `0.40×` – `2.00×`, default `1.00×`)
5. **Follow Smoothing** (`followSpeed`: `0.50×` – `1.80×`, default `1.00×`)
6. **Shoulder Offset** (`shoulderOffset`: `-0.60 m` – `+0.90 m`, default `+0.24 m`)
7. **Stride Bob** (`bobIntensity`: `0%` – `150%`, default `45%`)
8. **Auto-Return Behind** (`autoReturnBehindUnit`: `ON / OFF`, default `ON`)

Verified live in Chromium (`v3-cam-settings-popover.png`): all 7 sliders + toggle + Reset render crisply without overlapping bottom action bars or WebGL controls.
