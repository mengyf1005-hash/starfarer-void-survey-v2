# STARFARER: Void Survey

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
