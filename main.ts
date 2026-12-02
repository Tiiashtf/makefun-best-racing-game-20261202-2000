// Sunset Ridge Grand Prix — a make.fun best-racing-game entry (Node 22,
// standard library only). The game is this directory's game/ folder, plain
// static files a desktop browser loads offline (game/index.html and its ES
// modules, no library, no network request). This program copies game/ and
// screenshots/ beside it to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Copy game/ and screenshots/ over, leaving nothing stale behind.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: DOSSIER_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems: string[] = [err.message];
  try {
    const shots = readdirSync(join(out, 'screenshots'))
      .filter((n) => !n.startsWith('.'))
      .sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/: ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      const bytes = statSync(join(out, 'screenshots', name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  } catch { /* the library's message already names it */ }
  fail(`no dossier.json written: ${problems.join('; ')}`);
}

console.log(`main.ts: wrote ${out}/dossier.json`);
