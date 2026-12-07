// The screenshot scenes behind ?shot=start|play|planet|end. Each one plays the
// real rules forward from a fresh world, steered by the world's own autopilot,
// so every frame is what a real expedition looks like and the same seed always
// gives the same frame. The end scene holds the survey clock open while the
// autopilot finishes the mission, so the frame shows a real victory screen.
import { COLLECT, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 55;
const END_LIMIT_SECONDS = 900;

/** Advance the world `seconds` of autopilot flight; stop early on a win or loss. */
function fly(world, seconds) {
  const state = world.state;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = world.step(STEP, world.autopilot(), false);
    if (state.status === 'won' || state.status === 'over') break;
    void events;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best credits total to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'planet') {
    // Fly straight to Thornveil, scan it, and hold its orbit ring while the
    // cargo loads — steering manually, so no other world's scan starts first.
    const target = world.planetById('thornveil');
    for (let i = 0; i < 240 / STEP; i += 1) {
      const sx = state.ship.x;
      const sy = state.ship.y;
      const dd = Math.hypot(sx - target.x, sy - target.y) || 1;
      const ring = target.radius + COLLECT.orbit;
      const px = target.x + ((sx - target.x) / dd) * ring;
      const py = target.y + ((sy - target.y) / dd) * ring;
      const atRing = Math.hypot(sx - px, sy - py) < 24
        && Math.hypot(state.ship.vx, state.ship.vy) < 40;
      let thrust = { x: 0, y: 0 };
      if (!atRing) thrust = world.steerTo(px, py, 240);
      else if (!target.scanned) world.startScan(target);
      const events = world.step(STEP, thrust, false);
      if (target.scanned && target.collectProgress > 0.5 && !state.scan) break;
      if (state.status === 'over' || state.status === 'won') break;
      void events;
    }
    return { screen: SCREEN_PLAY, best: state.resources.credits };
  }
  if (name === 'end') {
    // Play the whole mission out; the clock is held open so the autopilot can
    // finish what a careful player finishes inside the window.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (state.timeLeft < 60) state.timeLeft = 60;
      const events = world.step(STEP, world.autopilot(), false);
      if (state.status === 'won' || state.status === 'over') break;
      void events;
    }
    const won = state.status === 'won';
    return { screen: won ? SCREEN_WON : SCREEN_OVER, best: state.resources.credits };
  }
  if (name === 'play') {
    // A mid-expedition frame — two worlds surveyed, cargo aboard, log full.
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, world.autopilot(), false);
      if (state.status === 'over' || state.status === 'won') break;
      if (state.surveyed >= 2 && state.collected >= 1 && state.log.length >= 3) break;
      void events;
    }
    return { screen: SCREEN_PLAY, best: state.resources.credits };
  }
  // Title: let the backdrop drift for a few seconds, then show the title panel.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
