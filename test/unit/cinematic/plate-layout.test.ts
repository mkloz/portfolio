import { describe, expect, it, vi } from 'vitest';

import { interestWords } from '@/data/cinematic/findafew';
import {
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
    }
  });

  it('sets "you" once, as a word like the others, in the row nearest where the plates meet', () => {
    const layout = prepareLogoLayout(interestWords, measure);
    const you = layout.words.filter(({ text }) => text === 'you');
    expect(you).toHaveLength(1);
    const nearest = Math.min(...layout.rows.map((y) => Math.abs(y - LOGO_NODE.y)));
    expect(Math.abs(you[0].y - LOGO_NODE.y)).toBeLessThanOrEqual(nearest + 1.78 * 3);
    expect(
      layout.glyphs.filter(({ glyph, row }) => row === you[0].row && 'you'.includes(glyph)).length
    ).toBeGreaterThanOrEqual(3);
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
    expect(new Set(measureText.mock.calls.map(([font]) => font))).toEqual(new Set([LOGO_WORD_FONT]));
  });

  it('sets no words with empty, too wide or unmeasurable vocabulary', () => {
    const empty = prepareLogoLayout([], measure);
    const wide = prepareLogoLayout(['', 'a', 'x'.repeat(500)], measure);
    const invalid = prepareLogoLayout(['none', 'zero'], (font, text) =>
      font === LOGO_WORD_FONT ? (text === 'none' ? Number.NaN : 0) : measure(font, text)
    );

    expect(empty).toEqual({ rows: expect.any(Array), words: [], glyphs: [] });
    expect(wide).toEqual(empty);
    expect(invalid).toEqual(empty);
  });
});
