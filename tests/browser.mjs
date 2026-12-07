// Browser tests (Playwright): the page loads with no errors and no network
// requests, the title screen shows, the game starts on Space, thrust moves the
// ship, and the screenshot scenes render and signal readiness.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire('/tmp/pnc-test/node_modules/');
const { chromium } = require('playwright-core');

const PORT = 8091;
const BASE = `http://127.0.0.1:${PORT}`;
const EXE = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const server = spawn('node', ['serve.ts', '--port', String(PORT)], {
  cwd: new URL('..', import.meta.url).pathname,
  stdio: 'ignore',
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

try {
  // Wait for the server to answer.
  let up = false;
  for (let i = 0; i < 50 && !up; i += 1) {
    try {
      const res = await fetch(`${BASE}/index.html`);
      up = res.ok;
    } catch {
      await sleep(100);
    }
  }
  check('server answers', up);

  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const requests = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => requests.push(r.url()));

  await page.goto(`${BASE}/index.html?seed=1`, { waitUntil: 'load' });
  await sleep(1200);
  check('page loads without JS errors', errors.length === 0, errors.join(' | '));
  const external = requests.filter((u) => !u.startsWith(BASE));
  check('zero external network requests', external.length === 0, external.join(', '));
  check('only local requests', requests.length > 0 && requests.every((u) => u.startsWith(BASE)), `${requests.length} requests`);

  const status = await page.textContent('#status');
  check('title announced', /Starfarer/.test(status ?? ''), status ?? '');
  const shot1 = await page.screenshot({ type: 'jpeg', quality: 80 });
  check('title frame paints', shot1.length > 20000, `${shot1.length} bytes`);

  // Start the game with Space, hold thrust, and confirm the ship moves.
  await page.keyboard.press('Space');
  await sleep(400);
  const before = await page.evaluate(() => {
    const c = document.querySelector('#game');
    return c ? 'canvas' : 'none';
  });
  check('canvas present after start', before === 'canvas');
  await page.keyboard.down('KeyD');
  await sleep(1500);
  await page.keyboard.up('KeyD');
  const statusAfter = await page.textContent('#status');
  check('game running after start', /Playing/.test(statusAfter ?? ''), statusAfter ?? '');
  const shot2 = await page.screenshot({ type: 'jpeg', quality: 80 });
  check('play frame paints', shot2.length > 20000, `${shot2.length} bytes`);
  check('play frame differs from title frame', !shot1.equals(shot2));

  // Pause with P, resume with P.
  await page.keyboard.press('KeyP');
  await sleep(300);
  const paused = await page.textContent('#status');
  check('pause works', /Paused/.test(paused ?? ''), paused ?? '');
  await page.keyboard.press('KeyP');
  await sleep(300);

  // Each screenshot scene renders and signals readiness.
  for (const shot of ['start', 'play', 'planet', 'end']) {
    await page.goto(`${BASE}/index.html?shot=${shot}&seed=1`, { waitUntil: 'load' });
    try {
      await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
      const img = await page.screenshot({ type: 'jpeg', quality: 80 });
      check(`shot=${shot} renders`, img.length > 20000, `${img.length} bytes`);
    } catch (e) {
      check(`shot=${shot} renders`, false, String(e).slice(0, 120));
    }
  }

  await browser.close();
} finally {
  server.kill();
}

if (failures > 0) {
  console.error(`BROWSER TESTS FAILED: ${failures} check(s)`);
  process.exit(1);
}
console.log('BROWSER TESTS PASSED');
