// Lake Dusk Bonspiel — entry packer.
//
// The playable game lives in ./game as plain static files (open
// game/index.html in a browser, no network needed). This script stages
// that folder plus ./screenshots into the output directory and asks the
// vendored make.fun helper to summarise everything into dossier.json,
// which is what the judge reads.
//
// Local dry run:
//   MAKEFUN_OUTPUT_DIR=/tmp/curling-out node main.ts
// In the grader container MAKEFUN_OUTPUT_DIR is unset and /output is used.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Size ceilings the scorer enforces. text_max_bytes trims how much source
// text lands in the dossier; the rest mirror the gate limits so an
// oversized entry fails here, locally, instead of at grading time.
const LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageFolder(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

console.log(`[bonspiel] staging entry into ${outDir}`);

// Screenshots are the cover art the judge sees first, so sanity-check the
// count up front: the gate wants between 1 and 4 images.
const shotNames = existsSync(join(repoRoot, 'screenshots'))
  ? readdirSync(join(repoRoot, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
  : [];
if (shotNames.length < 1 || shotNames.length > 4) {
  console.error(`[bonspiel] expected 1-4 screenshots, found ${shotNames.length}`);
  process.exit(1);
}
// The four-act screenshot set, in judge order: cover, aim close-up,
// ladder, victory card. A renamed or missing act fails here, not at grading.
const EXPECTED_SHOTS = ['1-cover.jpg', '2-sweep.jpg', '3-ladder.jpg', '4-victory.jpg'];
if (JSON.stringify(shotNames) !== JSON.stringify(EXPECTED_SHOTS)) {
  console.error(`[bonspiel] screenshot manifest mismatch: expected ${EXPECTED_SHOTS.join(', ')}, found ${shotNames.join(', ')}`);
  process.exit(1);
}
// Title check: the quantified system list must match what the game ships
// (6 called shots, 6 rival skips, 6 living ices, 12 feats).
const TITLE_SYSTEMS = '8 Ends · 6 Called Shots · 6 Rival Skips · 6 Living Ices · 12 Feats';
const indexHtml = readFileSync(join(repoRoot, 'game', 'index.html'), 'utf8');
if (!indexHtml.includes(TITLE_SYSTEMS)) {
  console.error(`[bonspiel] game/index.html title missing "${TITLE_SYSTEMS}"`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
stageFolder('game');
stageFolder('screenshots');
console.log(`[bonspiel] manifest: game=${countFiles(join(outDir, 'game'))} files, screenshots=${shotNames.length} (${shotNames.join(', ')})`);

try {
  const dossier = buildDossier(outDir, LIMITS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log('[bonspiel] dossier.json written, entry ready');
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`[bonspiel] dossier refused: ${err.message}`);
    console.error('[bonspiel] fix the item above and re-run locally before submitting');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
