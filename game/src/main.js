// STARFARER: Void Survey — boot and the one loop: input is read every frame,
// the world advances in fixed 1/60 s steps (several in a slow frame, none in a
// fast one), and the renderer paints what is there. The game moves between five
// screens: title, play, paused, game over and mission complete.
//
// ?seed=N fixes the starfield, asteroids and yields. ?shot=start|play|planet|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_COLLECT, EVENT_FUEL_LOW, EVENT_HIT, EVENT_OVER, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best total then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { hoverPlanet: null });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each find.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Survey five worlds, gather Helium-3, earn credits.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WON : SCREEN_OVER;
    if (world.state.resources.credits > best) {
      best = world.state.resources.credits;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.lose();
    announce(won
      ? `Mission complete. ${world.state.resources.credits} credits.`
      : `Expedition over. ${world.state.endReason}`);
  }

  function handleEvents(events) {
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_COLLECT) audio.collect();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_FUEL_LOW) audio.alarm();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  /** One fixed step of a running game: clicks, keys, autopilot, then the world. */
  function stepGame() {
    const click = input.takeClick();
    if (click && screen === SCREEN_PLAY) {
      const planet = world.state.planets.find((p) => Math.hypot(click.x - p.x, click.y - p.y) < p.radius + 14);
      if (planet) {
        world.state.target = { x: planet.x, y: planet.y, planetId: planet.id };
        if (!world.startScan(planet)) {
          announce(`${planet.name}: fly closer to scan, or into its ring to mine.`);
        }
      } else if (click.x < 1000) {
        world.state.target = { x: click.x, y: click.y };
      }
    }
    // Keyboard thrust wins over the autopilot; letting go hands the wheel back.
    const keys = input.thrust();
    let thrust = keys;
    if (keys.x === 0 && keys.y === 0 && world.state.target) {
      // Click target: steer for the point itself, scanning its planet on arrival.
      const target = world.state.target;
      const arrived = Math.hypot(target.x - world.state.ship.x, target.y - world.state.ship.y) < 30
        && Math.hypot(world.state.ship.vx, world.state.ship.vy) < 30;
      if (arrived) {
        world.state.target = null;
        thrust = { x: 0, y: 0 };
        if (target.planetId) {
          const p = world.planetById(target.planetId);
          if (p && !p.scanned) world.startScan(p);
        }
      } else {
        const steer = world.steerTo(target.x, target.y, 270);
        thrust = { x: steer.x, y: steer.y };
      }
    } else if (keys.x !== 0 || keys.y !== 0) {
      world.state.target = null;
    }
    audio.thrust(world.state.ship.thrusting);
    const events = world.step(STEP, thrust, false);
    handleEvents(events);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WON)) {
      startGame();
    } else if (actions & ACTION_SCAN && screen === SCREEN_PLAY) {
      const near = world.state.planets
        .filter((p) => !p.scanned)
        .sort((a, b) => Math.hypot(world.state.ship.x - a.x, world.state.ship.y - a.y)
          - Math.hypot(world.state.ship.x - b.x, world.state.ship.y - b.y))[0];
      if (near && world.startScan(near)) announce(`Scanning ${near.name}…`);
      else announce('No unscanned world in range. Fly closer.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function hoverPlanet() {
    if (!input.mouse.inside) return null;
    const m = input.mouse;
    if (m.x > 1000) return null;
    const p = world.state.planets.find((pl) => Math.hypot(m.x - pl.x, m.y - pl.y) < pl.radius + 10);
    return p ? p.id : null;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, true);
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        stepGame();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { hoverPlanet: hoverPlanet() });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(false);
      announce('Paused.');
    }
  });

  announce('Starfarer: Void Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
