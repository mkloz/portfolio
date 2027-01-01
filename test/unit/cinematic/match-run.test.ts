import { describe, expect, it } from 'vitest';

import { matchAt } from '@/lib/cinematic/matching/match-run';

describe('a match the visitor starts', () => {
  const run = { at: 1000, from: 0.46, duration: 1000, scrolled: 0.5 };

  it('plays to its end though the page has not been scrolled that far, and what it found stays', () => {
    expect(matchAt(null, 0.5, 1000, false).progress).toBe(0.5);
    expect(matchAt(run, 0.5, 1500, false)).toMatchObject({ progress: 0.73, running: true });
    expect(matchAt(run, 0.5, 9000, false)).toEqual({ progress: 1, running: false, over: false });
    expect(matchAt(run, 0.5, 1000, true).progress).toBe(1);
  });

  it('is given back to the film when that is through, or the page is scrolled back', () => {
    expect(matchAt(run, 1, 9000, false)).toEqual({ progress: 1, running: false, over: true });
    const leaving = matchAt(run, 0.44, 9000, false);
    expect(leaving.progress).toBeCloseTo(0.72);
    expect(leaving.over).toBe(false);
    expect(matchAt(run, 0.3, 9000, false)).toEqual({ progress: 0.3, running: false, over: true });
  });
});
