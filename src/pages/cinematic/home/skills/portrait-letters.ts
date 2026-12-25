import { portraitData, skillGroups } from '@/data/cinematic/home-skills';
import { STAGE_HEIGHT, STAGE_WIDTH } from '@/lib/cinematic/stage';

import { type Ribbon, RIBBON_WIDTH } from './ribbon-paths';

/** The portrait is set in the names of the skills, line under line. A line is this high, and its capitals fill this much
 * of it; between two letters there is this much more than the face leaves. */
export const PORTRAIT_LINE = 11.4;
const FILLED = 0.9;
const TRACKING = 0.55;
/** A sample of the photo's light, in `portraitData`, is this large. */
const SAMPLE = 8.2;
export const PORTRAIT_LANDING = 0.42;
const MID_X = STAGE_WIDTH / 2;
export const portraitPhoto = {
  width: portraitData.pw,
  height: portraitData.ph,
  x: MID_X - portraitData.pw / 2,
  y: STAGE_HEIGHT - portraitData.ph
};

export interface PortraitLetters {
  readonly count: number;
  /** The size of the type, and the middle of each letter and its share of the line. */
  readonly size: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly width: Float32Array;
  readonly chars: string[];
  /** How light the photo is there. The landed letters have its own tones (portrait-art.ts); in flight each has one. */
  readonly alpha: Float32Array;
  readonly delay: Float32Array;
  /** The letters' indices in the order they set off, and so land: by delay, earliest first. */
  readonly order: Uint16Array;
  readonly spread: Float32Array;
  readonly ribbon: Uint8Array;
  readonly distance: Float32Array;
}

/** The face the letters are in, in shares of its size. */
export interface PortraitFace {
  readonly capital: number;
  advance(char: string): number;
}

export function createPortraitLetters(ribbons: readonly Ribbon[], face: PortraitFace): PortraitLetters {
  const { cols, rows, v } = portraitData;
  const samples = atob(v);
  /** From 0 to 1, or -1 beside the figure. */
  const lightAt = (x: number, y: number) => {
    const col = Math.floor((x - MID_X) / SAMPLE + cols / 2);
    const row = Math.floor((y - STAGE_HEIGHT) / SAMPLE + rows);
    if (col < 0 || row < 0 || col >= cols || row >= rows) return -1;
    return (samples.charCodeAt(row * cols + col) - 1) / 254;
  };
  const text =
    `${skillGroups.map(([, skills]) => skills.map((skill) => skill.replace(/ /g, '')).join('·')).join('·')}·`.toUpperCase();
  const size = (PORTRAIT_LINE * FILLED) / face.capital;
  const set: { char: string; x: number; y: number; width: number; light: number }[] = [];
  const right = portraitPhoto.x + portraitPhoto.width;
  for (let y = portraitPhoto.y + PORTRAIT_LINE / 2; y < STAGE_HEIGHT; y += PORTRAIT_LINE) {
    for (let from = portraitPhoto.x; from < right;) {
      const char = text[set.length % text.length];
      const width = face.advance(char) * size + TRACKING;
      const x = from + width / 2;
      from += width;
      // The words go on from one side of a gap to the other. A letter partly on the figure is cut by its edge.
      const light = Math.max(lightAt(x, y), lightAt(x - width / 2, y), lightAt(x + width / 2, y));
      if (light >= 0) set.push({ char, x, y, width, light });
    }
  }
  const count = set.length;
  const letters: PortraitLetters = {
    count,
    size,
    x: Float32Array.from(set, ({ x }) => x),
    y: Float32Array.from(set, ({ y }) => y),
    width: Float32Array.from(set, ({ width }) => width),
    chars: set.map(({ char }) => char),
    alpha: Float32Array.from(set, ({ light }) => Math.min(1, 0.14 + 1.2 * light)),
    delay: new Float32Array(count),
    order: new Uint16Array(count),
    spread: new Float32Array(count),
    ribbon: new Uint8Array(count),
    distance: new Float32Array(count)
  };

  // A Park–Miller sequence, so that the same letters leave together each time.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  set.forEach(({ y }, index) => {
    letters.delay[index] = (0.24 * (y - portraitPhoto.y)) / portraitPhoto.height + 0.06 * random();
    letters.spread[index] = (random() - 0.5) * RIBBON_WIDTH * 0.62;
  });

  letters.order.set(set.map((_, index) => index).sort((a, b) => letters.delay[a] - letters.delay[b] || a - b));

  // Allocate origins by on-screen ribbon length and pair by angle to limit crossing trajectories.
  let visibleLength = 0;
  const ranges = ribbons.map(({ baseX, baseY }) => {
    let from = -1;
    let to = -1;
    for (let i = 0; i < baseX.length; i++) {
      if (baseX[i] > -60 && baseX[i] < 1500 && baseY[i] > -10 && baseY[i] < 910) {
        if (from < 0) from = i;
        to = i;
      }
    }
    visibleLength += to - from;
    return { from, to };
  });
  const origins: { ribbon: number; distance: number; x: number; y: number }[] = [];
  ribbons.forEach(({ baseX, baseY, length }, ribbon) => {
    const { from, to } = ranges[ribbon];
    const slots = Math.round((count * (to - from)) / visibleLength);
    for (let j = 0; j < slots; j++) {
      const step = from + ((j + 0.5) / slots) * (to - from);
      const sample = Math.floor(step);
      origins.push({ ribbon, distance: step / length, x: baseX[sample], y: baseY[sample] });
    }
  });
  while (origins.length < count) origins.push(origins[Math.floor(random() * origins.length)]);
  origins.length = count;
  const angle = ({ x, y }: { x: number; y: number }) => Math.atan2(y - 600, x - MID_X);
  origins.sort((a, b) => angle(a) - angle(b));
  const order = set.map((_, index) => index).sort((a, b) => angle(set[a]) - angle(set[b]));
  order.forEach((index, i) => {
    letters.ribbon[index] = origins[i].ribbon;
    letters.distance[index] = origins[i].distance;
  });
  return letters;
}
