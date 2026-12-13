# pendulum-tower-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/viixixciv/pendulum-tower-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/viixixciv/pendulum-tower-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Pendulum Tower** — a clockwork gravity maze. Eight seeded floors of brass
walls and turning gears: walk with arrow keys, WASD, or a click, then press
**Q / E** to rotate gravity and slide until a wall catches you. The teal
fall line and landing ring show the exact drop first, Q / E rings preview
both rotations, and **Space** drops along the gravity you already set — a
long shaft for one turn, if no pendulum is biting on it. A coral thread
marks the route you really took, brass counterweight cages are lifts —
either cage of a letter carries you to its mate, and a fall line that
crosses a cage ends there — and clicking any cell walks the shortest
route to it, every move and pendulum tick counted. Take the golden key-cog, ring the bell
door, collect cogs off the shortest route, and mind the pendulums — they
bite every third tick. The maze owns 86% of the frame — a slim instrument strip, named YOU / KEY / EXIT markers, and a thick coral route readable at thumbnail size. The tower map fills as you walk; every run is timed,
every move and gravity turn counted against par, with hints (+10s), undo,
pause, and synthesized clockwork sound. Fully
offline: static files under `game/`, no network, no assets, all art and audio
drawn and synthesized in code.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in / verify the dossier exactly as the grader builds it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` + `game/styles.css` — the page, HUD, tower map panel
- `game/src/maze.js` — seeded maze generation, BFS paths, floor plans
- `game/src/render.js` — canvas art: clock face, brass walls, gears, keeper
- `game/src/audio.js` — WebAudio clockwork synth, no audio files
- `game/src/main.js` — state, input, gravity slides, pendulums, scoring
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game (cover first)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
