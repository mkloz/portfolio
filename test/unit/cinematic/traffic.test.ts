import { describe, expect, it } from 'vitest';

import { moduleByName, modules } from '@/pages/cinematic/home/process/backend-geometry';
import { createTraffic, pins, playTraffic, requestsTo, TRAFFIC_SECONDS } from '@/pages/cinematic/home/process/traffic';

const at = (seconds: number) => {
  const traffic = createTraffic();
  return { traffic, told: playTraffic(traffic, seconds) };
};
const quiet = ({ rise, glow, panels, keys, tables, rods }: ReturnType<typeof createTraffic>) =>
  rods.length === 0 &&
  [rise, glow, panels, keys, tables].every((list) => list.every((value) => Math.abs(value) < 0.01));

describe('the requests that go through the build', () => {
  it('has a pin for each of the 287 routes, and counts every one as they wake', () => {
    expect(pins).toHaveLength(287);
    let before = 0;
    for (let seconds = 0; seconds < 3; seconds += 0.05) {
      const { counted } = at(seconds).told;
      expect(counted).toBeGreaterThanOrEqual(before);
      before = counted;
    }
    expect(before).toBe(287);
  });

  it('starts and ends with nothing on its way', () => {
    expect(quiet(at(0).traffic)).toBe(true);
    expect(quiet(at(TRAFFIC_SECONDS).traffic)).toBe(true);
    expect(at(8).traffic.rods.length).toBeGreaterThan(8);
  });

  it('takes a request to a module down to that module alone and to its own tables', () => {
    const module = moduleByName.interests;
    const seen = { keys: new Set<number>(), tables: new Set<number>(), gaps: new Set<number>() };
    for (let seconds = 0; seconds < 4; seconds += 0.03) {
      const traffic = createTraffic();
      requestsTo(traffic, module, seconds);
      traffic.keys.forEach((value, i) => value > 0.5 && seen.keys.add(i));
      traffic.tables.forEach((value, i) => value > 0.5 && seen.tables.add(i));
      for (const { gap } of traffic.rods) seen.gaps.add(gap);
    }
    expect([...seen.keys]).toEqual([modules.indexOf(module)]);
    expect([...seen.tables].sort()).toEqual([...module.tables].sort());
    expect(seen.gaps.size).toBe(3);
  });
});
