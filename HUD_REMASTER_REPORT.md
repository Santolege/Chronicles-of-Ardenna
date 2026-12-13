# HUD Remaster Report — Stage 4

**Project:** *Chronicles of Ardenna: Steel & Watercolor* («Хроники Арденны: Сталь и Акварель»)  
**Stage:** Stage 4 — Editorial Cream-Parchment & Matte-Gold HUD Remaster  
**Primary Module:** `src/components/BattleHUD.tsx`

---

## 1. Visual Direction & Palette

Redesigned the tactical combat HUD in `src/components/BattleHUD.tsx` to match the warm painterly European watercolor aesthetic of the battlefield:

- **Palette:** Warm cream-parchment cards (`#F6EFE0` / `#EFE5CF`), crisp walnut ink typography (`#231A12`), matte antique brass/gold hairlines (`#B5914D` / `#C9A45A`), Ardenna royal-blue action accents (`#26568A`), and Imperial crimson hostile accents (`#9A2E2B`).
- **Zero `backdrop-blur` / `backdrop-filter` over WebGL:** Eliminated expensive glassmorphism compositing passes over the 3D canvas for cleaner visual sharpness and better frame pacing across both GPU and software WebGL.

---

## 2. 6-Zone Non-Intrusive Layout (Verified at `1280×720`)

Reorganized every HUD widget into six compact perimeter zones so the center of the viewport — and especially the active character's full body and boots — remains completely unobstructed:

1. **Top-Left — Mission & Altitude Card:** Turn/phase indicator, concise objective summary, side-op & secret counters, live altitude readout (`ALT 185m (+2.8m)`), and faction morale bar.
2. **Top-Center — CP Crest & Combat Toast:** Golden hexagonal Command Point pips (`CP 6/6`) with a single slim event banner underneath.
3. **Top-Right — Tactical Utility Strip:** Enemy counter, Briefing, Quick-Save (`F5`), Save Slots, Cheats, Tactical Map (`[M]`), Camera Mode (`3rd-P [V]`), Language switcher (`RU | EN | UK`), Camera Settings, Audio, and Pause.
4. **Bottom-Left — Stance & Quick Controls (Action Mode):** Compact `Standing / Crouching / Prone` selector, `Cover [B]` button, and `[Tab]` Map shortcut.
5. **Bottom-Center — Slim AP Ruler (Action Mode) / Squad Roster Strip (Select Mode):**
   - In 3rd-person Action Mode, replaced the tall legacy bottom console with a **32 px tall slim AP ruler** anchored cleanly at the very bottom edge (`top: 674 px` at `720 p`), leaving Viktor's boots (`feetTopPct: 95.0%`) 100% uncovered.
   - In Select Mode, compact cream-parchment unit cards with HP bars and CP costs sit cleanly beside `Orders` and `End Phase`.
6. **Bottom-Right — Active Soldier Card (Action Mode):** Portrait, name, altitude tier (`ALT 185m (T0)`), HP bar, and primary/secondary weapon buttons (`Aim [Space]`, `Frag Grenade`, ammo counter).

---

## 3. Localization & Accessibility

- Verified full **RU / EN / UK** parity across all HUD strings (`382` UI dictionary keys, `0` Cyrillic leaks in EN).
- Native `<button>` controls with crisp contrast and keyboard shortcuts preserved (`WASD`, `Space`, `M`, `Tab`, `V`, `B`, `F5`, `Esc`).
