// STARFARER: Void Survey — entry point for the make.fun game kit.
//
// What this file does, in three moves:
//   1. Copy this folder's `game/` (the playable static game) and
//      `screenshots/` (3-4 cover images) into the output directory.
//   2. Ask the vendored kit library to build `dossier.json` there — the
//      summary the judge reads — under the scorer's size caps.
//   3. If the dossier builder refuses the entry, print every reason it
//      found (the builder itself stops at the first one) and exit non-zero,
//      so the problem is visible in a local run instead of at judging time.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Without MAKEFUN_OUTPUT_DIR it writes to /output, the grader's directory.
// Play the game first with `node serve.ts`, then open http://localhost:8080.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The folder this file lives in, and where the entry goes.
const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this entry: at most 4 screenshots of 256 KiB each,
// at most 993 files / 48 MiB under game/, and no game path over 1000 bytes.
// The dossier text itself is capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(sourceDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(sourceDir, 'screenshots'))) {
  cpSync(join(sourceDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(describeRefusal(outputDir, caps, error));
  process.exitCode = 1;
}

// ---------------------------------------------------------------------------
// Refusal reporting
//
// buildDossier throws on the first rule it meets. The helpers below re-check
// the whole output directory against the same caps and list every rule the
// entry breaks, so one run shows all of them at once. They only read
// directory listings and the first 8 bytes of each screenshot.
// ---------------------------------------------------------------------------

const pretty = (value: number): string => value.toLocaleString('en-US');

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

interface FoundFile {
  rel: string;
  bytes: number;
}

interface TreeCheck {
  entries: number;
  files: FoundFile[];
  dirs: string[];
  tooLong: string[];
  perTop: Map<string, number>;
}

/** Walk `root` depth-first, counting entries and noting over-long paths. */
function walkTree(root: string, problems: string[]): TreeCheck {
  const result: TreeCheck = { entries: 0, files: [], dirs: [], tooLong: [], perTop: new Map() };
  const visit = (rel: string): void => {
    const dirPath = rel === '' ? root : join(root, rel);
    const shown = rel === '' ? 'game/' : `game/${rel}/`;
    let entries;
    try {
      entries = readdirSync(dirPath, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${shown} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      result.entries += 1;
      if (Buffer.byteLength(relPath) > GAME_PATH_MAX_BYTES) {
        result.tooLong.push(relPath);
      }
      const top = relPath.split('/')[0] ?? '';
      if (rel !== '') result.perTop.set(top, (result.perTop.get(top) ?? 0) + 1);
      const full = join(root, relPath);
      const stat = lstatSync(full);
      if (stat.isDirectory()) {
        result.dirs.push(relPath);
        visit(relPath);
      } else if (stat.isFile()) {
        result.files.push({ rel: relPath, bytes: stat.size });
      } else {
        problems.push(`dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  };
  visit('');
  return result;
}

/** Every game-tree rule the entry breaks, as one line per rule. */
function checkGameTree(dir: string, limits: DossierCaps): string[] {
  const problems: string[] = [];
  const gameRoot = join(dir, 'game');
  if (!isDir(gameRoot)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return problems;
  }
  const tree = walkTree(gameRoot, problems);
  const maxEntries = limits.game_max_files ?? Infinity;
  const maxBytes = limits.game_max_bytes ?? Infinity;
  const maxPath = limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  for (const relPath of tree.tooLong.slice(0, 5)) {
    problems.push(`dossier cap: game/${relPath} is a path of ${pretty(Buffer.byteLength(relPath))} bytes (max ${pretty(maxPath)})`);
  }
  if (tree.tooLong.length > 5) {
    problems.push(`dossier cap: ... and ${pretty(tree.tooLong.length - 5)} more paths under game/ over ${pretty(maxPath)} bytes`);
  }
  if (tree.entries > maxEntries) {
    const biggest = [...tree.perTop.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${pretty(count)})`);
    problems.push(
      `dossier cap: game/ has ${pretty(tree.entries)} files and directories (max ${pretty(maxEntries)})`
      + (biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''),
    );
  }
  const totalBytes = tree.files.reduce((sum, file) => sum + file.bytes, 0);
  if (totalBytes > maxBytes) {
    const largest = [...tree.files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((file) => `game/${file.rel} (${pretty(file.bytes)} bytes)`);
    problems.push(`dossier cap: game/'s files come to ${pretty(totalBytes)} bytes (max ${pretty(maxBytes)}); the largest: ${largest.join(', ')}`);
  }
  const index = tree.files.find((file) => file.rel === 'index.html');
  if (tree.dirs.includes('index.html')) {
    problems.push('dossier: game/index.html is a directory, not the page');
  } else if (index === undefined) {
    problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${pretty(index.bytes)} bytes (max ${pretty(INDEX_HTML_MAX_BYTES)})`);
  }
  return problems;
}

/** Every screenshots/ rule the entry breaks, as one line per rule. */
function checkScreenshots(dir: string, limits: DossierCaps): string[] {
  const problems: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return problems;
  }
  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    problems.push('dossier: screenshots/ cannot be read');
    return problems;
  }
  if (names.length === 0) {
    problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > maxShots) {
    problems.push(`dossier cap: screenshots/ has ${pretty(names.length)} files (max ${pretty(maxShots)}): ${names.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    if (lstatSync(path).size > maxShotBytes) {
      problems.push(`dossier cap: screenshots/${name} is ${pretty(lstatSync(path).size)} bytes (max ${pretty(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return problems;
}

/** The full stderr text for a refused entry: every rule broken, then the builder's own words. */
function describeRefusal(dir: string, limits: DossierCaps, error: Error): string {
  let problems: string[] = [];
  try {
    problems = [...checkGameTree(dir, limits), ...checkScreenshots(dir, limits)];
  } catch {
    // A file vanished mid-check: the builder's own message below still says what it refused.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${error.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n');
}
