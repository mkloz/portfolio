import { skillGroups } from '@/data/cinematic/home-skills';

import type { Ribbon } from './ribbon-paths';

export const RIBBON_FONT_SIZE = 24;
export const ATLAS_FONT_SIZE = 96;
export const ATLAS_HEIGHT = 124;
export const GLYPH_SPACING = 1.1;
export const SKILLS_FONT = `400 ${ATLAS_FONT_SIZE}px 'Cinematic Anton'`;
const alphabet = Array.from(
  new Set(`${skillGroups.map(([name, items]) => `${name} ${items.join(' · ')}`).join(' · ')} ·`.toUpperCase())
);

interface Glyph {
  readonly x: number;
  readonly width: number;
  readonly advance: number;
}

export interface GlyphAtlas {
  readonly white: HTMLCanvasElement;
  readonly black: HTMLCanvasElement;
  readonly glyphs: ReadonlyMap<string, Glyph>;
  /** How high its capitals are, as a share of its size. */
  readonly capital: number;
}

export function createGlyphAtlas(font: string, ribbons: readonly Ribbon[]): GlyphAtlas | null {
  const white = document.createElement('canvas');
  const black = document.createElement('canvas');
  const light = white.getContext('2d');
  const dark = black.getContext('2d');
  if (!light || !dark) return null;

  light.font = font;
  const capital = light.measureText('H').actualBoundingBoxAscent / ATLAS_FONT_SIZE;
  let width = 4;
  const glyphs = new Map<string, Glyph>();
  for (const char of alphabet) {
    const advance = light.measureText(char).width;
    glyphs.set(char, { x: width, width: Math.ceil(advance) + 8, advance });
    width += Math.ceil(advance) + 14;
  }
  white.width = black.width = width;
  white.height = black.height = ATLAS_HEIGHT;
  light.font = font;
  light.textBaseline = 'middle';
  light.textAlign = 'center';
  light.fillStyle = '#fff';
  glyphs.forEach((glyph, char) => light.fillText(char, glyph.x + glyph.width / 2, ATLAS_HEIGHT / 2 + 3));

  dark.drawImage(white, 0, 0);
  dark.globalCompositeOperation = 'source-in';
  dark.fillStyle = '#0b0b0b';
  dark.fillRect(0, 0, width, ATLAS_HEIGHT);
  for (const ribbon of ribbons) {
    ribbon.period = ribbon.text.reduce(
      (total, { char }) =>
        total + ((glyphs.get(char)?.advance ?? 0) * RIBBON_FONT_SIZE) / ATLAS_FONT_SIZE + GLYPH_SPACING,
      0
    );
  }
  return { white, black, glyphs, capital };
}

export function releaseGlyphAtlas(atlas: GlyphAtlas) {
  atlas.white.width = 0;
  atlas.black.width = 0;
}
