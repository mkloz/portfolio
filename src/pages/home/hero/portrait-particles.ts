import { clamp } from '@/lib/cinematic/easing';

const GLYPHS = ' .,:;+=x#%@';
/** Edge particles, and those around a press, split into these greys, in the motion version's palette. */
export const SIGNAL_COLORS = ['#f2f2f2', '#9a9a9a', '#d4d4d4', '#6e6e6e'] as const;

export interface PortraitParticle {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  density: number;
  edge: number;
  /** A letter in its font, or a dot of this radius. */
  glyph: string | null;
  font: string;
  radius: number;
  /** How bright it is at rest. */
  shown: number;
  /** Which of the greys is its own. */
  signal: number;
  phase: number;
}

const particleHash = (column: number, row: number) => {
  const value = Math.sin(column * 12.9898 + row * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

/**
 * The picture as particles in a frame of this size, light where the figure is lit and none on the wall behind it.
 * They stand in their places, or scattered round them to gather from there.
 */
export function sampleParticles(image: HTMLImageElement, width: number, height: number, scattered: boolean) {
  const cell = width < 420 ? 4.1 : 4.75;
  const columns = Math.max(1, Math.ceil(width / cell));
  const rows = Math.max(1, Math.ceil(height / cell));
  const sampler = document.createElement('canvas');
  sampler.width = columns;
  sampler.height = rows;
  const context = sampler.getContext('2d', { willReadFrequently: true });
  if (!context) return null;

  context.fillStyle = '#000000';
  context.fillRect(0, 0, columns, rows);
  // Cover the frame, anchored at the top so the hair stays in.
  const scale = Math.max(columns / image.naturalWidth, rows / image.naturalHeight);
  const renderedWidth = image.naturalWidth * scale;
  context.drawImage(image, (columns - renderedWidth) / 2, 0, renderedWidth, image.naturalHeight * scale);
  const pixels = context.getImageData(0, 0, columns, rows).data;
  const luminances = Float32Array.from(
    { length: columns * rows },
    (_, i) => pixels[i * 4] * 0.2126 + pixels[i * 4 + 1] * 0.7152 + pixels[i * 4 + 2] * 0.0722
  );
  const densities = luminances.map((luminance) => clamp((luminance - 22) / 190) ** 0.9);

  const particles: PortraitParticle[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const density = densities[row * columns + column];
      const left = luminances[row * columns + Math.max(0, column - 1)];
      const right = luminances[row * columns + Math.min(columns - 1, column + 1)];
      const above = luminances[Math.max(0, row - 1) * columns + column];
      const below = luminances[Math.min(rows - 1, row + 1) * columns + column];
      const edge = Math.min(1, (Math.abs(right - left) + Math.abs(below - above)) / 185);
      const hash = particleHash(column, row);

      const inkCoverage = Math.min(1, density * 1.08 + edge * 0.34);
      if (density < 0.085 && edge < 0.28) continue;
      if (inkCoverage < 0.065) continue;
      if (density < 0.075 && edge < 0.16 && hash > inkCoverage * 4.5) continue;

      const angle = hash * Math.PI * 2;
      const scatter = scattered ? 14 + hash * 44 : 0;
      const baseX = (column + 0.5) * cell;
      const baseY = (row + 0.5) * cell;
      const weight = Math.max(density, edge * 0.78);
      const size = cell * (0.86 + weight * 0.42);
      const glyph = GLYPHS[Math.min(GLYPHS.length - 1, Math.max(1, Math.floor(weight * (GLYPHS.length - 1))))];
      particles.push({
        baseX,
        baseY,
        x: baseX + Math.cos(angle) * scatter,
        y: baseY + Math.sin(angle) * scatter,
        vx: 0,
        vy: 0,
        density,
        edge,
        glyph: density > 0.76 && edge < 0.26 && hash < 0.18 ? glyph : null,
        font: `${edge > 0.18 ? 700 : 500} ${size}px "Courier New", monospace`,
        radius: Math.max(0.68, size * Math.min(0.45, 0.11 + density * 0.31 + edge * 0.08)),
        shown: 0.48 + Math.max(density, edge * 0.55) * 0.52,
        signal: Math.floor(hash * SIGNAL_COLORS.length) % SIGNAL_COLORS.length,
        phase: hash * Math.PI * 2
      });
    }
  }

  /** How much light the picture has at a point of the frame. */
  const densityAt = (x: number, y: number) => {
    const column = Math.floor(x / cell);
    const row = Math.floor(y / cell);
    if (column < 0 || row < 0 || column >= columns || row >= rows) return 0;
    return densities[row * columns + column];
  };
  return { particles, densityAt };
}
