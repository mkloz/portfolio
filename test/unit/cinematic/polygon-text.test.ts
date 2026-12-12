import { describe, expect, it } from 'vitest';

import { featureLabels } from '@/data/cinematic/findafew';
import { fitPolygonText, getPolygonTextRoom, measurePolygonText } from '@/lib/cinematic/geometry/polygon-text';

const measure = (text: string) => text.length * 50;

describe('polygon text fitting', () => {
  it('keeps exact word order, existing spaces and attainable line counts', () => {
    const lines = (name: string) =>
      measurePolygonText(name, measure).map((option) => option.lines.map((line) => line.text));
    expect(lines(featureLabels[9])).toEqual([
      ['Invites by link or QR code'],
      ['Invites by link', 'or QR code'],
      ['Invites by', 'link or', 'QR code']
    ]);
    expect(lines(featureLabels[0])).toEqual([['Groups formed for you'], ['Groups formed', 'for you']]);
    expect(lines(' A  B ')).toEqual([[' A  B '], [' A ', 'B '], [' A', ' B', '']]);
    expect(lines('')).toEqual([['']]);
  });

  it('caches measured prefix widths, with the reference Unicode indexing', () => {
    const kerning = measurePolygonText('AVX', (value) => (value === 'AV' ? 159 : value.length * 90));
    expect(kerning[0].lines[0]).toEqual({ text: 'AVX', width: 2.7, advances: [0, 0.9, 1.59] });

    const measured: string[] = [];
    const options = measurePolygonText('A🦊Z', (value) => {
      measured.push(value);
      return measure(value);
    });
    expect(measured).toEqual(['A🦊Z', '', 'A', 'A\uD83E']);
    expect(options[0].lines[0]).toEqual({ text: 'A🦊Z', width: 2, advances: [0, 0.5, 1] });
    expect(fitPolygonText(options, { width: 100, height: 60 }, undefined, 0, false)).toEqual({
      optionIndex: 0,
      fontSize: 26
    });
    expect(measured).toHaveLength(4);
  });

  it('samples the center and both edge chords before fitting', () => {
    const rectangle = (height: number) => [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: height },
      { x: 0, y: height }
    ];
    expect(getPolygonTextRoom(rectangle(32))).toEqual({ center: { x: 50, y: 16 }, width: 70, height: 13.44 });
    expect(getPolygonTextRoom(rectangle(31))?.width).toBe(0);
    expect(getPolygonTextRoom([])).toBeUndefined();
  });

  it('picks the first full-size fit and retains the earlier choice within the hysteresis thresholds', () => {
    const options = measurePolygonText('Mary Anne', measure);
    const fit = (width: number, previousSize?: number, reducedMotion = false) =>
      fitPolygonText(
        options,
        { width, height: 70 },
        previousSize === undefined ? undefined : { optionIndex: 0, fontSize: previousSize },
        0.016,
        reducedMotion
      );

    expect(fit(117)).toEqual({ optionIndex: 0, fontSize: 26 });
    expect(fit(115)).toEqual({ optionIndex: 1, fontSize: 26 });
    expect(fit(115, 26)).toEqual({ optionIndex: 0, fontSize: 26 });
    expect(fit(112, 26)).toEqual({ optionIndex: 1, fontSize: 26 });
    expect(fit(115, 24)).toEqual({ optionIndex: 1, fontSize: Math.fround(24.32) });
    expect(fit(115, 24, true)).toEqual({ optionIndex: 1, fontSize: 26 });
  });

  it('shrinks to the largest fit, keeps tie order and hides when the cell has too little room', () => {
    const options = measurePolygonText('Mary Anne', measure);
    const fit = (width: number, height: number) => fitPolygonText(options, { width, height }, undefined, 0, false);

    expect(fit(90, 48)).toEqual({ optionIndex: 0, fontSize: 20 });
    expect(fit(90, 56)).toEqual({ optionIndex: 1, fontSize: Math.fround(56 / 2.4) });
    expect(fit(24, 10)).toEqual({ optionIndex: 0, fontSize: 13 });
    expect(fit(23.99, 70)).toBeUndefined();
    expect(fit(100, 9.99)).toBeUndefined();
  });
});
