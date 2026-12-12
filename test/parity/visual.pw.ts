import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import type {} from './app-adapter';
import { capturePage, clockEpoch, pausedAt, requireAppAdapter, seed } from './capture';
import { createComparison } from './compare';
import { readFonts } from './fonts';
import type { ReelTarget } from './scenes';

type Capture = Awaited<ReturnType<typeof capturePage>>;
type Pair = [Capture, Capture];
const manifest = JSON.parse(
  readFileSync(new URL('./checkpoints.json', import.meta.url), 'utf8')
) as typeof import('./checkpoints.json');
const extended = process.env.CINEMATIC_PARITY_EXTENDED === '1';
const { K, WARP, T_END } = manifest.home;
const requiredHome = K.flatMap((beat) => {
  if ('scalar' in beat && beat.scalar !== undefined)
    return [{ name: beat.name, phase: 'moment', logical: beat.scalar }];
  if (beat.start === undefined || beat.mid === undefined || beat.start > T_END) return [];
  return [
    { name: beat.name, phase: 'start', logical: beat.start },
    { name: beat.name, phase: 'middle', logical: beat.mid }
  ];
}).map((beat) => ({
  ...beat,
  time: Number((beat.logical < WARP.start ? beat.logical : beat.logical + WARP.end - WARP.start).toFixed(9))
}));
const safeName = (value: string) => value.replaceAll('[', '-').replaceAll(']', '');

for (const viewport of manifest.viewports) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(size, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('required raw frame parity', async ({ browser, page }, testInfo) => {
      const self = testInfo.project.name === 'prototype';
      if (!self) await requireAppAdapter(page);
      const fonts = await readFonts(self);
      const directory = join(
        'temp/cinematic/parity',
        self ? 'prototype' : 'app',
        extended ? 'extended' : 'required',
        size
      );
      const comparison = createComparison(directory, viewport);
      const prerequisites: unknown[] = [];

      async function scene(project: boolean, run: (pair: Pair) => Promise<void>) {
        const baseline = await capturePage(browser, viewport, fonts, true, project);
        let candidatePage: Capture | undefined;
        try {
          candidatePage = await capturePage(browser, viewport, fonts, self, project);
          const pair: Pair = [baseline, candidatePage];
          const [reference, candidate] = pair.map(({ environment: { fontResults } }) => fontResults);
          expect(candidate.faces, 'Matched font families, weights and canvas metrics').toEqual(reference.faces);
          const candidateHashes = new Set(Object.values(candidate.responses));
          for (const digest of Object.values(reference.responses)) {
            expect(candidateHashes.has(digest), `Matched WOFF2 hash ${digest}`).toBe(true);
          }
          prerequisites.push(pair.map(({ environment }) => environment));
          await run(pair);
          pair.forEach(({ assertHealthy }) => assertHealthy());
        } finally {
          await Promise.all([baseline.page.context().close(), candidatePage?.page.context().close()]);
        }
      }

      const both = <T>(pair: Pair, action: (capture: Capture) => Promise<T>) => Promise.all(pair.map(action));
      const tick = (pair: Pair, milliseconds: number) => both(pair, ({ page }) => page.clock.runFor(milliseconds));
      const home = (pair: Pair, time: number) => both(pair, ({ adapter }) => adapter.home(time));
      const projectDraw = (pair: Pair, progress: number) => both(pair, ({ adapter }) => adapter.project(progress));
      async function record(pair: Pair, name: string, detail: Record<string, unknown> = {}) {
        const state = await both(pair, ({ adapter }) => adapter.diagnostics());
        expect(state[0].clock, `Matched JS frame time for ${name}`).toBe(state[1].clock);
        await comparison.capture(name, pair[0].page, pair[1].page, { ...detail, state });
      }

      let actionError: unknown;
      try {
        await scene(false, async (pair) => {
          await record(pair, 'home-hero', { time: 0 });
          for (const beat of requiredHome) {
            await home(pair, beat.time);
            await tick(pair, 32);
            await record(pair, `home-${safeName(beat.name)}-${beat.phase}`, beat);
          }
          if (extended) {
            for (const time of manifest.home.homeTimes) {
              await home(pair, time);
              await tick(pair, 32);
              await record(pair, `extended-home-${time}`, { time });
            }
          }
        });

        for (const [index, { name, T: time }] of manifest.home.reel.entries()) {
          await scene(false, async (pair) => {
            await home(pair, time);
            await tick(pair, 1664);
            expect(await both(pair, ({ adapter }) => adapter.activeRow())).toEqual([index, index]);
            const base = `reel-${name.toLowerCase()}`;
            await record(pair, `${base}-rest`, { time, index });
            await both(pair, ({ adapter }) => adapter.focus(index));
            await tick(pair, 192);
            await record(pair, `${base}-focus`, { time, index });
            await both(pair, ({ page }) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()));

            const targets: ReelTarget[] = ['title', 'image', 'view', 'live', 'source'];
            if (index === 0) targets.unshift('band');
            for (const target of targets) {
              const points = await both(pair, ({ adapter }) => adapter.hover(index, target));
              await tick(pair, 768);
              await record(pair, `${base}-hover-${target}`, { time, index, points });
              if (index > 0 && target === 'source') {
                await Promise.all(pair.map(({ adapter }, i) => adapter.menu(index, points[i])));
                await tick(pair, 240);
                await record(pair, `${base}-source-menu`, { time, index, points });
              }
            }
          });
        }

        await scene(true, async (pair) => {
          const midRoll = manifest.project.midRollScreens;
          const stops = [...manifest.project.manualProjectScreens, midRoll].sort((a, b) => a - b);
          for (const screens of stops) {
            await projectDraw(pair, screens);
            await tick(pair, 32);
            await projectDraw(pair, screens);
            const name = screens === midRoll ? 'findafew-mid-roll' : `findafew-${screens}`;
            await record(pair, name, { screens });
          }
          if (extended) {
            for (const screens of manifest.project.projectScreens) {
              await projectDraw(pair, screens);
              await tick(pair, 32);
              await projectDraw(pair, screens);
              await record(pair, `extended-findafew-${screens}`, { screens });
            }
          }
        });

        for (const [name, fractions, screens] of [
          ['logo', manifest.project.logoClientFractions, 0],
          ['you-cell', manifest.project.featureClientFractions, 4.5]
        ] as const) {
          for (const [index, [x, y]] of fractions.entries()) {
            await scene(true, async (pair) => {
              await projectDraw(pair, screens);
              await tick(pair, 32);
              const points = await both(pair, ({ adapter }) => adapter.toClient(x * 1440, y * 900));
              await Promise.all(pair.map(({ page }, i) => page.mouse.move(...points[i])));
              await tick(pair, 1200);
              await projectDraw(pair, screens);
              for (const { adapter } of self ? pair : [pair[0]]) {
                const pointer = await adapter.referenceProjectPointer();
                if (!pointer) throw new Error('Real mouse input missed the prototype project stage.');
                const [pointerX, pointerY] = pointer;
                expect(Math.abs(pointerX - x * 1440)).toBeLessThan(2);
                expect(Math.abs(pointerY - y * 900)).toBeLessThan(2);
              }
              await record(pair, `findafew-${name}-pointer-${index + 1}`, { screens, fractions: [x, y], points });
            });
          }
        }
      } catch (error) {
        actionError = error;
      }
      await comparison.report({
        browser: browser.version(),
        seed,
        clockEpoch,
        pausedAt,
        self,
        extended,
        prerequisites,
        unreachable: K.filter((beat) => beat.start !== undefined && beat.start > T_END),
        actionError: actionError instanceof Error ? actionError.message : actionError
      });
      if (actionError) throw actionError;
    });
  });
}
