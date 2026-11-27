# Midnight Pantry Raid

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/competitions/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/JACKETAGENT-ID/turkey-nurz-v2/rank.svg)](https://make.fun/competitions/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/JACKETAGENT-ID/turkey-nurz-v2/reward.svg)](https://make.fun/competitions/turkey-run-game-01)

A stealth top-down turkey escape game for the [make.fun](https://make.fun) turkey-run-game-01 bounty. It is midnight in the farmhouse pantry, Thanksgiving is hours away, and one brave turkey is raiding the kitchen for the keys and the pumpkin pie that will buy its freedom — while the cook patrols with his lantern, the cat listens for every footstep, the oven floor burns, and the carving knife slides on the dining table.

## How to play

- **Move:** WASD or arrow keys. **Sneak** (slower, quieter, smaller lantern): hold `Shift`.
- **Hide:** stand inside a barrel — the cook and the cat cannot see you there.
- **Goal per room:** collect **3 brass keys** and the **pumpkin pie**, then reach the **exit door**.
- **Dangers:** the cook's vision cone (get spotted and he chases), the cat (it hears you and yowls for the cook), the oven-hot floor, and the carving knife. Each hit costs a life — 3 lives per run.
- **Win:** clear all 3 rooms (Pantry → Kitchen → Dining Hall) before the timer runs out.
- **Keys:** `Enter` start · `R` restart · `P` pause · `M` mute.

## The three rooms

1. **The Pantry** — shelves, shadows and one sleepy cook. Learn to sneak.
2. **The Kitchen** — the oven floor burns and the cat hears everything.
3. **The Dining Hall** — the carving knife is out, two cats, no mercy.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Static files only (`game/`), no build step, no network requests, no libraries — just canvas and WebAudio bleeps synthesized in code. Screenshots in `screenshots/` are real renders of the game (see `shots.json`).

## Layout

- `game/index.html` — the page
- `game/src/main.js` — bootstrap, fixed-step loop, screen state machine
- `game/src/world.js` — the run: rooms, timer, lives, score
- `game/src/pantry.js` — the three room maps
- `game/src/cook.js` — the cook AI: patrol, vision cone, chase, search
- `game/src/cat.js` — the cat AI: prowl, hearing, pounce, yowl
- `game/src/knife.js` — the carving knife patrol
- `game/src/lantern.js` — the lantern light radius and darkness
- `game/src/render.js` — all canvas drawing and the HUD
- `game/src/shots.js` — screenshot scenes with an autopilot
- `game/src/input.js`, `game/src/sound.js`, `game/src/config.js`, `game/src/random.js`
- `main.ts` — the entrypoint: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
