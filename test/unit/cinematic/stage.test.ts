import { describe, expect, it } from 'vitest';

import { clientToStage, createViewport, fitStage, intoGrown, stageToClient } from '@/lib/cinematic/stage';

describe('stage geometry', () => {
  it('fits both reference viewports and supports a narrow viewport', () => {
    const reference = fitStage(createViewport(1440, 900));
    expect(reference).toMatchObject({
      baseWidth: 1440,
      baseHeight: 900,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      transform: 'translate(0.0px,0.0px) scale(1.0000)'
    });
    expect(stageToClient(reference, { x: 720, y: 450 })).toEqual({ x: 720, y: 450 });

    const wide = fitStage(createViewport(1920, 1080, 3));
    expect(wide).toMatchObject({ scale: 1.2, offsetX: 96, offsetY: 0, viewport: { dpr: 2 } });
    expect(clientToStage(wide, { x: 1824, y: 1080 })).toEqual({ x: 1440, y: 900 });

    const narrow = fitStage(createViewport(390, 844, 1.5));
    expect(narrow).toMatchObject({
      scale: 390 / 1440,
      offsetX: 0,
      offsetY: 300.125,
      transform: 'translate(0.0px,300.1px) scale(0.2708)',
      viewport: { dpr: 1.5 }
    });
  });

  it('fits a narrower width and converts through a cached browser rect', () => {
    const stage = fitStage(createViewport(1423, 900));
    expect(stage).toMatchObject({
      scale: 1423 / 1440,
      offsetX: 0,
      offsetY: 5.3125,
      transform: 'translate(0.0px,5.3px) scale(0.9882)',
      viewport: { width: 1423 }
    });
    expect(stageToClient(stage, { x: 720, y: 450 })).toEqual({ x: 711.504, y: 449.99 });
    const browserRect = { left: 20, top: 7, width: 1423.008, height: 889.38 };
    const client = stageToClient(stage, { x: 360, y: 675 }, browserRect);
    expect(client).toEqual({ x: 375.752, y: 674.035 });
    expect(clientToStage(stage, client, browserRect)).toEqual({ x: 360, y: 675 });
  });

  it('measures the room beside the stage and grows the build into it', () => {
    expect(fitStage(createViewport(1440, 900))).toMatchObject({ bleed: 0, grow: 1 });
    expect(fitStage(createViewport(1024, 900))).toMatchObject({ bleed: 0, grow: 1 });
    // A maximised window on a 1920 screen: about 210 stage pixels on each side.
    const wide = fitStage(createViewport(1917, 927));
    expect(wide.bleed).toBeCloseTo(210.58, 2);
    expect(wide.grow).toBeCloseTo(1.2, 12);
    // The widest screens stop there, so the two sides still read as one picture.
    expect(fitStage(createViewport(3440, 1080))).toMatchObject({ bleed: 330, grow: 1.2 });
    expect(fitStage(createViewport(0, 0)).bleed).toBe(0);
  });

  it('finds a stage point inside what is drawn larger about the centre', () => {
    expect(intoGrown({ x: 720, y: 450 }, 1.2)).toEqual({ x: 720, y: 450 });
    expect(intoGrown({ x: 96, y: 90 }, 1.2)).toEqual({ x: 200, y: 150 });
    expect(intoGrown({ x: 96, y: 90 }, 1)).toEqual({ x: 96, y: 90 });
  });

  it('keeps positive fractional DPR and gives collapsed geometry a stable pointer center', () => {
    expect(createViewport(1440, 900, 0.75).dpr).toBe(0.75);
    expect(createViewport(1440, 900, 0).dpr).toBe(1);
    expect(createViewport(1440, 900, -2).dpr).toBe(1);
    expect(createViewport(1440, 900, Infinity).dpr).toBe(2);
    const collapsed = fitStage(createViewport(NaN, -100, NaN));
    expect(collapsed).toMatchObject({ scale: 0, viewport: { width: 0, height: 0, dpr: 1 } });
    expect(clientToStage(collapsed, { x: 999, y: -20 })).toEqual({ x: 720, y: 450 });
    expect(stageToClient(collapsed, { x: 720, y: 450 })).toEqual({ x: 0, y: 0 });
  });
});
