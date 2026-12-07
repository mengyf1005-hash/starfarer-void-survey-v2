// Painting only: world state plus the current screen in, pixels out.
//
// The playfield is a fixed 1280x720 logical area. The renderer scales it to
// fit the window and centres it, filling the margin with the backdrop colour.
// Every planet is painted as a place — lava cracks, ocean bands, ice caps,
// crystal spikes — so each world reads at a glance, even shrunk onto a
// contact sheet. Nothing here changes the rules; that is world.js's job.
import { FIELD, FLARES, FONT, OBJECTIVES, PALETTE, PANEL, RESOURCES, SHIP, STATION, SURVEY_SECONDS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Start a circular path centred at (x, y). */
function disc(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let clock = 0;
  const fontCache = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w;
    canvas.height = h;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2;
    view.y = (h - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', bold = false) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fontCache.has(key)) fontCache.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    ctx.font = fontCache.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  /** A labelled bar: dark track with a coloured fill up to `frac`. */
  function bar(x, y, w, h, frac, color) {
    ctx.fillStyle = '#232a42';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, clamp01(frac) * w, h);
  }

  // ------------------------------------------------------------- backdrop

  function paintStars(stars) {
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(clock * 1.4 + s.twinkle));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x - s.r / 2, s.y - s.r / 2, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }

  function paintNebulas(nebulas) {
    for (const n of nebulas) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      const rgb = n.hue === 0 ? '27,42,94' : '61,26,78';
      g.addColorStop(0, `rgba(${rgb},0.55)`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
  }

  function paintFlares() {
    for (const f of FLARES) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,107,94,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      disc(ctx, f.x, f.y, f.radius);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,107,94,0.08)';
      ctx.fill();
      text('SOLAR FLARE', f.x, f.y - f.radius - 8, 13, PALETTE.red, 'center', true);
      ctx.restore();
    }
  }

  // ------------------------------------------------------------- planets

  /** Surface detail for one planet kind, clipped to the planet's disc. */
  const SURFACE = {
    'ocean world'(p) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(p.x - p.radius, p.y - 6, p.radius * 2, 5);
      ctx.fillRect(p.x - p.radius, p.y + 12, p.radius * 2, 4);
    },
    'lava world'(p) {
      lavaCracks(p);
    },
    'volcanic world'(p) {
      lavaCracks(p);
    },
    'ice world'(p) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      disc(ctx, p.x, p.y - p.radius * 0.72, p.radius * 0.45);
      ctx.fill();
      disc(ctx, p.x, p.y + p.radius * 0.72, p.radius * 0.45);
      ctx.fill();
    },
    'crystal world'(p) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(p.x + i * p.radius * 0.45 - 6, p.y + p.radius * 0.5);
        ctx.lineTo(p.x + i * p.radius * 0.45, p.y - p.radius * 0.4);
        ctx.lineTo(p.x + i * p.radius * 0.45 + 6, p.y + p.radius * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    },
    'desert world'(p) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let i = 0; i < 4; i += 1) {
        disc(ctx, p.x - p.radius * 0.5 + i * p.radius * 0.35, p.y + p.radius * (0.15 + (i % 2) * 0.3), 4 + i);
        ctx.fill();
      }
    },
    'jungle world'(p) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      disc(ctx, p.x - p.radius * 0.4, p.y - p.radius * 0.2, 10);
      ctx.fill();
      disc(ctx, p.x + p.radius * 0.35, p.y + p.radius * 0.3, 13);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius * 1.25, p.radius * 0.32, -0.4, 0, TAU);
      ctx.stroke();
    },
  };

  function lavaCracks(p) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - p.radius * 0.7, p.y - 4);
    ctx.lineTo(p.x - p.radius * 0.1, p.y + 8);
    ctx.lineTo(p.x + p.radius * 0.4, p.y - 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - p.radius * 0.3, p.y + p.radius * 0.55);
    ctx.lineTo(p.x + p.radius * 0.5, p.y + p.radius * 0.3);
    ctx.stroke();
  }

  function paintPlanetBody(p) {
    const g = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1, p.x, p.y, p.radius);
    g.addColorStop(0, p.color);
    g.addColorStop(1, p.dark);
    ctx.fillStyle = g;
    disc(ctx, p.x, p.y, p.radius);
    ctx.fill();
    ctx.save();
    disc(ctx, p.x, p.y, p.radius);
    ctx.clip();
    const detail = SURFACE[p.kind];
    if (detail) detail(p);
    ctx.restore();
  }

  /** Orbit ring: dashed gold while a scanned world waits to be mined, solid green once done. */
  function paintOrbitRing(p) {
    if (p.scanned && !p.collected) {
      ctx.save();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      disc(ctx, p.x, p.y, p.radius + 30);
      ctx.stroke();
      ctx.restore();
    } else if (p.collected) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 2;
      disc(ctx, p.x, p.y, p.radius + 30);
      ctx.stroke();
    }
  }

  function paintPlanetCaption(p) {
    const res = RESOURCES[p.resource];
    const sub = p.collected
      ? `✓ MINED · ${res.short} ${p.amount}`
      : p.scanned ? `${res.short} ${p.amount} · fly into the ring` : 'Unscanned — press E in range';
    const subColor = p.collected ? PALETTE.green : p.scanned ? PALETTE.gold : PALETTE.muted;
    ctx.save();
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(3,5,12,0.9)';
    ctx.strokeText(p.name, p.x, p.y - p.radius - 24);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(p.name, p.x, p.y - p.radius - 24);
    ctx.font = `14px ${FONT}`;
    ctx.strokeText(sub, p.x, p.y - p.radius - 6);
    ctx.fillStyle = subColor;
    ctx.fillText(sub, p.x, p.y - p.radius - 6);
    ctx.restore();
  }

  function paintPlanet(p, hoveredId) {
    paintPlanetBody(p);
    paintOrbitRing(p);
    paintPlanetCaption(p);
    if (hoveredId === p.id) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 2;
      disc(ctx, p.x, p.y, p.radius + 8);
      ctx.stroke();
    }
    // Scan / collect progress ring.
    const prog = (p.scanProgress > 0 && p.scanProgress < 1) ? p.scanProgress
      : (p.collectProgress > 0 && p.collectProgress < 1) ? p.collectProgress : 0;
    if (prog > 0) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 14, -Math.PI / 2, -Math.PI / 2 + prog * TAU);
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------- station, rocks, ship

  function paintStation() {
    ctx.save();
    ctx.translate(STATION.x, STATION.y);
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 3;
    disc(ctx, 0, 0, STATION.radius);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-STATION.radius - 10, 0);
    ctx.lineTo(STATION.radius + 10, 0);
    ctx.moveTo(0, -STATION.radius - 10);
    ctx.lineTo(0, STATION.radius + 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cyan;
    disc(ctx, 0, 0, 6);
    ctx.fill();
    ctx.restore();
    text('HAVEN STATION · refuel', STATION.x, STATION.y + STATION.radius + 20, 14, PALETTE.cyan, 'center', true);
  }

  function paintRocks(asteroids) {
    for (const a of asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.angle);
      ctx.fillStyle = '#8d94a6';
      ctx.beginPath();
      for (let i = 0; i < a.verts.length; i += 1) {
        const ang = (i / a.verts.length) * TAU;
        const r = a.r * a.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5a6070';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  function paintVessel(state) {
    const s = state.ship;
    // Blink while invulnerable after a hit.
    if (s.invulnerable > 0 && Math.floor(s.invulnerable * 10) % 2 === 0) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = 'rgba(95,212,255,0.16)';
    disc(ctx, 0, 0, 24);
    ctx.fill();
    if (s.thrusting) {
      // Flame length flickers with time, so the frame stays deterministic.
      const flick = 20 + 6 * Math.sin(clock * 31) + 6 * Math.sin(clock * 47);
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.moveTo(-16, 8);
      ctx.lineTo(-16 - flick, 0);
      ctx.lineTo(-16, -8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-16, 13);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-16, -13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0a0e22';
    disc(ctx, 5, 0, 4.5);
    ctx.fill();
    ctx.restore();
    paintCourseLine(state);
    paintScanBeam(state);
  }

  /** Autopilot course line to the click target. */
  function paintCourseLine(state) {
    if (!state.target) return;
    const s = state.ship;
    ctx.save();
    ctx.strokeStyle = 'rgba(95,212,255,0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(state.target.x, state.target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.cyan;
    disc(ctx, state.target.x, state.target.y, 8);
    ctx.stroke();
    ctx.restore();
  }

  /** Scan beam to the planet being scanned. */
  function paintScanBeam(state) {
    if (!state.scan) return;
    const p = state.planets.find((pl) => pl.id === state.scan.planetId);
    if (!p) return;
    const s = state.ship;
    ctx.save();
    ctx.strokeStyle = 'rgba(95,212,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.restore();
    text(`SCANNING ${p.name}… ${Math.round(state.scan.progress * 100)}%`, s.x, s.y - 26, 15, PALETTE.cyan, 'center', true);
  }

  // ------------------------------------------------------------- HUD and panel

  function paintHud(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.fillStyle = PALETTE.panelLine;
    ctx.fillRect(0, 55, FIELD.width, 1);
    text('STARFARER', 16, 35, 24, PALETTE.text, 'left', true);
    text('VOID SURVEY', 168, 35, 13, PALETTE.muted, 'left', true);
    const r = state.resources;
    let x = 300;
    const chip = (name, value, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + 6, 27, 6, 0, TAU);
      ctx.fill();
      text(`${name} ${value}`, x + 16, 34, 19, PALETTE.text, 'left', true);
      x += 32 + String(name).length * 10 + String(value).length * 11 + 26;
    };
    chip('He-3', r.helium3, RESOURCES.helium3.color);
    chip('Ti', r.titanium, RESOURCES.titanium.color);
    chip('Xeno', r.xenocrystal, RESOURCES.xenocrystal.color);
    text(`◈ ${r.credits} cr`, x + 6, 34, 19, PALETTE.gold, 'left', true);
    x += 150;
    // Fuel and hull bars.
    text('FUEL', x, 24, 13, PALETTE.muted, 'left', true);
    bar(x, 28, 110, 12, state.ship.fuel / 100, state.ship.fuel < 25 ? PALETTE.red : PALETTE.green);
    text(`${Math.round(state.ship.fuel)}`, x + 116, 40, 15, PALETTE.text, 'left', true);
    x += 165;
    text('HULL', x, 24, 13, PALETTE.muted, 'left', true);
    bar(x, 28, 110, 12, state.ship.hull / 100, state.ship.hull < 30 ? PALETTE.red : PALETTE.cyan);
    text(`${Math.round(state.ship.hull)}`, x + 116, 40, 15, PALETTE.text, 'left', true);
    // Survey clock.
    const t = Math.max(0, Math.ceil(state.timeLeft));
    const clockText = `TIME ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    text(clockText, FIELD.width - 16, 35, 20, state.timeLeft < 60 ? PALETTE.red : PALETTE.text, 'right', true);
    if (state.inFlare) text('SOLAR FLARE — HULL DRAINING', FIELD.width / 2, 50, 13, PALETTE.red, 'center', true);
  }

  /** Word-wrap a log line to `maxLen` characters, at most 3 lines. */
  function wrapLog(txt, maxLen) {
    const words = txt.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      if ((`${line} ${w}`).trim().length > maxLen && line) {
        lines.push(line);
        line = w;
      } else {
        line = (`${line} ${w}`).trim();
      }
    }
    if (line) lines.push(line);
    return lines.slice(0, 3);
  }

  function paintPanel(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
    ctx.fillStyle = PANEL.panelLine;
    ctx.fillRect(PANEL.x, PANEL.y, 1, PANEL.height);
    let y = PANEL.y + 30;
    text('MISSION', PANEL.x + 16, y, 16, PALETTE.muted, 'left', true);
    y += 28;
    const objectives = [
      { done: state.surveyed >= OBJECTIVES.surveyPlanets, label: `Survey ${OBJECTIVES.surveyPlanets} worlds  (${Math.min(state.surveyed, OBJECTIVES.surveyPlanets)}/${OBJECTIVES.surveyPlanets})` },
      { done: state.resources.helium3 >= OBJECTIVES.helium3, label: `Gather ${OBJECTIVES.helium3} Helium-3  (${Math.min(state.resources.helium3, OBJECTIVES.helium3)}/${OBJECTIVES.helium3})` },
      { done: state.resources.credits >= OBJECTIVES.credits, label: `Earn ${OBJECTIVES.credits} credits  (${Math.min(state.resources.credits, OBJECTIVES.credits)}/${OBJECTIVES.credits})` },
    ];
    for (const o of objectives) {
      text(o.done ? '☑' : '☐', PANEL.x + 16, y, 18, o.done ? PALETTE.green : PALETTE.muted, 'left');
      text(o.label, PANEL.x + 42, y, 15, o.done ? PALETTE.green : PALETTE.text, 'left');
      y += 26;
    }
    y += 14;
    ctx.fillStyle = PALETTE.panelLine;
    ctx.fillRect(PANEL.x + 16, y, PANEL.width - 32, 1);
    y += 30;
    text('DISCOVERY LOG', PANEL.x + 16, y, 16, PALETTE.muted, 'left', true);
    y += 26;
    ctx.save();
    ctx.font = `14px ${FONT}`;
    if (state.log.length === 0) {
      text('No discoveries yet.', PANEL.x + 16, y, 14, PALETTE.muted, 'left');
    }
    for (const entry of state.log) {
      for (const line of wrapLog(entry.text, 34)) {
        text(line, PANEL.x + 16, y, 14, PALETTE.text, 'left');
        y += 19;
      }
      y += 5;
      if (y > PANEL.y + PANEL.height - 30) break;
    }
    ctx.restore();
    // Controls, pinned to the panel's foot.
    const foot = PANEL.y + PANEL.height - 96;
    ctx.fillStyle = PALETTE.panelLine;
    ctx.fillRect(PANEL.x + 16, foot - 18, PANEL.width - 32, 1);
    text('WASD / ←↑→↓  thrust', PANEL.x + 16, foot + 8, 14, PALETTE.muted, 'left');
    text('E  scan planet in range', PANEL.x + 16, foot + 30, 14, PALETTE.muted, 'left');
    text('Click  autopilot / scan', PANEL.x + 16, foot + 52, 14, PALETTE.muted, 'left');
    text('P  pause', PANEL.x + 16, foot + 74, 14, PALETTE.muted, 'left');
  }

  // ------------------------------------------------------------- screens

  /** A centred overlay panel for the title, pause and end screens. */
  function paintOverlay(title, lines, prompt, accent) {
    const width = 620;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(5,7,15,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', true);
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 118 + i * 32, 19, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + height - 36, 20, accent, 'center', true);
  }

  function paintScreenOverlay(state, screen, best) {
    const minutes = Math.round(SURVEY_SECONDS / 60);
    if (screen === SCREEN_TITLE) {
      paintOverlay('STARFARER', [
        'Pilot the survey ship across seven original worlds.',
        'Scan planets, mine Helium-3, Titanium and Xenocrystals,',
        `and finish the mission before the ${minutes}-minute survey window closes.`,
        `Best expedition: ${best} credits`,
      ], 'Press Space or click to launch', PALETTE.cyan);
    } else if (screen === SCREEN_PAUSED) {
      paintOverlay('Paused', ['The survey waits for you.'], 'Press P to resume', PALETTE.cyan);
    } else if (screen === SCREEN_OVER) {
      paintOverlay('Expedition over', [
        state.endReason,
        `Surveyed ${state.surveyed} worlds · ${state.resources.credits} credits earned`,
        `Best expedition: ${best} credits`,
      ], 'Press Space or click to fly again', PALETTE.red);
    } else if (screen === SCREEN_WON) {
      paintOverlay('MISSION COMPLETE', [
        'All objectives complete — the survey is a triumph.',
        `Surveyed ${state.surveyed} worlds · ${state.resources.helium3} Helium-3 · ${state.resources.credits} credits`,
        `Best expedition: ${best} credits`,
      ], 'Press Space or click to fly again', PALETTE.green);
    }
  }

  // ------------------------------------------------------------- frame

  /** Paint one frame: the field, then the HUD, then a panel for the screen the game is on. */
  function draw(state, screen, best, ui) {
    clock += 1 / 60;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    paintNebulas(state.nebulas);
    paintStars(state.stars);
    paintFlares();
    for (const p of state.planets) paintPlanet(p, ui?.hoverPlanet ?? null);
    paintStation();
    paintRocks(state.asteroids);
    paintVessel(state);
    paintHud(state);
    paintPanel(state);
    paintScreenOverlay(state, screen, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a client pixel to logical field coordinates. */
    toLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const px = (clientX - rect.left) * ratio;
      const py = (clientY - rect.top) * ratio;
      return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
    },
  };
}
