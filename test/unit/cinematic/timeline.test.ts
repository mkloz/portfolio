import { describe, expect, it } from 'vitest';

import { easeSegment, segmentProgress } from '@/lib/cinematic/easing';
import {
  advanceHomeScroll,
  advanceProjectProgress,
  HOME_ACTS,
  HOME_OUTER_FOCUS,
  HOME_REDUCED_KEYS,
  HOME_SCROLL_MAP,
  HOME_TIMELINE,
  homeExternalTime,
  homeLogicalTime,
  homeSceneToScroll,
  homeScrollToScene,
  homeScrollUnits,
  snapReducedHome
} from '@/lib/cinematic/timeline';

// The reading passage ends at outer 12.81, before the full stop starts moving.
// Keep the other scene boundaries exact in both directions.
const referenceKnots = [
  [0, 0],
  [1.3, 1],
  [3.7, 2.9],
  [4.7, 3.55],
  [6.8, 3.94],
  [7.8, 4.26],
  [10.2, 4.72],
  [10.7, 4.9],
  [13.1, 6.42],
  [15.3, 7.94],
  [16.1, 8.42],
  [17.2, 9.2],
  [20.04, 11.61],
  [21.2, 12.25],
  [21.6, 12.45],
  [23.6, 12.81],
  [25.48, 13.36],
  [26.06, 13.65],
  [28.96, 15.1],
  [30.16, 15.7],
  [33.16, 17.15],
  [33.76, 17.4]
] as const;

describe('home timeline', () => {
  it('maps all knots and their inverses exactly', () => {
    expect(HOME_SCROLL_MAP).toEqual(referenceKnots);

    for (const [scroll, time] of referenceKnots) {
      expect(homeScrollToScene(scroll)).toBe(time);
      expect(homeSceneToScroll(time)).toBe(scroll);
      expect(homeScrollToScene(homeScrollUnits(scroll * 1000, 0))).toBe(time);
    }
  });

  it('interpolates every segment and clamps the scroll and scene endpoints', () => {
    for (let i = 1; i < referenceKnots.length; i++) {
      const [scrollFrom, timeFrom] = referenceKnots[i - 1];
      const [scrollTo, timeTo] = referenceKnots[i];
      const scrollMiddle = (scrollFrom + scrollTo) / 2;
      const timeMiddle = (timeFrom + timeTo) / 2;

      expect(homeScrollToScene(scrollMiddle)).toBeCloseTo(timeMiddle, 13);
      expect(homeSceneToScroll(timeMiddle)).toBeCloseTo(scrollMiddle, 13);
      expect(homeSceneToScroll(homeScrollToScene(scrollMiddle))).toBeCloseTo(scrollMiddle, 13);
    }

    expect(homeScrollToScene(-1)).toBe(0);
    expect(homeScrollToScene(40)).toBe(17.4);
    expect(homeSceneToScroll(-1)).toBe(0);
    expect(homeSceneToScroll(99.1)).toBe(33.76);
    expect(homeScrollUnits(75, 120)).toBe(0);
    expect(homeScrollUnits(10_320, 120)).toBe(10.2);
    expect(homeScrollUnits(42_120, 120)).toBe(33.76);
  });

  it('holds the logical clock during the outer focus window and preserves warp arithmetic at its edges', () => {
    expect(HOME_OUTER_FOCUS).toEqual([3.56, 3.94]);
    expect(homeLogicalTime(3.5499)).toBe(3.5499);
    expect(homeLogicalTime(3.55)).toBe(3.55);
    expect(homeLogicalTime(3.56)).toBe(3.55);
    expect(homeLogicalTime(3.72)).toBe(3.55);
    expect(homeLogicalTime(3.85)).toBe(3.55);
    expect(homeLogicalTime(3.8501)).toBe(3.5500999999999996);
    expect(homeLogicalTime(homeScrollToScene(6.8))).toBe(3.6399999999999997);
    expect(homeExternalTime(3.55)).toBe(3.55);
    expect(homeExternalTime(3.5501)).toBe(3.8501000000000003);
    expect(homeLogicalTime(16)).toBe(15.7);
  });

  it('resolves recorded scene ranges and scalar beats on the correct clock', () => {
    expect(HOME_ACTS).toEqual([
      ['Data', 1.02, 2.9],
      ['Backend', 2.9, 4.6],
      ['Interface', 4.6, 6.12],
      ['Ship', 6.12, 7.64],
      ['Live', 7.64, 8.18]
    ]);
    expect(easeSegment(homeLogicalTime(0.54), HOME_TIMELINE.morph)).toBeCloseTo(0.5, 14);
    expect(HOME_TIMELINE.morph[0]).toBeLessThan(HOME_TIMELINE.nameUp[1]);
    expect(HOME_TIMELINE.dataIn[1]).toBeLessThan(HOME_TIMELINE.portraitOut[1]);
    expect(easeSegment(homeLogicalTime(4.5), HOME_TIMELINE.match)).toBeCloseTo(0.5, 14);
    expect(easeSegment(homeLogicalTime(4.72), HOME_TIMELINE.match)).toBe(1);
    expect(HOME_TIMELINE.ship0).toBe(6.3);
    expect(homeLogicalTime(homeScrollToScene(15.3))).toBe(7.640000000000001);
    expect(HOME_TIMELINE.live).toBe(7.64);
    expect(easeSegment(homeLogicalTime(9.44), HOME_TIMELINE.list[0])).toBe(0.499999999999993);
    expect('cap' in HOME_TIMELINE).toBe(false);
    expect(easeSegment(homeLogicalTime(16), [99, 99.1])).toBe(0);
    expect(segmentProgress(homeLogicalTime(17.4), ...HOME_TIMELINE.wm)).toBe(1);
  });

  it('brings the paragraph in as the plus recedes, before the reading highlight advances', () => {
    const { bridgeTextIn, bridgeMorph, bridgeRead } = HOME_TIMELINE;
    expect(bridgeTextIn[0]).toBeLessThan(bridgeMorph[1]);
    expect(bridgeTextIn[1]).toBeLessThanOrEqual(bridgeRead[0]);
    const [start, end] = bridgeTextIn.map((t) => homeSceneToScroll(homeExternalTime(t)));
    expect(end - start).toBeGreaterThan(0.45);
  });

  it('selects the earlier reduced-motion key with the source tolerance and then applies the warp', () => {
    const expected = [
      0, 1.12, 2.2, 2.86, 3.6, 3.72, 3.86, 4.72, 6.34, 7.7, 8.06, 9.2, 9.67, 10.13, 10.59, 11.05, 11.51, 12.47, 13.25,
      15.3, 17.35
    ];
    expect(HOME_REDUCED_KEYS).toEqual(expected);
    for (let i = 1; i < expected.length; i++) {
      expect(snapReducedHome(expected[i] - 0.00101)).toBe(expected[i - 1]);
      expect(snapReducedHome(expected[i] - 0.00099)).toBe(expected[i]);
      expect(snapReducedHome(expected[i])).toBe(expected[i]);
    }
    expect(snapReducedHome(17.4)).toBe(17.35);
    expect(homeLogicalTime(snapReducedHome(3.8))).toBe(3.55);
  });
});

describe('scroll motion', () => {
  it('limits a large home seek, follows a retarget and settles precisely', () => {
    const start = { units: 0, velocity: 0 };
    const first = advanceHomeScroll(start, 10.2, 0.05, false);
    expect(first).toEqual({ units: 0.8160000000000001, velocity: 16.32 });
    expect(advanceHomeScroll(first, 0, 0.05, false).velocity).toBe(1.3056);
    expect(advanceHomeScroll(first, 10.2, 0.05, true)).toEqual({ units: 10.2, velocity: 0 });
    expect(advanceHomeScroll({ units: 10.19999, velocity: 0.0001 }, 10.2, 0.016, false)).toEqual({
      units: 10.2,
      velocity: 0
    });
  });

  it('uses the separate project progress damping rate with a terminal clamp to the scroll target', () => {
    expect(advanceProjectProgress(0, 1, 0.05, false)).toBeCloseTo(0.3296799539643607, 14);
    expect(advanceProjectProgress(0.4, 0.40005, 0.016, false)).toBe(0.40005);
    expect(advanceProjectProgress(0, 0.9, 0, true)).toBe(0.9);
  });
});
