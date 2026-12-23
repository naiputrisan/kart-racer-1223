# kart-racer-1223

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/naiputrisan/kart-racer-1223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/naiputrisan/kart-racer-1223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Sambal Circuit** — an original island kart racer in the browser. Eight karts
on a grid, three laps around a volcano, item boxes that roll comeback tools
for whoever is behind (chili boosts, a homing spinning top, coconut bombs, a
bubble shield), drift mini-turbos, a dirt shortcut that is only worth it with
boost, live standings, a minimap and synthesized engine + marimba audio. No
libraries, no network requests: every pixel is canvas code under `game/`.

Controls: WASD / arrows drive, SHIFT drifts (hold through a bend, release for
the mini-turbo), SPACE or click uses the item, the mouse steers, M mutes,
R restarts. Screenshot staging lives at `?demo=grid|race|item|finish`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand-in check (writes `game/`, `screenshots/` and `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
