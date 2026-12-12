<h1 align="center">Chronicles of Ardenna<br><em>Steel &amp; Watercolor</em></h1>

<p align="center"><strong>English</strong> · <a href="docs/README.uk.md">Українська</a> · <a href="docs/README.ru.md">Русский</a></p>

![The 7th Squad overlooking the valley and its stone viaduct](src/assets/images/title_bg_1796548939306.jpg)

<p align="center"><strong>A turn-based tactical RPG by <a href="https://github.com/Santolege">Santolege</a></strong><br>In development · Desktop browser · Single player</p>

**Valdoria, 1936.** Viktor Arden used to teach cartography. Now he commands the 7th Squad, and the streets of Brul are the first lines on his campaign map.

Choose a squad member on the map, step into a third-person view and decide how far to move. A shortcut across the square may save action points. A detour through the alleys can bring you to the same objective under cover. Press **M** to see how the two routes connect.

[Run locally](#run-locally) · [Controls](#controls) · [Development notes](#development-notes) · [Report a problem](https://github.com/Santolege/Chronicles-of-Ardenna/issues/new/choose)

## One city, two perspectives

| Street level | Tactical map |
| :---: | :---: |
| [![Viktor on the avenue in Brul](docs/images/brul.jpg)](docs/images/brul.jpg) | [![Brul district map with the town hall and market square](docs/images/map.jpg)](docs/images/map.jpg) |

*Chapter II, Brul. Select either screenshot to see the full game view.*

## The campaign

- **12 story missions** take the squad from a river crossing through the capital and onto the decks of a dreadnought and an airship. Illustrated briefings introduce each operation.
- **Squad progression** continues between missions. Spend experience, develop headquarters and customize the squad’s tank.
- **Sector 7** is a standalone tank mission in Schwarzwald. Choose it from the title screen to play outside the campaign.
- **Four difficulty settings** range from Story to Expert. Switch between English, Ukrainian and Russian in the game.

## Run locally

Use Node.js 24 and npm with a WebGL 2 browser. From a terminal, run

```sh
git clone https://github.com/Santolege/Chronicles-of-Ardenna.git
cd Chronicles-of-Ardenna
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000) or the local URL printed by Vite. Choose **Start Campaign** for the story or **Tank Mission: Sector 7** for a standalone battle.

**Saves stay in the current browser profile and site.** The five manual slots and quick save are separate. Changing the host or port opens a different set of saves. Clearing site data removes them.

## Controls

| Input | In battle |
| --- | --- |
| Left click or **1–6** | Select a squad member in command mode |
| **W A S D** | Move the active unit |
| **M** | Open or close the tactical map |
| **V** | Cycle through third-person, overview and free cameras |
| **Space** | Enter targeting mode, then confirm the action |
| **Tab** | Cancel targeting or return to command mode |
| **F5** / **F9** | Quick save / quick load |
| **Esc** / **N** | Pause / toggle audio |

## Development notes

The game uses TypeScript, React, Three.js and Vite. The [mission layouts](src/game/maps), [turn logic](src/game/engine.ts) and [3D scene](src/components/TacticalScene3D.tsx) are separate parts of the project.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check TypeScript types |
| `node --import tsx --test src/game/engine.test.ts` | Run the game tests |
| `npm run build` | Build the game in `dist/` |
| `npm run preview` | Serve the local production build |

[Level design](LEVEL_DESIGN_REPORT.md) · [Camera](CAMERA_REPORT.md) · [Tactical map](TACTICAL_MAP_REPORT.md) · [Map validation](MAP_VALIDATION_REPORT_V3.md)

## Feedback

[Open an issue](https://github.com/Santolege/Chronicles-of-Ardenna/issues/new/choose) in English, Ukrainian or Russian. For a movement problem, include the chapter, turn, unit and a map screenshot showing the start and destination. For balance feedback, include the difficulty and squad progression.
