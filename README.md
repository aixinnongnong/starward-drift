# starward-drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/aixinnongnong/starward-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/aixinnongnong/starward-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starward Drift is a space exploration game that plays offline in a desktop browser from its own static files. You fly the survey ship Kestrel across a procedurally dealt star chart of 14 worlds — terran, ocean, desert, ice, volcanic, gas giant and barren — burning fuel to thrust and drift, scanning each world to log what it holds: precursor artifacts, signs of life, star-chart data, mineral veins, frozen fuel caches, radiation hazards and quiet dust. Fuel and hull are finite, unmarked rocks drift between the worlds, and the expedition ends when the chart is fully read, the hull gives out, or the tanks run dry over empty space. The HUD shows fuel and hull gauges, the score, a star-chart minimap and the expedition log; sounds are synthesized in WebAudio, so the game needs no assets and no network.

Fly with the keyboard (A/D steer, W burn, S brake, E scan, P pause) or hold the mouse to steer and burn toward the pointer.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Any static file server pointed at `game/` works the same way. `node main.ts` is the entry's hand-in program: it copies `game/` and `screenshots/` to the output directory and writes the dossier (`MAKEFUN_OUTPUT_DIR=out node main.ts` outside the grader).

---

<sub>Entered on [make.fun](https://make.fun/?ref=xhh2wh2q&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
