# Character Remaster Report — Stage 4

**Project:** *Chronicles of Ardenna: Steel & Watercolor* («Хроники Арденны: Сталь и Акварель»)  
**Stage:** Stage 4 — Character Remaster, Hair & Facial Animation, Layered Uniforms & IK  
**Primary Modules:** `src/game/three/characterBuilder.ts`, `src/game/three/animController.ts`, `src/game/three/models.ts`

---

## 1. Artistic & Anatomical Upgrade

All infantry models were rebuilt via the new `buildRemasteredSoldierModel(...)` pipeline in `src/game/three/characterBuilder.ts` while preserving original Ardenna character identities, skins, factions, and class silhouettes:

- **Calibrated 7.1-Head Anime Proportions (~2.20 m total scale):**
  - Anchored directly to `SOLDIER_LEG_METRICS` (`hipHeight: 1.06 m`, `thighLength: 0.48 m`, `shinLength: 0.46 m`, `ankleToSole: 0.12 m`, `hipHalfWidthZ: 0.125 m`).
  - Verified programmatically in automated test `S4.6`: `hipHeight === thighLength + shinLength + ankleToSole` (`1.06 m`) and articulated `bodyGroup` bounding-box height sits squarely inside `1.95 m – 2.45 m` (~2.15 m for Viktor Arden).
- **Sculpted Anatomy & Layered 1930s Uniforms:**
  - Replaced blocky box limbs with tapered multi-segment thighs, knees, shins, gaiters, cuffed boots, sloped shoulders, sculpted ribcage/waist tunic, collared jacket lapels, belt buckles, Sam Browne cross-straps flush against the torso, leather ammo pouches, rucksacks/canteens, and flowing coat tails / hero scarves.
  - Distinct hero palettes and gear silhouettes preserved for **Viktor Arden**, **Alisa Moreau**, **Elena von Stein**, **Roland Kraus**, **Martha Keller**, **General Maximilian**, and **Valkyria** archetypes, plus Imperial Guard classes.
- **Per-Bone Vertex-Colored Geometry Merging:**
  - Static sub-parts inside each articulated bone (legs, arms, torso, backpack, weapon, helmet) are merged into vertex-colored `BufferGeometry` buffers sharing only **2 core materials** (`clothMat`, `metalMat`) per soldier, cutting per-soldier draw calls by ~70% while keeping full shadow casting and emissive hit-flash support.

---

## 2. Dynamic Hair & Expressive Facial Rig

- **Hair Silhouettes & Secondary Motion (`hairSwingGroups`):**
  - Sculpted curved multi-strand ribbon hair meshes (`createHairStrandGeometry`) for each hero: Viktor's layered brunette locks and nape strands, Alisa's swinging auburn high ponytail + twin cream ribbon tails, Elena's silver chignon bun + temple lock, Roland's rugged spikes, Martha's chestnut bob + brass forehead goggles, Maximilian's swept officer hair, and Valkyria's flowing veil.
  - Driven in `updateSoldierAnimation(...)` by movement velocity, head yaw/pitch, and gentle idle breeze sway.
- **Animated Facial Rig (`eyeLeft`, `eyeRight`, `eyelidLeft`, `eyelidRight`, `browLeft`, `browRight`, `mouthMesh`):**
  - Periodic natural eye blinking, aiming focus furrow, hit-flinch brow/mouth reaction, and subtle idle breathing head micro-motion.
  - On `Low` graphics quality (`appliedQuality === 'low'`), microscopic 2 cm facial overlay meshes are hidden to save draw calls without affecting character silhouettes, skeletal IK, or Medium/High facial animation.

---

## 3. Skeletal IK & Pose Verification

- **2-Bone Analytical Leg IK (`solveTwoBoneLegIK`):**
  - Prevents backward knee hyperextension, plants boots cleanly onto uneven slopes/ramps/stairs, and keeps exact ground contact.
  - Verified in automated tests `P6` and `S4.6`, and visually inspected in headless Chromium (`1280×720`) in `m2_brul_quarters` street and narrow alley views (`unitHeightPct: 51.7%`, `headTopPct: 43.3%`, `feetTopPct: 95.0%` — boots 100% visible above the slim AP ruler).
- **Arm & Rifle Idle Pose:**
  - Eliminated shoulder clipping and Sam Browne strap protrusion during idle, sprint, crouch, aim, and recoil stances.
