// Build against build: takes the base build's screens, then compares this build's against them.
// Build this branch into dist and the base into another folder first, then run
//   node scripts/quality/visual-diff.mjs <base build folder>
// The screens and their allowances are in test/visual/screens.pw.ts; differences land in temp/visual/results.
import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const baseBuild = process.argv[2];
if (!baseBuild) {
  console.error('Usage: node scripts/quality/visual-diff.mjs <base build folder>');
  process.exit(2);
}
const BASELINE = 'temp/visual/base';
rmSync('temp/visual', { recursive: true, force: true });

const serve = async (outDir, port) => {
  const server = spawn(
    'npx',
    ['vite', 'preview', '--outDir', outDir, '--host', '127.0.0.1', '--port', `${port}`, '--strictPort'],
    {
      stdio: 'ignore'
    }
  );
  const origin = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 150; attempt++) {
    try {
      if ((await fetch(origin)).ok) return { origin, stop: () => server.kill() };
    } catch {
      // Not listening yet.
    }
    await sleep(200);
  }
  server.kill();
  throw new Error(`The preview server for ${outDir} did not start.`);
};

const screens = (origin, update) =>
  spawnSync(
    'npx',
    ['playwright', 'test', '--project=visual', '--workers=1', ...(update ? ['--update-snapshots=all'] : [])],
    {
      stdio: 'inherit',
      env: { ...process.env, VISUAL_ORIGIN: origin, VISUAL_BASELINE: BASELINE }
    }
  ).status;

const base = await serve(baseBuild, 4180);
const took = screens(base.origin, true);
base.stop();
if (took !== 0) {
  console.error('Could not take the base build’s screens.');
  process.exit(1);
}
const change = await serve('dist', 4181);
const compared = screens(change.origin, false);
change.stop();
process.exit(compared ?? 1);
