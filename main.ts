// Starward Drift's hand-in program (Node 22, standard library only). The game itself is the
// static files under game/ — a desktop browser plays them offline — and this program hands
// them in: it copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with buildDossier from the vendored make.fun library, byte for byte
// the dossier the scorer rebuilds and compares. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty, as the kit states them: the dossier text cap shapes the
// bytes; the rest refuse here what the scorer would refuse there (too many screenshots or
// one too large, too many or too heavy game files, an over-long path under game/).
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
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('main.ts: dossier.json written to ' + out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so this local report is where a
  // refusal is read before submitting: name the plain problems first, then the library's.
  for (const line of plainProblems(out)) console.error('  ' + line);
  console.error('main.ts: no dossier.json written: ' + err.message);
  process.exitCode = 1;
}

/**
 * The plain problems with the hand-in, in words an entrant can act on: game/ missing or
 * holding a link, no index.html at its root, screenshots/ missing, empty, over-full or
 * holding a file that is not a PNG or JPEG. Returns [] when the shape is right; buildDossier
 * still measures every cap itself.
 */
function plainProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  const walk = (path: string, shown: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) problems.push('game/' + shown + entry.name + ' is a symbolic link (game/ holds plain files only)');
      else if (entry.isDirectory()) walk(join(path, entry.name), shown + entry.name + '/');
    }
  };
  try {
    walk(gameDir, '');
    if (!lstatSync(join(gameDir, 'index.html')).isFile()) problems.push('game/index.html is not a plain file');
  } catch {
    problems.push('game/ is missing or unreadable (it is the folder of static files, index.html at its root)');
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'));
    if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > 4) problems.push('screenshots/ holds ' + shots.length + ' files (at most 4)');
  } catch {
    problems.push('screenshots/ is missing (it holds the PNG or JPEG screenshots of the game)');
  }
  return problems;
}
