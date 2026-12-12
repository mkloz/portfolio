import { describe, expect, it, vi } from 'vitest';

import { interestWords } from '@/data/cinematic/findafew';
import {
  LOGO_CENTER_FONT,
  LOGO_NODE,
  LOGO_PLATE_MAX,
  LOGO_PLATE_MIN,
  LOGO_SCALE,
  LOGO_WORD_FONT,
  prepareLogoLayout
} from '@/lib/cinematic/logo/plate-layout';

const measure = (_font: string, text: string) => Array.from(text).length * LOGO_SCALE;

describe('Findafew plate layout', () => {
  it('lays out the approved words plate by plate and orders glyphs for a left-to-right, top-to-bottom fall', () => {
    const layout = prepareLogoLayout(interestWords, measure);

    expect(layout.rows).toHaveLength(38);
    expect(layout.rows[0]).toBe(18.185);
    expect(layout.rows.at(-1)).toBeCloseTo(103.285, 10);
    expect(new Set(layout.words.map((word) => word.plate))).toEqual(new Set([0, 1, 2, 3]));
    expect(layout.words[0]).toEqual({
      plate: 0,
      row: 0,
      x: expect.closeTo(45.68, 10),
      y: layout.rows[0],
      text: 'investing'
    });
    expect(layout.glyphs).toEqual([...layout.glyphs].sort((a, b) => a.row - b.row || a.x - b.x));

    for (const { x, y, row, text } of layout.words) {
      expect(x).toBeGreaterThanOrEqual(LOGO_PLATE_MIN);
      expect(x + text.length).toBeLessThan(LOGO_PLATE_MAX + 0.01);
      expect(y).toBe(layout.rows[row]);
      expect(Math.hypot(x - LOGO_NODE.x, y - 1.78 * 0.36 - LOGO_NODE.y)).toBeGreaterThan(11.6);
    }
  });

  it('keeps advance for spaces and lays out astral characters as single glyphs', () => {
    const measureText = vi.fn(measure);
    const layout = prepareLogoLayout(['A 🚲'], measureText);
    const word = layout.words[0];
    const glyphs = layout.glyphs.filter(
      ({ x, row, plate }) => row === word.row && plate === word.plate && x >= word.x && x < word.x + 3
    );

    expect(word.text).toBe('a 🚲');
    expect(glyphs.map(({ x, glyph }) => [x - word.x, glyph])).toEqual([
      [0, 'a'],
      [2, '🚲']
    ]);
    expect(measureText.mock.calls.filter(([font, text]) => font === LOGO_WORD_FONT && text === ' ')).toHaveLength(1);
    expect(measureText.mock.calls.filter(([font]) => font === LOGO_CENTER_FONT)).toEqual([
      [LOGO_CENTER_FONT, 'y'],
      [LOGO_CENTER_FONT, 'o'],
      [LOGO_CENTER_FONT, 'u']
    ]);
  });

  it('keeps the center metrics with empty, too wide or unmeasurable vocabulary', () => {
    const empty = prepareLogoLayout([], measure);
    const wide = prepareLogoLayout(['', 'a', 'x'.repeat(500)], measure);
    const invalid = prepareLogoLayout(['none', 'zero'], (font, text) =>
      font === LOGO_WORD_FONT ? (text === 'none' ? Number.NaN : 0) : measure(font, text)
    );

    expect(empty).toEqual({ rows: expect.any(Array), words: [], glyphs: [], centerAdvances: [5.3, 5.3, 5.3] });
    expect(wide).toEqual(empty);
    expect(invalid).toEqual(empty);
  });
});
