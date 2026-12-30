# Granite & Glass — Championship Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/shincanx/granite-glass-curling-j8r2/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/shincanx/granite-glass-curling-j8r2/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete broadcast-style curling match built for the [make.fun best curling game bounty](https://make.fun/bounty/best-curling-game-20261228-2125): eight ends against an AI skip on a teal-and-amber arena sheet, seen from above with the house, guards, brush trails, hammer and live scorebug.

## How to play

Serve the folder and open the game (no build step, no network):

```sh
node serve.ts   # then open http://localhost:8080
```

- **Aim** — move the mouse to place the skip's broom; the dashed line previews the curl.
- **Turn** — `A` in-turn (curls right), `D` out-turn (curls left). Curl bites hardest as the stone slows.
- **Weight** — hold `SPACE` or the mouse to charge through guard / draw / normal / takeout / peel, release to deliver.
- **Sweep** — while your stone slides, move the mouse fast. Sweeping carries the stone farther and holds its line, but stamina fades.
- **Pause** `P`, **help** `H`, **mute** `M`, **restart** `R`. AI difficulty: Club / Pro / World.

## The match

Eight ends, eight stones per team per end, hammer to the team that did not score (blank ends keep the hammer). Free-guard zone for the first five stones, hog-line rule, closest stone to the button scores. The Amber skip calls guards, draws, freezes, takeouts and peels from the actual house situation, with human error by difficulty. Shot-call card, commentary ticker, shot history, generated WebAudio granite/brush/crowd sound.

## Layout

- `game/index.html` + `game/css/arena.css` — broadcast arena shell
- `game/js/stone-physics.js` — friction, late-biting curl, elastic collisions, sweeping
- `game/js/ai-skip.js` — the Amber skip's shot selection
- `game/js/match-state.js` — ends, hammer, scoring, free-guard zone
- `game/js/render-sheet.js` — sheet, house, stones, brush trail, sweepers
- `game/js/commentary.js`, `game/js/arena-audio.js`, `game/js/player-controls.js`
- `game/js/championship-match.js` — match orchestration and staged `?shot=` scenes
- `main.ts` — copies `game/` + `screenshots/` to the output dir and writes `dossier.json`

MIT licensed.
