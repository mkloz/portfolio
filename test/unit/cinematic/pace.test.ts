import { beforeEach, describe, expect, it, vi } from 'vitest';

/** What the screen can do is remembered between the paces, so each test begins with a new one. */
async function fresh(after = 10) {
  vi.resetModules();
  const { createPace } = await import('@/lib/cinematic/pace');
  return createPace(after);
}
const run = (pace: Awaited<ReturnType<typeof fresh>>, frames: readonly number[]) =>
  frames.map((took) => pace.step(took)).filter(Boolean);
const times = (count: number, ...pattern: number[]) =>
  Array.from({ length: count }, (_, i) => pattern[i % pattern.length]);

describe('whether what is drawn keeps up with the screen', () => {
  let pace: Awaited<ReturnType<typeof fresh>>;
  beforeEach(async () => {
    pace = await fresh();
  });

  it('is content with every frame of a screen, whatever that shows in a second', async () => {
    expect(run(pace, times(60, 16.7))).toEqual([]);
    expect(run(await fresh(), times(60, 6.9))).toEqual([]);
  });

  it('says that a quick screen gets fewer frames than it could show', () => {
    run(pace, times(30, 6.9));
    expect(run(pace, times(10, 6.9, 13.8))).toEqual(['behind']);
  });

  it('knows a stutter by itself, on any screen', () => {
    expect(run(pace, times(10, 33))).toEqual(['stutters']);
  });

  it('is not misled by one long frame', () => {
    run(pace, times(30, 16.7));
    expect(run(pace, [...times(9, 16.7), 900])).toEqual([]);
  });

  it('learns anew what the screen can do, after a move to a slower one', () => {
    run(pace, times(60, 6.9));
    run(pace, times(200, 16.7));
    expect(run(pace, times(30, 16.7))).toEqual([]);
  });
});
