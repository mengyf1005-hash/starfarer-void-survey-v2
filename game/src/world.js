// The game's rules and state, with no drawing and no browser in it.
//
// This module owns the survey ship and its drift, the seven planets and what
// they hide, the asteroids and solar flares, fuel, hull and the survey clock,
// and the mission objectives. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react — and play a sound — without
// the world knowing about screens.
import {
  ASTEROIDS, COLLECT, FIELD, FLARES, MAP, OBJECTIVES, PLANETS, SCAN,
  SHIP, STATION, SURVEY_SECONDS,
} from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_COLLECT = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_FUEL_LOW = 32;

// What a scan of each world turns up, for the discovery log.
const FINDS = {
  emberreach: 'molten rivers run with titanium seams',
  tideglass: 'glass seas hide helium-3 vents',
  thornveil: 'the canopy hums — xenocrystals grow in the roots',
  dusthollow: 'buried dunes hold titanium wrecks',
  frostmere: 'ice cracks vent helium-3 into the sky',
  gloamspire: 'the spires sing — xenocrystals by the dozen',
  cinderfall: 'ash fields hide helium-3 pockets',
};

const gap = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function createWorld(random) {
  // A backdrop that never changes during a run: stars and nebula blobs.
  const stars = Array.from({ length: 150 }, () => ({
    x: random() * FIELD.width,
    y: random() * FIELD.height,
    r: 0.6 + random() * 1.6,
    twinkle: random() * Math.PI * 2,
  }));
  const nebulas = Array.from({ length: 5 }, (_, i) => ({
    x: 120 + random() * (FIELD.width - 240),
    y: 90 + random() * (FIELD.height - 180),
    r: 130 + random() * 160,
    hue: i % 2 === 0 ? 0 : 1,
  }));

  const ship = {
    x: STATION.x, y: STATION.y - 46, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuel, hull: SHIP.hull, invulnerable: 0, thrusting: false,
  };
  const planets = PLANETS.map((p) => ({
    ...p, scanned: false, collected: false, scanProgress: 0, collectProgress: 0,
  }));
  const asteroids = Array.from({ length: ASTEROIDS.count }, () => {
    const r = ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius);
    const angle = random() * Math.PI * 2;
    return {
      x: MAP.x + 60 + random() * (MAP.width - 120),
      y: MAP.y + 60 + random() * (MAP.height - 120),
      vx: Math.cos(angle) * (8 + random() * ASTEROIDS.maxSpeed),
      vy: Math.sin(angle) * (8 + random() * ASTEROIDS.maxSpeed),
      r, spin: (random() - 0.5) * 1.2, angle: random() * Math.PI * 2,
      verts: Array.from({ length: 8 }, () => 0.75 + random() * 0.45),
    };
  });

  const state = {
    ship, planets, asteroids, stars, nebulas,
    resources: { helium3: 0, titanium: 0, xenocrystal: 0, credits: 0 },
    log: [],
    timeLeft: SURVEY_SECONDS,
    elapsed: 0,
    surveyed: 0,
    collected: 0,
    status: 'title',
    endReason: '',
    scan: null,
    target: null,
    inFlare: false,
    docked: false,
    fuelWarned: false,
  };

  function log(text) {
    state.log.unshift({ t: state.elapsed, text });
    if (state.log.length > 6) state.log.length = 6;
  }

  function fmtTime(t) {
    return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  }

  /** Park the ship back at Haven Station, engines cold. */
  function parkShip() {
    ship.x = STATION.x;
    ship.y = STATION.y - 46;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuel;
    ship.hull = SHIP.hull;
    ship.invulnerable = 0;
    ship.thrusting = false;
  }

  function reset() {
    parkShip();
    for (const p of planets) {
      p.scanned = false;
      p.collected = false;
      p.scanProgress = 0;
      p.collectProgress = 0;
    }
    state.resources = { helium3: 0, titanium: 0, xenocrystal: 0, credits: 0 };
    state.log = [];
    state.timeLeft = SURVEY_SECONDS;
    state.elapsed = 0;
    state.surveyed = 0;
    state.collected = 0;
    state.status = 'title';
    state.endReason = '';
    state.scan = null;
    state.target = null;
    state.inFlare = false;
    state.docked = false;
    state.fuelWarned = false;
    log('Expedition launched from Haven Station.');
    log(`Survey ${OBJECTIVES.surveyPlanets} worlds, gather ${OBJECTIVES.helium3} Helium-3, earn ${OBJECTIVES.credits} credits.`);
  }

  const planetById = (id) => planets.find((p) => p.id === id) ?? null;

  const objectivesDone = () => state.surveyed >= OBJECTIVES.surveyPlanets
    && state.resources.helium3 >= OBJECTIVES.helium3
    && state.resources.credits >= OBJECTIVES.credits;

  function end(status, reason) {
    state.status = status;
    state.endReason = reason;
    return status === 'won' ? EVENT_WIN : EVENT_OVER;
  }

  /** Begin a scan of a planet in range. Returns false when it cannot start. */
  function startScan(planet) {
    if (!planet || planet.scanned || state.scan) return false;
    if (gap(ship.x, ship.y, planet.x, planet.y) > SCAN.range + planet.radius) return false;
    state.scan = { planetId: planet.id, progress: 0 };
    return true;
  }

  /** Steer toward a point: desired velocity minus current velocity, as a thrust vector. */
  function steerTowards(x, y, speed) {
    const dx = x - ship.x;
    const dy = y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) return { x: 0, y: 0, arrived: true };
    const want = Math.min(speed, d * 1.6);
    const tx = (dx / d) * want - ship.vx;
    const ty = (dy / d) * want - ship.vy;
    const m = Math.hypot(tx, ty);
    if (m < 12) return { x: 0, y: 0, arrived: d < 26 };
    return { x: tx / m, y: ty / m, arrived: false };
  }

  /** The nearest planet in `list`, with its distance, or null when empty. */
  function closestIn(list) {
    let best = null;
    let bestD = Infinity;
    for (const p of list) {
      const d = gap(ship.x, ship.y, p.x, p.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best === null ? null : { planet: best, distance: bestD };
  }

  /** Fly home to Haven Station's berth. */
  function headHome() {
    return steerTowards(STATION.x, STATION.y - 46, SHIP.maxSpeed);
  }

  /** Fly to the nearest unscanned planet and scan it on arrival. */
  function headForScan() {
    const next = closestIn(planets.filter((p) => !p.scanned));
    if (!next) return null;
    if (next.distance < SCAN.range + next.planet.radius) {
      if (!state.scan) startScan(next.planet);
      return { x: 0, y: 0, arrived: true };
    }
    return steerTowards(next.planet.x, next.planet.y, SHIP.maxSpeed);
  }

  /** Hold the orbit ring of the nearest scanned-but-unmined world. */
  function headForMine() {
    const mine = closestIn(planets.filter((p) => p.scanned && !p.collected));
    if (!mine) return null;
    const orbit = mine.planet.radius + COLLECT.orbit;
    if (mine.distance <= orbit + 6) return { x: 0, y: 0, arrived: true };
    // Aim at the near edge of the orbit ring, not the planet's centre.
    const ux = (ship.x - mine.planet.x) / (mine.distance || 1);
    const uy = (ship.y - mine.planet.y) / (mine.distance || 1);
    return steerTowards(mine.planet.x + ux * orbit, mine.planet.y + uy * orbit, SHIP.maxSpeed);
  }

  /**
   * The autopilot: what to do next, as a thrust vector. It flies to the nearest
   * unscanned planet, scans it, holds its orbit to collect, returns to Haven
   * Station when fuel runs low, and otherwise heads for the richest uncollected
   * world. Screenshots and mouse clicks use the same pilot.
   */
  function autopilot() {
    if (ship.fuel < 24 && gap(ship.x, ship.y, STATION.x, STATION.y) > 60) {
      return headHome();
    }
    const scanLeg = headForScan();
    if (scanLeg) return scanLeg;
    const mineLeg = headForMine();
    if (mineLeg) return mineLeg;
    return headHome();
  }

  function collectText(p) {
    const label = p.resource === 'helium3' ? 'Helium-3' : p.resource === 'titanium' ? 'Titanium' : 'Xenocrystals';
    const extra = p.resource === 'helium3' ? ' Fuel +6.' : '';
    return `${p.name} mined: +${p.amount} ${label}, +${p.credits} cr.${extra}`;
  }

  // ------------------------------------------------------------- step phases

  /** Thrust, drag and drift: the ship keeps sliding after the burn stops. */
  function burnAndDrift(dt, thrust, harmless) {
    const mag = Math.hypot(thrust.x, thrust.y);
    ship.thrusting = mag > 0.1 && ship.fuel > 0 && !harmless;
    if (ship.thrusting) {
      const nx = thrust.x / (mag || 1);
      const ny = thrust.y / (mag || 1);
      ship.vx += nx * SHIP.thrust * dt;
      ship.vy += ny * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
      ship.angle = Math.atan2(ny, nx);
    } else if (!harmless) {
      ship.fuel = Math.max(0, ship.fuel - SHIP.idleBurn * dt);
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Keep the ship inside the map; it bounces softly off the edges.
    if (ship.x < MAP.x + SHIP.radius) { ship.x = MAP.x + SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > MAP.x + MAP.width - SHIP.radius) { ship.x = MAP.x + MAP.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < MAP.y + SHIP.radius) { ship.y = MAP.y + SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > MAP.y + MAP.height - SHIP.radius) { ship.y = MAP.y + MAP.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
  }

  /** Haven Station refuels a docked ship. */
  function refuelIfDocked(dt, harmless) {
    state.docked = gap(ship.x, ship.y, STATION.x, STATION.y) < STATION.radius + 26;
    if (state.docked && !harmless) ship.fuel = Math.min(SHIP.fuel, ship.fuel + STATION.refuel * dt);
  }

  /** Solar flares wear the hull down while the ship sits inside one. */
  function wearFromFlares(dt, harmless) {
    state.inFlare = false;
    if (harmless) return;
    for (const f of FLARES) {
      if (gap(ship.x, ship.y, f.x, f.y) < f.radius) {
        state.inFlare = true;
        ship.hull = Math.max(0, ship.hull - f.drain * dt);
      }
    }
  }

  /** Scan in progress: hold still-ish and the survey completes. */
  function advanceScan(dt) {
    if (!state.scan) return 0;
    const planet = planetById(state.scan.planetId);
    if (!planet || planet.scanned) {
      state.scan = null;
      return 0;
    }
    state.scan.progress += dt / SCAN.seconds;
    planet.scanProgress = state.scan.progress;
    if (state.scan.progress < 1) return 0;
    planet.scanned = true;
    planet.scanProgress = 1;
    state.scan = null;
    state.surveyed += 1;
    state.resources.credits += 30;
    log(`${fmtTime(state.elapsed)} — ${planet.name} surveyed: ${FINDS[planet.id]}. +30 cr`);
    return EVENT_SCAN;
  }

  /** Collecting: hold the orbit ring and the cargo comes aboard. */
  function advanceCollection(dt, harmless) {
    if (harmless) return 0;
    let events = 0;
    for (const p of planets) {
      if (!p.scanned || p.collected) continue;
      const d = gap(ship.x, ship.y, p.x, p.y);
      if (d <= p.radius + COLLECT.orbit + 6) {
        p.collectProgress += dt / COLLECT.seconds;
        if (p.collectProgress >= 1) {
          p.collected = true;
          p.collectProgress = 1;
          state.resources[p.resource] += p.amount;
          state.resources.credits += p.credits;
          state.collected += 1;
          if (p.resource === 'helium3') ship.fuel = Math.min(SHIP.fuel, ship.fuel + COLLECT.fuelPerHe3);
          log(`${fmtTime(state.elapsed)} — ${collectText(p)}`);
          events |= EVENT_COLLECT;
        }
      } else {
        p.collectProgress = Math.max(0, p.collectProgress - dt / COLLECT.seconds);
      }
    }
    return events;
  }

  /** Asteroids drift, wrap around the map, and hurt on impact. */
  function driftAsteroids(dt, harmless) {
    let events = 0;
    for (const a of asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.x < MAP.x - a.r) a.x = MAP.x + MAP.width + a.r;
      if (a.x > MAP.x + MAP.width + a.r) a.x = MAP.x - a.r;
      if (a.y < MAP.y - a.r) a.y = MAP.y + MAP.height + a.r;
      if (a.y > MAP.y + MAP.height + a.r) a.y = MAP.y - a.r;
      if (!harmless && ship.invulnerable === 0 && gap(ship.x, ship.y, a.x, a.y) < a.r + SHIP.radius) {
        ship.hull = Math.max(0, ship.hull - ASTEROIDS.damage);
        ship.invulnerable = SHIP.invulnerable;
        const d = gap(ship.x, ship.y, a.x, a.y) || 1;
        ship.vx += ((ship.x - a.x) / d) * 190;
        ship.vy += ((ship.y - a.y) / d) * 190;
        log(`${fmtTime(state.elapsed)} — Asteroid strike! Hull ${Math.round(ship.hull)}.`);
        events |= EVENT_HIT;
      }
    }
    return events;
  }

  /** Fuel, hull, clock and objectives: whatever ends the expedition, in order. */
  function finishIfOver() {
    if (ship.fuel <= 0) {
      log(`${fmtTime(state.elapsed)} — Out of fuel. The expedition ends here.`);
      return end('over', 'Out of fuel — the survey ship drifted dark.');
    }
    if (ship.hull <= 0) {
      return end('over', 'Hull breach — the survey ship broke apart.');
    }
    if (state.timeLeft <= 0) {
      return end('over', 'Survey window closed — time ran out.');
    }
    if (objectivesDone()) {
      log(`${fmtTime(state.elapsed)} — All objectives complete. Expedition a success!`);
      return end('won', 'All objectives complete.');
    }
    return 0;
  }

  /** One fixed step. `thrust` is {x, y} in -1..1; `harmless` is the title backdrop. */
  function step(dt, thrust, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (!harmless) state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    burnAndDrift(dt, thrust, harmless);
    refuelIfDocked(dt, harmless);
    wearFromFlares(dt, harmless);
    events |= advanceScan(dt);
    events |= advanceCollection(dt, harmless);
    events |= driftAsteroids(dt, harmless);

    if (!harmless && ship.fuel <= 22 && !state.fuelWarned) {
      state.fuelWarned = true;
      log(`${fmtTime(state.elapsed)} — Fuel low. Return to Haven Station or mine Helium-3.`);
      events |= EVENT_FUEL_LOW;
    }
    events |= finishIfOverGuarded(harmless);
    return events;
  }

  /** Ending checks that only run in a real expedition, never on the title backdrop. */
  function finishIfOverGuarded(harmless) {
    if (harmless) return 0;
    return finishIfOver();
  }

  reset();
  return { state, reset, step, startScan, autopilot, planetById, objectivesDone, fmtTime, steerTo: steerTowards };
}
