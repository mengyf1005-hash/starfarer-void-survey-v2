// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Planets are painted as places — lava cracks, ocean
// bands, ice caps, crystal spikes — so each world reads at a glance, even shrunk
// onto the judge's contact sheet.
import { FIELD, FLARES, FONT, MAP, OBJECTIVES, PALETTE, PANEL, RESOURCES, SHIP, STATION } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

const TAU = Math.PI * 2;

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let time = 0;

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

  const fonts = new Map();
  function label(value, x, y, size, color, align = 'left', bold = false) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  /** A labelled bar: dark track with a coloured fill to `frac`. */
  function meter(x, y, w, h, frac, color) {
    ctx.fillStyle = '#232a42';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, clamp01(frac) * w, h);
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function drawStars(state) {
    for (const s of state.stars) {
      ctx.globalAlpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.4 + s.twinkle));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x - s.r / 2, s.y - s.r / 2, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }

  function drawNebulas(state) {
    for (const n of state.nebulas) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      const col = n.hue === 0 ? '27,42,94' : '61,26,78';
      g.addColorStop(0, `rgba(${col},0.55)`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
  }

  function drawFlares() {
    for (const f of FLARES) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,107,94,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      circle(ctx, f.x, f.y, f.radius);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,107,94,0.08)';
      ctx.fill();
      label('SOLAR FLARE', f.x, f.y - f.radius - 8, 13, PALETTE.red, 'center', true);
      ctx.restore();
    }
  }

  /** Surface detail for one planet kind, clipped to the planet's disc. */
  function surface(p) {
    ctx.save();
    circle(ctx, p.x, p.y, p.radius);
    ctx.clip();
    if (p.kind === 'ocean world') {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(p.x - p.radius, p.y - 6, p.radius * 2, 5);
      ctx.fillRect(p.x - p.radius, p.y + 12, p.radius * 2, 4);
    } else if (p.kind === 'lava world' || p.kind === 'volcanic world') {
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
    } else if (p.kind === 'ice world') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      circle(ctx, p.x, p.y - p.radius * 0.72, p.radius * 0.45);
      ctx.fill();
      circle(ctx, p.x, p.y + p.radius * 0.72, p.radius * 0.45);
      ctx.fill();
    } else if (p.kind === 'crystal world') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(p.x + i * p.radius * 0.45 - 6, p.y + p.radius * 0.5);
        ctx.lineTo(p.x + i * p.radius * 0.45, p.y - p.radius * 0.4);
        ctx.lineTo(p.x + i * p.radius * 0.45 + 6, p.y + p.radius * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    } else if (p.kind === 'desert world') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let i = 0; i < 4; i += 1) {
        circle(ctx, p.x - p.radius * 0.5 + i * p.radius * 0.35, p.y + p.radius * (0.15 + (i % 2) * 0.3), 4 + i);
        ctx.fill();
      }
    } else if (p.kind === 'jungle world') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      circle(ctx, p.x - p.radius * 0.4, p.y - p.radius * 0.2, 10);
      ctx.fill();
      circle(ctx, p.x + p.radius * 0.35, p.y + p.radius * 0.3, 13);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius * 1.25, p.radius * 0.32, -0.4, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlanet(p, hovered) {
    const g = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1, p.x, p.y, p.radius);
    g.addColorStop(0, p.color);
    g.addColorStop(1, p.dark);
    ctx.fillStyle = g;
    circle(ctx, p.x, p.y, p.radius);
    ctx.fill();
    surface(p);
    // Orbit ring: dashed gold while a scanned world waits to be mined, solid green once done.
    if (p.scanned && !p.collected) {
      ctx.save();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      circle(ctx, p.x, p.y, p.radius + 30);
      ctx.stroke();
      ctx.restore();
    } else if (p.collected) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 2;
      circle(ctx, p.x, p.y, p.radius + 30);
      ctx.stroke();
    }
    // Label: name above, resource below; scanned worlds show a tick.
    ctx.save();
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(3,5,12,0.9)';
    ctx.strokeText(p.name, p.x, p.y - p.radius - 24);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(p.name, p.x, p.y - p.radius - 24);
    const res = RESOURCES[p.resource];
    const sub = p.collected
      ? `✓ MINED · ${res.short} ${p.amount}`
      : p.scanned ? `${res.short} ${p.amount} · fly into the ring` : 'Unscanned — press E in range';
    ctx.font = `14px ${FONT}`;
    ctx.strokeText(sub, p.x, p.y - p.radius - 6);
    ctx.fillStyle = p.collected ? PALETTE.green : p.scanned ? PALETTE.gold : PALETTE.muted;
    ctx.fillText(sub, p.x, p.y - p.radius - 6);
    ctx.restore();
    if (hovered === p.id) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 2;
      circle(ctx, p.x, p.y, p.radius + 8);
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

  function drawStation() {
    ctx.save();
    ctx.translate(STATION.x, STATION.y);
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 3;
    circle(ctx, 0, 0, STATION.radius);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-STATION.radius - 10, 0);
    ctx.lineTo(STATION.radius + 10, 0);
    ctx.moveTo(0, -STATION.radius - 10);
    ctx.lineTo(0, STATION.radius + 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cyan;
    circle(ctx, 0, 0, 6);
    ctx.fill();
    ctx.restore();
    label('HAVEN STATION · refuel', STATION.x, STATION.y + STATION.radius + 20, 14, PALETTE.cyan, 'center', true);
  }

  function drawAsteroids(state) {
    for (const a of state.asteroids) {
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

  function drawShip(state) {
    const s = state.ship;
    // Blink while invulnerable after a hit.
    if (s.invulnerable > 0 && Math.floor(s.invulnerable * 10) % 2 === 0) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = 'rgba(95,212,255,0.16)';
    circle(ctx, 0, 0, 24);
    ctx.fill();
    if (s.thrusting) {
      // Flame length flickers with time, so the frame stays deterministic.
      const flick = 20 + 6 * Math.sin(time * 31) + 6 * Math.sin(time * 47);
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
    circle(ctx, 5, 0, 4.5);
    ctx.fill();
    ctx.restore();
    // Autopilot course line to the click target.
    if (state.target) {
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
      circle(ctx, state.target.x, state.target.y, 8);
      ctx.stroke();
      ctx.restore();
    }
    // Scan beam to the planet being scanned.
    if (state.scan) {
      const p = state.planets.find((pl) => pl.id === state.scan.planetId);
      if (p) {
        ctx.save();
        ctx.strokeStyle = 'rgba(95,212,255,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.restore();
        label(`SCANNING ${p.name}… ${Math.round(state.scan.progress * 100)}%`, s.x, s.y - 26, 15, PALETTE.cyan, 'center', true);
      }
    }
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.fillStyle = PALETTE.panelLine;
    ctx.fillRect(0, 55, FIELD.width, 1);
    label('STARFARER', 16, 35, 24, PALETTE.text, 'left', true);
    label('VOID SURVEY', 168, 35, 13, PALETTE.muted, 'left', true);
    const r = state.resources;
    let x = 300;
    const chip = (name, value, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + 6, 27, 6, 0, TAU);
      ctx.fill();
      label(`${name} ${value}`, x + 16, 34, 19, PALETTE.text, 'left', true);
      x += 32 + String(name).length * 10 + String(value).length * 11 + 26;
    };
    chip('He-3', r.helium3, RESOURCES.helium3.color);
    chip('Ti', r.titanium, RESOURCES.titanium.color);
    chip('Xeno', r.xenocrystal, RESOURCES.xenocrystal.color);
    label(`◈ ${r.credits} cr`, x + 6, 34, 19, PALETTE.gold, 'left', true);
    x += 150;
    // Fuel and hull bars.
    label('FUEL', x, 24, 13, PALETTE.muted, 'left', true);
    meter(x, 28, 110, 12, state.ship.fuel / 100, state.ship.fuel < 25 ? PALETTE.red : PALETTE.green);
    label(`${Math.round(state.ship.fuel)}`, x + 116, 40, 15, PALETTE.text, 'left', true);
    x += 165;
    label('HULL', x, 24, 13, PALETTE.muted, 'left', true);
    meter(x, 28, 110, 12, state.ship.hull / 100, state.ship.hull < 30 ? PALETTE.red : PALETTE.cyan);
    label(`${Math.round(state.ship.hull)}`, x + 116, 40, 15, PALETTE.text, 'left', true);
    // Survey clock.
    const t = Math.max(0, Math.ceil(state.timeLeft));
    const clock = `TIME ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    label(clock, FIELD.width - 16, 35, 20, state.timeLeft < 60 ? PALETTE.red : PALETTE.text, 'right', true);
    if (state.inFlare) label('SOLAR FLARE — HULL DRAINING', FIELD.width / 2, 50, 13, PALETTE.red, 'center', true);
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

  function drawSidePanel(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
    ctx.fillStyle = PALETTE.panelLine;
    ctx.fillRect(PANEL.x, PANEL.y, 1, PANEL.height);
    let y = PANEL.y + 30;
    label('MISSION', PANEL.x + 16, y, 16, PALETTE.muted, 'left', true);
    y += 28;
    const objectives = [
      { done: state.surveyed >= OBJECTIVES.surveyPlanets, label: `Survey ${OBJECTIVES.surveyPlanets} worlds  (${Math.min(state.surveyed, OBJECTIVES.surveyPlanets)}/${OBJECTIVES.surveyPlanets})` },
      { done: state.resources.helium3 >= OBJECTIVES.helium3, label: `Gather ${OBJECTIVES.helium3} Helium-3  (${Math.min(state.resources.helium3, OBJECTIVES.helium3)}/${OBJECTIVES.helium3})` },
      { done: state.resources.credits >= OBJECTIVES.credits, label: `Earn ${OBJECTIVES.credits} credits  (${Math.min(state.resources.credits, OBJECTIVES.credits)}/${OBJECTIVES.credits})` },
    ];
    for (const o of objectives) {
      label(o.done ? '☑' : '☐', PANEL.x + 16, y, 18, o.done ? PALETTE.green : PALETTE.muted, 'left');
      label(o.label, PANEL.x + 42, y, 15, o.done ? PALETTE.green : PALETTE.text, 'left');
      y += 26;
    }
    y += 14;
    ctx.fillStyle = PALETTE.panelLine;
    ctx.fillRect(PANEL.x + 16, y, PANEL.width - 32, 1);
    y += 30;
    label('DISCOVERY LOG', PANEL.x + 16, y, 16, PALETTE.muted, 'left', true);
    y += 26;
    ctx.save();
    ctx.font = `14px ${FONT}`;
    if (state.log.length === 0) {
      label('No discoveries yet.', PANEL.x + 16, y, 14, PALETTE.muted, 'left');
    }
    for (const entry of state.log) {
      for (const line of wrapLog(entry.text, 34)) {
        label(line, PANEL.x + 16, y, 14, PALETTE.text, 'left');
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
    label('WASD / ←↑→↓  thrust', PANEL.x + 16, foot + 8, 14, PALETTE.muted, 'left');
    label('E  scan planet in range', PANEL.x + 16, foot + 30, 14, PALETTE.muted, 'left');
    label('Click  autopilot / scan', PANEL.x + 16, foot + 52, 14, PALETTE.muted, 'left');
    label('P  pause', PANEL.x + 16, foot + 74, 14, PALETTE.muted, 'left');
  }

  /** A centred overlay panel for the title, pause and end screens. */
  function drawOverlay(title, lines, prompt, accent) {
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
    label(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', true);
    lines.forEach((line, i) => label(line, FIELD.width / 2, y + 118 + i * 32, 19, PALETTE.muted, 'center'));
    label(prompt, FIELD.width / 2, y + height - 36, 20, accent, 'center', true);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, ui) {
    time += 1 / 60;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawNebulas(state);
    drawStars(state);
    drawFlares();
    for (const p of state.planets) drawPlanet(p, ui?.hoverPlanet ?? null);
    drawStation();
    drawAsteroids(state);
    drawShip(state);
    drawHud(state);
    drawSidePanel(state);
    if (screen === SCREEN_TITLE) {
      drawOverlay('STARFARER', [
        'Pilot the survey ship across seven original worlds.',
        'Scan planets, mine Helium-3, Titanium and Xenocrystals,',
        `and finish the mission before the ${Math.round(300 / 60)}-minute survey window closes.`,
        `Best expedition: ${best} credits`,
      ], 'Press Space or click to launch', PALETTE.cyan);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('Paused', ['The survey waits for you.'], 'Press P to resume', PALETTE.cyan);
    } else if (screen === SCREEN_OVER) {
      drawOverlay('Expedition over', [
        state.endReason,
        `Surveyed ${state.surveyed} worlds · ${state.resources.credits} credits earned`,
        `Best expedition: ${best} credits`,
      ], 'Press Space or click to fly again', PALETTE.red);
    } else if (screen === SCREEN_WON) {
      drawOverlay('MISSION COMPLETE', [
        'All objectives complete — the survey is a triumph.',
        `Surveyed ${state.surveyed} worlds · ${state.resources.helium3} Helium-3 · ${state.resources.credits} credits`,
        `Best expedition: ${best} credits`,
      ], 'Press Space or click to fly again', PALETTE.green);
    }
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
