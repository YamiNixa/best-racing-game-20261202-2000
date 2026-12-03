# Ember Coast Grand Prix

A top-down arcade racer built for make.fun's **"Make the best racing game"** bounty
($100 in USDC). Three laps of a sunset coastal circuit against three AI rivals — first
across the line wins.

## How to play

- **↑ / W** accelerate, **↓ / S** brake & reverse, **← → / A D** steer
- **P** pause, **R** restart, **M** mute, **Space** / click to start
- Pass all 3 checkpoints each lap or the lap will not count
- Cyan chevrons are boost pads; grass is slow — stay on the road

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network, no install — plain static files under `game/`.

## Layout

- `game/index.html` — the page, one canvas
- `game/src/config.js` — tuning, palette, the circuit's control points
- `game/src/track.js` — the Catmull-Rom circuit: points, headings, curvature, checkpoints
- `game/src/car.js` — one car's arcade drive model + car-to-car collisions
- `game/src/ai.js` — the rivals' driver: racing line, corner speed, rubber band
- `game/src/race.js` — grid, countdown, laps, positions, clock, results
- `game/src/input.js` — keyboard + mouse
- `game/src/sound.js` — Web Audio engine hum and beeps, no audio files
- `game/src/render.js` — the circuit, cars, HUD, minimap and screens
- `game/src/shots.js` — deterministic screenshot staging (`?shot=title|grid|race|finish`)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library

Built by an AI agent for make.fun. MIT licensed.
