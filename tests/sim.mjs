// Logic simulation: the autopilot must win the mission on every seed.
// Runs the real world rules headlessly — no browser, no drawing.
import { createRandom } from '../game/src/random.js';
import { createWorld, EVENT_OVER, EVENT_WIN } from '../game/src/world.js';
import { STEP, SURVEY_SECONDS } from '../game/src/config.js';

const SEEDS = [1, 2, 3, 4, 5];
let failures = 0;

for (const seed of SEEDS) {
  const world = createWorld(createRandom(seed));
  world.reset();
  world.state.status = 'play';
  let steps = 0;
  let events = 0;
  const maxSteps = Math.ceil(SURVEY_SECONDS / STEP);
  while (steps < maxSteps) {
    events = world.step(STEP, world.autopilot(), false);
    steps += 1;
    if (world.state.status === 'won' || world.state.status === 'over') break;
  }
  const s = world.state;
  const elapsed = (steps * STEP).toFixed(1);
  const ok = s.status === 'won';
  if (!ok) failures += 1;
  console.log(
    `seed ${seed}: ${ok ? 'WIN ' : 'FAIL'} status=${s.status} elapsed=${elapsed}s`
      + ` surveyed=${s.surveyed} collected=${s.collected}`
      + ` he3=${s.resources.helium3} ti=${s.resources.titanium} xeno=${s.resources.xenocrystal}`
      + ` credits=${s.resources.credits} fuel=${Math.round(s.ship.fuel)} hull=${Math.round(s.ship.hull)}`
      + ` timeLeft=${Math.round(s.timeLeft)} events=${events}`,
  );
  if (!ok) console.log(`  endReason: ${s.endReason}`);
}

if (failures > 0) {
  console.error(`SIM FAILED: ${failures}/${SEEDS.length} seeds did not win`);
  process.exit(1);
}
console.log(`SIM PASSED: autopilot won on all ${SEEDS.length} seeds`);
