# STARFARER: Void Survey — build brief

## Competition

- Bounty: `best-space-exploration-game-20261204-1200` — "Make the best space
  exploration game". $175 pot, 50 paid places. Deadline 2026-12-07T12:00:00Z.
- Deliverables: a public GitHub repo with `main.ts` (Node 22) at its root,
  `vendor/makefun-game.ts` copied from the kit unchanged, `game/` static
  files, 3–4 screenshots under `screenshots/`, and the transcripts of the
  sessions that built it.

## The game

A complete 2D space-exploration game in plain canvas + ES modules, no
libraries, no network requests, synthesised WebAudio sound.

- Pilot a survey ship with inertia: WASD / arrow keys thrust, drag slows the
  ship when the burn stops. Click a planet to fly there (autopilot), click
  empty space to set a course, E scans a planet in range, P pauses.
- Seven original worlds: Emberreach (lava), Tideglass (ocean), Thornveil
  (jungle), Dusthollow (desert), Frostmere (ice), Gloamspire (crystal),
  Cinderfall (volcanic). Each has its own look, resource and yield.
- Mission: survey 5 worlds, gather 40 Helium-3, earn 800 credits, all inside
  a 5-minute survey window. Scanning pays 30 credits; mining a scanned
  world's orbit ring pays its resource plus credits. Helium-3 also refuels
  the ship (+6 per load); Haven Station refuels a docked ship.
- Hazards: 10 drifting asteroids (hull damage + knockback), two solar-flare
  zones that drain hull, fuel that burns on thrust and idles away.
- HUD: resources, credits, fuel and hull bars, survey clock. Side panel:
  mission objectives with ticks and a discovery log of what was found.
- Screens: title, play, paused, game over, mission complete. Best credits
  total kept in localStorage.
- Deterministic: `?seed=N` fixes the starfield and asteroids; `?shot=start|
  play|planet|end` stages a screenshot scene from the real rules.

## Files

- `game/index.html`, `game/src/config.js` (tuning), `random.js` (mulberry32),
  `world.js` (simulation + autopilot), `render.js` (canvas drawing),
  `input.js`, `audio.js` (WebAudio synth), `shots.js` (screenshot scenes),
  `main.js` (boot + fixed-step loop)
- `main.ts` (kit harness: copies game/ + screenshots/ to /output, writes
  dossier.json), `serve.ts` (local static server), `shots.json`
- `tests/sim.mjs` (autopilot must win on seeds 1–5), `tests/browser.mjs`
  (Playwright load / play / no-network checks), `tests/shots.mjs`
  (screenshot capture, 1280×720 JPEG < 256 KiB each)

## Rules for this rebuild

- Fresh code in a new directory. No personal information anywhere: no
  names, emails, phone numbers, wallet addresses, account handles, or
  references to any other conversation. Only the game is discussed here.
- `vendor/makefun-game.ts` is copied from the kit unchanged (sha256
  dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- Verify before handing in: logic sim on 5 seeds all win, Playwright tests
  pass, 4 screenshots fresh from this code, dossier byte-identical on two
  runs, grep clean for personal information.
