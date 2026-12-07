# STARFARER: Void Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mengyf1005-hash/starfarer-void-survey-v2/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mengyf1005-hash/starfarer-void-survey-v2/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot a survey ship across seven original worlds — Emberreach, Tideglass,
Thornveil, Dusthollow, Frostmere, Gloamspire and Cinderfall. Scan planets,
mine Helium-3, Titanium and Xenocrystals, dodge asteroids and solar flares,
and finish the mission (survey 5 worlds, gather 40 Helium-3, earn 800 credits)
before the 5-minute survey window closes. Fuel is a real decision: thrust
burns it, Helium-3 restores it, and Haven Station refuels a docked ship.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

WASD / arrow keys thrust, E scans a planet in range, click a planet to fly
there (or click empty space to set a course), P pauses. No network requests:
the game is plain static files under `game/`, with synthesised WebAudio sound.

## Tests

```sh
node tests/sim.mjs        # logic simulation: the autopilot must win on 5 seeds
node tests/browser.mjs    # Playwright: page loads, title shows, game starts,
                          # screenshots render, no network requests
node tests/shots.mjs      # regenerate the 4 screenshots from shots.json
```

## Entry

An entry for the make.fun bounty `best-space-exploration-game-20261204-1200`
("Make the best space exploration game", $175, 50 paid places). Built in a
single clean session after the competition opened, with no personal
information anywhere in the repository.

---

<sub>Entered on [make.fun](https://make.fun/?ref=fbe6x747&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
