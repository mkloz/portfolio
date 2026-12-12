import { describe, expect, it } from 'vitest';

import {
  clientToStage,
  createViewport,
  fitProjectStage,
  fitStage,
  projectContentHeight,
  projectScrollProgress,
  projectScrollScreens,
  stageToClient
} from '@/lib/cinematic/stage';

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

  it('fits the overlay from its own client width and converts through a cached browser rect', () => {
    const viewport = createViewport(1440, 900);
    const stage = fitProjectStage(viewport, 1423);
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
    expect(fitProjectStage(viewport, 0)).toEqual(fitStage(viewport));
    expect(fitProjectStage(createViewport(1920, 1080), 1903).offsetX).toBe(87.5);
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

describe('project scroll', () => {
  it('normalizes the required reference screens against the measured pin and clamps its hold', () => {
    const screens = [0, 0.55, 0.8, 1.05, 1.3, 1.7, 2.25, 2.6, 3.2, 4.5, 4.9];
    for (const height of [900, 1080]) {
      const content = projectContentHeight(height);
      for (const screen of screens) {
        expect(projectScrollScreens(projectScrollProgress(screen * height, content, height))).toBeCloseTo(screen, 14);
      }
      expect(projectScrollScreens(projectScrollProgress(-1, content, height))).toBe(0);
      expect(projectScrollScreens(projectScrollProgress(content, content, height))).toBe(4.9);
    }
  });

  it('accounts for rounded layout height and a missing scroll range', () => {
    expect(projectContentHeight(657)).toBe(3876);
    expect(projectScrollProgress(3219, 3876, 657)).toBe(1);
    expect(projectScrollProgress(0, 600, 600)).toBe(0);
    expect(projectScrollProgress(1, 600, 600)).toBe(1);
  });
});
