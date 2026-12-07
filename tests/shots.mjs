// Screenshot capture: serves game/, renders each scene in shots.json at
// 1280x720, and writes JPEGs under screenshots/ (each must stay under 256 KiB).
import { spawn } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire('/tmp/pnc-test/node_modules/');
const { chromium } = require('playwright-core');

const ROOT = new URL('..', import.meta.url).pathname;
const PORT = 8092;
const BASE = `http://127.0.0.1:${PORT}`;
const EXE = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const MAX_BYTES = 262144;

const shots = JSON.parse(readFileSync(`${ROOT}shots.json`, 'utf8'));
const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let up = false;
  for (let i = 0; i < 50 && !up; i += 1) {
    try {
      const res = await fetch(`${BASE}/index.html`);
      up = res.ok;
    } catch {
      await sleep(100);
    }
  }
  if (!up) throw new Error('server did not start');

  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  for (const shot of shots) {
    await page.goto(`${BASE}/index.html${shot.query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 60000 });
    const img = await page.screenshot({ type: 'jpeg', quality: 82 });
    writeFileSync(`${ROOT}screenshots/${shot.name}`, img);
    const bytes = statSync(`${ROOT}screenshots/${shot.name}`).size;
    console.log(`${shot.name}: ${bytes} bytes ${bytes <= MAX_BYTES ? 'OK' : 'OVER 256 KiB!'}`);
    if (bytes > MAX_BYTES) throw new Error(`${shot.name} is ${bytes} bytes, over the 256 KiB cap`);
  }
  if (errors.length > 0) throw new Error(`page errors: ${errors.join(' | ')}`);
  await browser.close();
  console.log('SHOTS DONE');
} finally {
  server.kill();
}
