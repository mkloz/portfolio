// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { LOGO_CENTER_FONT, LOGO_SCALE, LOGO_WORD_FONT, prepareLogoLayout } from '@/lib/cinematic/logo/plate-layout';
import {
  createLogoPlateCache,
  drawLogo,
  type LogoDrawContext,
  type LogoRaster
} from '@/lib/cinematic/logo/plate-renderer';
import { createViewport, fitStage } from '@/lib/cinematic/stage';
import type { ProjectFrame } from '@/lib/cinematic/types';

const geometry = fitStage(createViewport(1440, 900));
const baseFrame: ProjectFrame = {
  now: 0,
  dt: 0,
  reducedMotion: false,
  progress: 0,
  screens: 0,
  direction: 0,
  geometry,
  pointer: { stage: null, smoothed: { x: 0, y: 0 } },
  intro: 1
};

function setup() {
  const layout = prepareLogoLayout(
    ['match', 'travel', 'hiking'],
    (_font, text) => Array.from(text).length * LOGO_SCALE
  );
  const rasters: LogoRaster[] = [];
  const factory = vi.fn((width: number, height: number) => {
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    const raster: LogoRaster = { image, context: { fillStyle: '', font: '', fillText: vi.fn() } };
    rasters.push(raster);
    return raster;
  });
  const cache = createLogoPlateCache(factory);
  const gradient = { addColorStop: vi.fn() };
  const glyphs: [string, number, number, string, string, number, number][] = [];
  const fills: LogoDrawContext['globalCompositeOperation'][] = [];
  const recorder = {
    globalAlpha: 1,
    font: '',
    fillStyle: '',
    globalCompositeOperation: 'source-over' as LogoDrawContext['globalCompositeOperation'],
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    fillRect: vi.fn(() => {
      fills.push(recorder.globalCompositeOperation);
    }),
    fillText: vi.fn((text: string, x: number, y: number) => {
      glyphs.push([text, x, y, recorder.font, String(recorder.fillStyle), recorder.globalAlpha, recorder.shadowBlur]);
    }),
    shadowColor: '',
    shadowBlur: 0
  };
  return { cache, factory, gradient, recorder, fills, glyphs, layout, rasters };
}

describe('Findafew canvas renderer', () => {
  it('rasterizes four plates once per effective scale or font layout and caps DPR at two', () => {
    const { factory, cache, layout, rasters } = setup();
    const plates = cache.prepare(layout, geometry);
    expect(plates.width).toBe(514);
    expect(factory.mock.calls).toEqual(Array.from({ length: 4 }, () => [514, 514]));
    expect(rasters[0].context.font).toBe('500 10.38px "Cinematic DM Sans"');
    expect(rasters[0].context.fillStyle).toBe('rgba(255,255,255,0.98)');
    expect(rasters[0].context.fillText).toHaveBeenCalledTimes(layout.words.filter((word) => word.plate === 0).length);

    const smaller = fitStage(createViewport(1024, 600));
    expect(cache.prepare(layout, smaller)).toBe(plates);
    const fullDpr = { ...geometry, viewport: { ...geometry.viewport, dpr: 3 } };
    const oversampled = cache.prepare(layout, fullDpr);
    expect(oversampled.width).toBe(1027);
    expect(cache.prepare(layout, { ...fullDpr, viewport: { ...geometry.viewport, dpr: 2 } })).toBe(oversampled);
    expect(cache.prepare({ ...layout }, fullDpr)).not.toBe(oversampled);
    cache.clear();
    cache.prepare(layout, fullDpr);
    expect(factory).toHaveBeenCalledTimes(16);
  });

  it('draws the raster rows back-to-front, masks title overlap and tracks amber proximity', () => {
    const { cache, gradient, recorder, fills, glyphs, layout } = setup();
    const plates = cache.prepare(layout, geometry);
    const pointer = { stage: { x: 235.82581041451618, y: 375.8969956414693 }, smoothed: { x: 0, y: 0 } };
    const proximity = drawLogo(recorder, { ...baseFrame, pointer }, plates);
    const bands = recorder.drawImage.mock.calls;
    expect(bands).toHaveLength(layout.rows.length * 4);
    expect(bands.filter((_, i) => i % layout.rows.length === 0).map(([image]) => plates.images.indexOf(image))).toEqual(
      [3, 1, 2, 0]
    );
    expect(bands[0].slice(1)).toEqual([
      0,
      expect.closeTo(0.40227, 10),
      514,
      expect.closeTo(13.409, 10),
      0,
      expect.closeTo(0.40227, 10),
      514,
      expect.closeTo(13.409, 10)
    ]);
    expect(fills).toEqual(['destination-out']);
    expect(recorder.createLinearGradient).toHaveBeenCalledWith(0, 603, 0, 703);
    expect(gradient.addColorStop).toHaveBeenLastCalledWith(1, 'rgba(0,0,0,0.860)');
    expect(glyphs.map(([char, , , font, color]) => [char, font, color])).toEqual(
      Array.from('you', (char) => [char, LOGO_CENTER_FONT, '#f59e0b'])
    );
    expect(glyphs[0][6]).toBeCloseTo(1.26, 12);
    expect(proximity).toEqual({ value: 0.14, moving: true });
    expect(recorder.shadowBlur).toBe(0);
    expect(recorder.globalAlpha).toBe(1);
    expect(recorder.globalCompositeOperation).toBe('source-over');
    expect(recorder.setTransform).toHaveBeenLastCalledWith(1, 0, 0, 1, 0, 0);
  });

  it('reveals the intro by row, replaces bands with falling glyphs and clears at the hand-off', () => {
    const { cache, recorder, fills, glyphs, layout } = setup();
    const plates = cache.prepare(layout, geometry);
    drawLogo(recorder, { ...baseFrame, intro: 0.25 }, plates);
    expect(recorder.drawImage.mock.calls.length).toBeGreaterThan(0);
    expect(recorder.drawImage.mock.calls.length).toBeLessThan(layout.rows.length * 4);
    expect(glyphs[0][5]).toBeCloseTo(0.0625, 12);

    glyphs.length = 0;
    recorder.drawImage.mockClear();
    const proximity = drawLogo(recorder, { ...baseFrame, screens: 0.55 }, plates, 0.14);
    expect(proximity.value).toBeCloseTo(0.1204, 12);
    expect(recorder.drawImage.mock.calls.length).toBeGreaterThan(0);
    expect(glyphs.some(([, , , font]) => font === LOGO_WORD_FONT)).toBe(true);
    expect(
      glyphs
        .slice(-3)
        .map(([char]) => char)
        .join('')
    ).toBe('you');
    expect(glyphs.at(-1)?.[5]).toBeCloseTo(0.1923076923076923, 12);

    glyphs.length = 0;
    fills.length = 0;
    recorder.drawImage.mockClear();
    expect(drawLogo(recorder, { ...baseFrame, screens: 1.3 }, plates, proximity.value)).toEqual({
      value: proximity.value,
      moving: false
    });
    expect(recorder.clearRect).toHaveBeenLastCalledWith(0, 0, 1440, 900);
    expect(recorder.drawImage).not.toHaveBeenCalled();
    expect(glyphs).toEqual([]);
    expect(fills).toEqual([]);
  });

  it('drops existing pointer tilt and center proximity immediately when reduced motion turns on', () => {
    const { cache, recorder, glyphs, layout } = setup();
    const plates = cache.prepare(layout, geometry);
    const reduced = { ...baseFrame, reducedMotion: true };
    drawLogo(recorder, reduced, plates);
    const neutralTransforms = recorder.setTransform.mock.calls.slice();
    const neutralGlyphs = glyphs.slice();
    const pointer = { stage: { x: 238, y: 376 }, smoothed: { x: -0.5, y: -0.25 } };
    const near = drawLogo(recorder, { ...baseFrame, pointer }, plates);
    expect(near.value).toBeGreaterThan(0);
    expect(near.moving).toBe(true);

    recorder.setTransform.mockClear();
    glyphs.length = 0;
    expect(drawLogo(recorder, { ...reduced, pointer }, plates, near.value)).toEqual({ value: 0, moving: false });
    expect(recorder.setTransform.mock.calls).toEqual(neutralTransforms);
    expect(glyphs).toEqual(neutralGlyphs);

    expect(drawLogo(recorder, { ...reduced, screens: 0.81, pointer }, plates, near.value)).toEqual({
      value: 0,
      moving: false
    });
  });
});
