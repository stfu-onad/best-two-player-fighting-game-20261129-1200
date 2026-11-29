// EMBER CLASH — main.ts (Node 22, standard library only).
// The program hands the game in: it copies this repository's game/ and
// screenshots/ into /output (or MAKEFUN_OUTPUT_DIR outside the grader)
// and writes /output/dossier.json with buildDossier from the vendored
// make.fun library. The grader runs it twice; both runs must write the
// same bytes, so there is no timestamp, no randomness and no network here.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty (game/ at most 993 entries and
// 48 MiB, screenshots at most 4 files of 256 KiB, dossier text 160 KiB).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  // buildDossier returns the dossier bytes (a Uint8Array); decode them
  // before writing and checking the document's shape.
  const dossier = buildDossier(out, caps);
  const dossierText = Buffer.from(dossier).toString('utf8');
  writeFileSync(join(out, 'dossier.json'), dossierText);
  // Sanity check the bytes we just wrote: the dossier is canonical JSON
  // (makefun/dossier/v1) holding the cover index, the screenshots and the
  // source text — confirm that shape instead of failing only at grading.
  const parsed = JSON.parse(dossierText);
  if (typeof parsed.cover !== 'number' || !Array.isArray(parsed.images) || typeof parsed.text !== 'string') {
    throw new Error('main.ts: dossier.json does not hold a dossier document');
  }
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
