// STARFARER: Void Survey — tuning, colours and places, all in one file.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// fit the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

// The map the ship flies in. The top bar is the HUD, the right strip is the
// mission panel, the rest is open space.
export const MAP = { x: 0, y: 56, width: 1000, height: 632 };
export const PANEL = { x: 1000, y: 56, width: 280, height: 664 };

/** Fixed simulation step, in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

/** The survey window, in seconds. When it hits zero the expedition is over. */
export const SURVEY_SECONDS = 300;

export const SHIP = {
  radius: 14,
  thrust: 240,
  maxSpeed: 220,
  drag: 0.35,
  fuel: 100,
  thrustBurn: 4.0,
  idleBurn: 0.15,
  hull: 100,
  invulnerable: 1.2,
};

export const SCAN = { range: 270, seconds: 2.5 };
export const COLLECT = { orbit: 30, seconds: 3.0, fuelPerHe3: 6 };

/** What the expedition must do before the window closes. */
export const OBJECTIVES = { surveyPlanets: 5, helium3: 40, credits: 800 };

export const ASTEROIDS = { count: 10, minRadius: 9, maxRadius: 20, maxSpeed: 42, damage: 12 };

/** Two solar-flare zones that eat hull while the ship sits inside them. */
export const FLARES = [
  { x: 560, y: 330, radius: 90, drain: 6 },
  { x: 850, y: 560, radius: 70, drain: 6 },
];

/** The seven worlds of the survey, each with its own look, resource and yield. */
export const PLANETS = [
  { id: 'emberreach', name: 'Emberreach', kind: 'lava world', x: 185, y: 185, radius: 46, resource: 'titanium', amount: 22, color: '#e2583e', dark: '#7a2417', credits: 90 },
  { id: 'tideglass', name: 'Tideglass', kind: 'ocean world', x: 430, y: 130, radius: 38, resource: 'helium3', amount: 18, color: '#3fa7d6', dark: '#14486b', credits: 80 },
  { id: 'thornveil', name: 'Thornveil', kind: 'jungle world', x: 705, y: 205, radius: 52, resource: 'xenocrystal', amount: 12, color: '#58b368', dark: '#1d4d2a', credits: 110 },
  { id: 'dusthollow', name: 'Dusthollow', kind: 'desert world', x: 880, y: 385, radius: 40, resource: 'titanium', amount: 20, color: '#d9a441', dark: '#7a5514', credits: 85 },
  { id: 'frostmere', name: 'Frostmere', kind: 'ice world', x: 640, y: 485, radius: 44, resource: 'helium3', amount: 20, color: '#a8d8ea', dark: '#3d6f8a', credits: 85 },
  { id: 'gloamspire', name: 'Gloamspire', kind: 'crystal world', x: 330, y: 475, radius: 42, resource: 'xenocrystal', amount: 14, color: '#b388eb', dark: '#4a2a7a', credits: 120 },
  { id: 'cinderfall', name: 'Cinderfall', kind: 'volcanic world', x: 150, y: 565, radius: 36, resource: 'helium3', amount: 14, color: '#e2725b', dark: '#6b2a1a', credits: 95 },
];

export const STATION = { name: 'Haven Station', x: 500, y: 645, radius: 20, refuel: 3 };

export const RESOURCES = {
  helium3: { label: 'Helium-3', short: 'He-3', color: '#7fd4ff', unit: 'units' },
  titanium: { label: 'Titanium', short: 'Ti', color: '#d8b25c', unit: 't' },
  xenocrystal: { label: 'Xenocrystals', short: 'Xeno', color: '#c99aff', unit: 'shards' },
};

export const PALETTE = {
  backdrop: '#05070f',
  space: '#0a0e22',
  nebulaA: '#1b2a5e',
  nebulaB: '#3d1a4e',
  panel: '#101527',
  panelLine: '#26305a',
  text: '#eef1f5',
  muted: '#9aa3b8',
  gold: '#f2c94c',
  green: '#6ee7a0',
  red: '#ff6b5e',
  cyan: '#5fd4ff',
  ship: '#ffd166',
  shipDark: '#e09a2b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best credits total is kept between visits (this browser only). */
export const BEST_KEY = 'starfarer.best.credits';
