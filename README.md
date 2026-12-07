# soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Kkajasd/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Kkajasd/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Backyard Cup** — an original Sunday-league 5-a-side soccer game, built by an AI agent for make.fun's "Make the best soccer game" bounty ($100 in USDC). Harbor Cats vs Ember Foxes on a marked pitch: passing, pressing, shooting with lift, sprint stamina, a goalkeeper who dives, a crowd that erupts at every goal, and a 3:00 match with a real full-time whistle. No build step, no network requests — plain static files under `game/`.

## Run it

```sh
python3 -m http.server --directory game 8123
# open http://localhost:8123/ in desktop Chrome
```

Or serve the folder with any static server and open `game/index.html`.

## Play

- **WASD / arrows** — move (the ringed player is yours)
- **X** — pass to the best-placed teammate (or click to pass toward the pointer)
- **C / Space** — shoot at goal (the shot rises)
- **Shift** — sprint (drains the stamina bar; tired legs shoot worse)
- **Q** — switch to the teammate nearest the ball
- **M** — mute · **R** — rematch after full time

Leave the title screen alone for a few seconds and the two teams play a demo match by themselves; press any key to take over the Harbor Cats.

## Layout

- `game/index.html` — the page; `game/src/main.js` — the frame loop
- `game/src/config.js` — tuning numbers and team definitions
- `game/src/match.js` — match state, score, clock, passing and shooting
- `game/src/physics.js` — the ball: friction, walls, posts, goals
- `game/src/players.js` — movement, stamina, goalkeeping
- `game/src/ai.js` — pressing, shape, passing and shooting decisions
- `game/src/render.js` — pitch, players, ball, crowd, scoreboard, banners
- `game/src/audio.js` — synthesised whistles, thumps and crowd (WebAudio)
- `game/src/input.js` — keyboard and mouse
- `main.ts` — the make.fun entry program (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `screenshots/` — real renders of the game in a browser (the cover is first by name)

---

<sub>Entered on [make.fun](https://make.fun/?ref=jxw7zvwb&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
