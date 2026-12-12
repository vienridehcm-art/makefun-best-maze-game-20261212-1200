# makefun-best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/vienridehcm-art/makefun-best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/vienridehcm-art/makefun-best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Atlas** — a complete original maze game: carry a lantern through **36 named mazes in 6 realms** (Emberwood, Sunken Chapel, Thornwild, Clockvault, Frostcrypt, Starspire), watch the **map fill in as you walk**, and reach the golden EXIT gate before your hearts run out. Every run is **timed and step-counted** against a par, and each maze awards up to **3 stars** (finish · under par · every gem) — **108 stars** in the campaign, plus **24 feats**.

Nine tools change your route: **brass keys & locked doors, lantern & oil, breadcrumb thread, pickaxe** (break a wall, make your own shortcut), **portal pairs, lever & iron gate, compass hints, swift boots** and an **aegis shield**. Six foes and traps punish the wrong corridor: **patrol sentinels, chaser wraiths, spike traps, crumbling floors, fog wisps** that dim your lantern, and **arrow turrets**. Collect gems, keys, oil, hearts and charges along the way.

Four modes: **Campaign** (36 mazes), **Endless Depths** (a fresh, meaner maze every depth), **Time Trial** (beat the par clock) and the **Daily Maze** (one great maze seeded by the date). All art is drawn in code on canvas and all sound is WebAudio oscillators — no files, no network, no libraries.

Competition page: https://make.fun/c/best-maze-game-20261212-1200

## Run it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome and pick a mode
```

## How to play

- **Move:** WASD or arrow keys (hold to keep walking), or click a corridor and the keeper pathfinds there
- **Pickaxe:** F (or click an adjacent wall) — break through and make a shortcut (never past a locked door: portals, gates and pickaxe breaks all stay on one side of it)
- **Compass:** Q — glow the next steps toward the key or the gate
- **Pause:** P or Esc · **Restart:** R · **Atlas:** L · **Help:** H · **Mute:** M
- Locked doors need their matching key; portals swap you across the maze; levers swing iron gates
- **Atlas:** L — click a maze, or type its number (1–36) and press Enter
- Stars: 1 for finishing, +1 under par (steps AND time, both shown on the win panel), +1 for every gem — 108 to earn

## Source layout

- `game/src/config.js` — the catalogue: 6 realms, 36 named mazes, 9 tools, 6 foes, 4 modes, 24 feats
- `game/src/maze.js` — seeded maze carving, braiding, and provably-solvable key/door placement
- `game/src/world.js` — run state, stepping, tools, foes, scoring, stars and feats
- `game/src/render.js` — maze board, lantern fog, filling minimap, HUD and every screen
- `game/src/input.js` — keyboard and mouse (walk, click-to-move, click-a-wall pickaxe, buttons)
- `game/src/sounds.js` — WebAudio oscillator sound effects
- `game/src/shots.js` / `game/src/selftest.js` — screenshot setups and the handler-driven self-test (`?selftest=1`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=vckb6aay&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
