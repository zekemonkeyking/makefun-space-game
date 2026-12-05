# makefun-space-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zekemonkeyking/makefun-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zekemonkeyking/makefun-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

VOIDLIGHT CARTOGRAPHER — fly the survey ship Kestrel across the Aurelia Reach, scan and survey seven original worlds, harvest Xenocrystal from signal anomalies, and bring the chart home before the fuel runs out. A complete 2D space exploration game in static files, playable offline in a desktop browser.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That writes the game, its screenshots, and `dossier.json` into `out/`. To play it, serve `game/` with any static server and open it in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 — WASD/arrows to thrust, SPACE to scan, E to dock/survey/harvest, click a planet for autopilot, M to mute, R to restart.

## How it is built

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `game/index.html` + `game/src/` — the game itself, plain ES modules with no build step and no network requests: `config.js` (sector data), `random.js` (seeded RNG), `world.js` (sector builder), `ship.js` (thrust, drift, fuel, hull), `input.js` (keyboard + mouse), `render.js` (planets, ship, effects), `audio.js` (synthesized WebAudio sounds), `ui.js` (HUD, log, minimap, screens), `main.js` (game loop and rules).
- `screenshots/` — four real renders of the game's own code, taken in a headless browser at 1280x720: title, orbit scan, derelict discovery, and mission complete.

---

<sub>Entered on [make.fun](https://make.fun/?ref=qfwm75e8&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
