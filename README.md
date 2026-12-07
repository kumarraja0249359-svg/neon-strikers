# Neon Strikers — Mini Soccer

A complete, original 2-minute soccer game for the make.fun bounty
"Make the best soccer game" (`best-soccer-game-20261207-1600`).

## Play

Open `game/index.html` in a desktop browser (Chrome), or run:

```
node main.ts
# then open http://localhost:8080/
```

- **Move:** WASD or Arrow keys (the blue player nearest the ball is controlled)
- **Shoot:** Space (kicks the ball toward the rivals' goal)
- **Sprint:** Shift
- **Pass:** Click anywhere (passes to the teammate in that direction)

## What's in the game

- A striped pitch with halfway line, centre circle, penalty boxes and two goals
- Two teams of 4 (goalkeeper + 3 outfield) — you in blue, AI rivals in red
- Ball physics: friction, wall bounces, player collisions, goal detection
- AI rivals that chase the ball, shoot, and a goalkeeper that tracks the ball
- Scoreboard and a 2:00 match clock; the match ends at the final whistle
- Goal flash messages and WebAudio kick / goal / whistle sounds (no audio files)
- Full-time panel with the final score and a Play Again button

## Files

- `main.ts` — Node 22 static server for the game (no dependencies)
- `game/index.html` — page, scoreboard, clock and overlay
- `game/game.js` — the whole game: rendering, physics, AI, input, timer
- `vendor/makefun-game.ts` — copied unchanged from the competition kit
- `screenshots/` — real renders of the game

## License

MIT — see `LICENSE`.
