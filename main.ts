// Tideglass Maze — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json with
// the vendored make.fun library. Own pre-flight checks run first:
// screenshots present and small enough, the game modules all in place,
// no network references in the page, license in the entrant's name.
// Everything written is deterministic — two runs produce identical bytes.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, rmSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const GAME = join(here, 'game');
const SHOTS = join(here, 'screenshots');
const MAX_SHOT_BYTES = 262144;

function tideglassChecks(): string[] {
  const problems: string[] = [];

  const licensePath = join(here, 'LICENSE');
  if (!existsSync(licensePath)) {
    problems.push('LICENSE is missing');
  } else {
    const license = readFileSync(licensePath, 'utf8');
    if (!license.startsWith('MIT License')) problems.push('LICENSE does not start with the MIT title');
    if (!license.includes('lixiong8703')) problems.push('LICENSE copyright is not in the entrant name');
  }

  const indexPath = join(GAME, 'index.html');
  if (!existsSync(indexPath)) {
    problems.push('game/index.html is missing');
  } else {
    const html = readFileSync(indexPath, 'utf8');
    if (/https?:\/\//.test(html)) problems.push('game/index.html references the network');
    if (!html.includes('Tideglass Maze')) problems.push('game/index.html lost its title');
  }

  const wantedModules = ['audio.js', 'config.js', 'main.js', 'maze.js', 'random.js', 'render.js'];
  for (const name of wantedModules) {
    const path = join(GAME, 'src', name);
    if (!existsSync(path)) {
      problems.push(`game/src/${name} is missing`);
    } else if (/from\s+['"]https?:/.test(readFileSync(path, 'utf8'))) {
      problems.push(`game/src/${name} imports from the network`);
    }
  }
  // The four screenshot promises must exist in code: maze, exit, chart, clock.
  const mainSrc = existsSync(join(GAME, 'src', 'main.js'))
    ? readFileSync(join(GAME, 'src', 'main.js'), 'utf8') : '';
  for (const marker of ['generateMaze', 'shardsGot', 'explored', 'state.time', 'state.steps']) {
    if (!mainSrc.includes(marker)) problems.push(`game/src/main.js is missing ${marker}`);
  }

  if (!existsSync(SHOTS)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(SHOTS).filter((f) => !f.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    }
    for (const name of shots) {
      const path = join(SHOTS, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: bad name`);
      const bytes = lstatSync(path).size;
      if (bytes > MAX_SHOT_BYTES) problems.push(`screenshots/${name} is ${bytes} bytes (max ${MAX_SHOT_BYTES})`);
      const head = readFileSync(path).subarray(0, 3);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
    if (shots.length > 0 && !shots[0].startsWith('1-')) {
      problems.push(`cover should sort first: ${shots[0]} does not start with 1-`);
    }
  }
  return problems;
}

const problems = tideglassChecks();
if (problems.length > 0) {
  console.error(`main.ts: Tideglass Maze pre-flight failed (${problems.length}):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  rmSync(join(out, 'game'), { recursive: true, force: true });
  rmSync(join(out, 'screenshots'), { recursive: true, force: true });
  cpSync(GAME, join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(SHOTS, join(out, 'screenshots'), { recursive: true });

  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log('main.ts: dossier.json written for Tideglass Maze — The Drowned Observatory');
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
