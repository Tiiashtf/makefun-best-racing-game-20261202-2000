# makefun-best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Tiiashtf/makefun-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Tiiashtf/makefun-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Sunset Ridge Grand Prix — a top-down arcade racing game built for make.fun's "Make the best racing game" bounty, $100 in USDC. Race 3 laps of the Crescent Ridge Circuit against three rivals (Comet, Bolt and Nova): brake early for the Turn 1 hairpin, drift the twin esses, and mind the grass — it is slow out there. Original track, cars, art and sounds; nothing copied from another game.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: `game/` is plain static files.

## Play

- **Arrows / WASD** — accelerate, brake, steer
- **Space** — drift (handbrake)
- **Mouse** — hold anywhere to throttle, drag left / right to steer; click the on-screen buttons
- **P** pause · **M** mute · **R** restart · **Enter** start

The HUD shows the lap counter, your position, race and lap times, a live speed readout in km/h and a minimap. Cross the checkered line after 3 laps to see the results table with everyone's total and best lap times. Engine, skid and countdown sounds are synthesised in the browser with WebAudio — no audio files.

## Files

- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (track geometry, car physics, rival AI, rendering, audio, input, race state, screenshot scenes)
- `screenshots/` — 4 real renders of the game's own code (cover, hairpin drift, esses battle, results)
- `main.ts` — the entry program (Node 22): copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — tiny static server for local play
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=antiah-01&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
