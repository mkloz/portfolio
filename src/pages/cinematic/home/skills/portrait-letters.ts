import { portraitData, skillGroups } from '@/data/cinematic/home-skills';
import { STAGE_HEIGHT, STAGE_WIDTH } from '@/lib/cinematic/stage';

import { type Ribbon, RIBBON_WIDTH } from './ribbon-paths';

const CELL = 8.2;
export const PORTRAIT_LANDING = 0.42;
const MID_X = STAGE_WIDTH / 2;
export const portraitPhoto = {
  width: portraitData.pw,
  height: portraitData.ph,
  x: MID_X - portraitData.pw / 2,
  y: STAGE_HEIGHT - portraitData.ph
};
export const portraitGrid = {
  width: portraitData.cols * CELL,
  height: portraitData.rows * CELL,
  x: MID_X - (portraitData.cols * CELL) / 2,
  y: STAGE_HEIGHT - portraitData.rows * CELL
};

export interface PortraitLetters {
  readonly count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly chars: string[];
  readonly size: Float32Array;
  readonly alpha: Float32Array;
  readonly delay: Float32Array;
  /** The letters' indices in the order they set off, and so land: by delay, earliest first. */
  readonly order: Uint16Array;
  readonly spread: Float32Array;
  readonly ribbon: Uint8Array;
  readonly distance: Float32Array;
}

export function createPortraitLetters(ribbons: readonly Ribbon[]): PortraitLetters {
  const { cols, rows, v } = portraitData;
  const samples = atob(v);
  const litCells: number[] = [];
  for (let i = 0; i < samples.length; i++) if (samples.charCodeAt(i)) litCells.push(i);
  const count = litCells.length;
  const chars =
    `${skillGroups.map(([, skills]) => skills.map((skill) => skill.replace(/ /g, '')).join('·')).join('·')}·`.toUpperCase();
  const letters: PortraitLetters = {
    count,
    x: new Float32Array(count),
    y: new Float32Array(count),
    chars: [],
    size: new Float32Array(count),
    alpha: new Float32Array(count),
    delay: new Float32Array(count),
    order: new Uint16Array(count),
    spread: new Float32Array(count),
    ribbon: new Uint8Array(count),
    distance: new Float32Array(count)
  };

  // The sample's Park–Miller sequence determines which letters leave together.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  litCells.forEach((cell, index) => {
    const row = Math.floor(cell / cols);
    const col = cell % cols;
    const value = (samples.charCodeAt(cell) - 1) / 254;
    const light = value * value * (3 - 2 * value);
    letters.x[index] = portraitGrid.x + (col + 0.5) * CELL;
    letters.y[index] = portraitGrid.y + (row + 0.5) * CELL;
    letters.chars.push(chars[index % chars.length]);
    letters.size[index] = CELL * (1 + 0.55 * light);
    letters.alpha[index] = 0.15 + 0.85 * Math.pow(light, 0.85);
    letters.delay[index] = 0.24 * (row / rows) + 0.06 * random();
    letters.spread[index] = (random() - 0.5) * RIBBON_WIDTH * 0.62;
    random(); // Preserve the prototype sequence after the retired per-letter twist.
  });

  letters.order.set(litCells.map((_, index) => index).sort((a, b) => letters.delay[a] - letters.delay[b] || a - b));

  // Allocate origins by on-screen ribbon length and pair by angle to limit crossing trajectories.
  let visibleLength = 0;
  const ranges = ribbons.map(({ baseX, baseY, baseArc }) => {
    let from = -1;
    let to = -1;
    for (let i = 0; i < baseX.length; i++) {
      if (baseX[i] > -60 && baseX[i] < 1500 && baseY[i] > -10 && baseY[i] < 910) {
        if (from < 0) from = baseArc[i];
        to = baseArc[i];
      }
    }
    visibleLength += to - from;
    return { from, to };
  });
  const origins: { ribbon: number; distance: number; x: number; y: number }[] = [];
  ribbons.forEach(({ baseX, baseY, baseArc }, ribbon) => {
    const { from, to } = ranges[ribbon];
    const total = baseArc[baseArc.length - 1];
    const slots = Math.round((count * (to - from)) / visibleLength);
    let sample = 0;
    for (let j = 0; j < slots; j++) {
      const distance = from + ((j + 0.5) / slots) * (to - from);
      while (sample < baseX.length - 1 && baseArc[sample + 1] < distance) sample++;
      origins.push({ ribbon, distance: distance / total, x: baseX[sample], y: baseY[sample] });
    }
  });
  while (origins.length < count) origins.push(origins[Math.floor(random() * origins.length)]);
  origins.length = count;
  const angle = (x: number, y: number) => Math.atan2(y - 600, x - MID_X);
  origins.sort((a, b) => angle(a.x, a.y) - angle(b.x, b.y));
  const order = litCells
    .map((_, index) => index)
    .sort((a, b) => angle(letters.x[a], letters.y[a]) - angle(letters.x[b], letters.y[b]));
  order.forEach((index, i) => {
    letters.ribbon[index] = origins[i].ribbon;
    letters.distance[index] = origins[i].distance;
  });
  return letters;
}
