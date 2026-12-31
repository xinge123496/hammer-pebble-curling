# Hammer & Pebble Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/xinge123496/hammer-pebble-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/xinge123496/hammer-pebble-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original, offline 2D curling game for desktop browsers. Play Red against an AI-controlled Yellow team over four ends, with four stones per team in each end; master weight, curl, sweeping, guards and take-outs to win.

![Match in progress](screenshots/1-play.png)

## Run it

Requires Node.js 22.18 or later and a desktop browser. From the repository root, run:

```sh
node serve.ts
```

Open <http://localhost:8080>. No package installation or internet connection is required after obtaining the files.

| Control | Action |
| --- | --- |
| Mouse movement | Aim your stone |
| Mouse wheel or ↑ / ↓ | Adjust weight |
| Q or T | Switch curl direction |
| Space or Enter | Start, deliver, advance to the next end, or restart |
| Hold Space or the mouse button | Sweep a moving stone further and straighter |
| P or Esc | Pause or resume |

The closest stone to the button determines which team scores; additional stones closer than the opponent's best score additional points. The game tracks the hammer, score and end.

## Screenshots

[Title screen](screenshots/2-start.png) · [Gameplay](screenshots/1-play.png) · [End scoring](screenshots/3-end.png)

## Build the dossier

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The output contains the static game, screenshots and the make.fun dossier. The game uses native JavaScript ES modules and Canvas, with a 60 Hz fixed-step simulation, stone collisions, and no external runtime dependencies.

Licensed under [MIT](LICENSE).

---

<sub>Made for [make.fun](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
