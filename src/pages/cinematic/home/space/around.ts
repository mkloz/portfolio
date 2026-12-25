import { hangKey, hangPicture, nearnessOf, type Place, swayOf, type Turn } from '@/components/space/hang';
import type { Pile } from '@/components/space/pile';
import { clamp, lerp } from '@/lib/cinematic/easing';
import type { HomeFrame } from '@/lib/cinematic/types';

/**
 * What hangs in the dark round a section, as the pictures do round the name at the start: something of the section's own,
 * far enough behind it to be soft and dim, that goes by as the page is scrolled and gives to the pointer.
 */
interface Hung {
  readonly at: Place;
  readonly turn: Turn;
}

/** On a wider window what hangs at the sides moves out with them. */
const outward = (x: number, frame: HomeFrame) => x + Math.sign(x) * frame.geometry.bleed * clamp(Math.abs(x) / 700);

/** Loose keys, like those on the modules' board, turning slowly round it. */
const KEYS: readonly Hung[] = [
  { at: [-820, 330, -500], turn: [0.7, 0.5, -0.5] },
  { at: [760, -330, -700], turn: [-0.6, 0.7, 0.4] },
  { at: [900, 260, -420], turn: [0.9, -0.5, 0.7] },
  { at: [-560, -520, -1100], turn: [-0.8, -0.4, 0.9] },
  { at: [420, 620, -1300], turn: [0.4, 0.9, -0.2] },
  { at: [1250, -40, -1500], turn: [-0.3, -0.8, -0.9] },
  { at: [-1350, 40, -1600], turn: [0.8, 0.9, 0.2] }
];

export function hangKeys(pile: Pile, frame: HomeFrame, shown: number, passed: number) {
  KEYS.forEach(({ at: [x, y, z], turn: [pitch, yaw, roll] }, i) =>
    hangKey(pile, i, [outward(x, frame), y - 520 * passed, z], [pitch - 0.9 * passed, yaw, roll + 0.9 * passed], {
      shown
    })
  );
}

/** The pairs that the matching looks at are squares; these are the ones it has not come to, out of focus. They keep to
 * the sides, clear of its words. */
const PAIRS: readonly (Hung & { readonly size: number })[] = [
  { at: [770, -430, -500], turn: [0.3, 0.5, 0.3], size: 210 },
  { at: [980, 200, -760], turn: [-0.4, 0.3, -0.5], size: 260 },
  { at: [-900, -260, -640], turn: [0.3, -0.5, -0.4], size: 230 },
  { at: [-1050, 560, -800], turn: [-0.4, -0.3, 0.6], size: 270 },
  { at: [-1180, -900, -1200], turn: [0.5, 0.2, 0.2], size: 240 },
  { at: [1060, 860, -1050], turn: [-0.5, 0.4, 0.8], size: 270 },
  { at: [1500, -480, -1500], turn: [0.2, 0.6, -0.3], size: 300 },
  { at: [-1560, 180, -1400], turn: [-0.2, -0.6, 0.3], size: 290 }
];

export function hangPairs(pile: Pile, frame: HomeFrame, shown: number, passed: number) {
  if (shown <= 0) return;
  pile.view = pile.air;
  PAIRS.forEach(({ at: [x, y, z], turn, size }, i) => {
    const near = nearnessOf(z);
    pile.sheet({
      x: outward(x, frame),
      y: y - 460 * passed,
      z,
      width: size,
      height: size,
      corner: 0.16 * size,
      pitch: turn[0] + 1.6 * swayOf(pile, i, 0),
      yaw: turn[1] + 1.6 * swayOf(pile, i, 1),
      roll: turn[2] + swayOf(pile, i, 2) + 0.4 * passed,
      tone: lerp(0.09, 0.24, near),
      alpha: shown,
      soft: lerp(26, 9, near)
    });
  });
}

/** Findafew's own pictures, round the window that it is being built in. */
export const FINDAFEW_PICTURES = [
  'demo-mobile-preview',
  'showcase-discover',
  'showcase-your-group',
  'showcase-findafew',
  'showcase-plans-near-you',
  'showcase-talk-it-through'
] as const;
const PICTURES: readonly (Hung & { readonly width: number; readonly height: number })[] = [
  { at: [-930, 120, -620], turn: [0.12, 0.42, -0.1], width: 330, height: 586 },
  { at: [880, -390, -700], turn: [-0.2, -0.36, 0.1], width: 760, height: 428 },
  { at: [1040, 330, -560], turn: [0.16, -0.4, -0.12], width: 640, height: 360 },
  { at: [-760, -560, -1150], turn: [-0.26, 0.3, 0.14], width: 860, height: 484 },
  { at: [-420, 760, -1000], turn: [0.36, 0.2, 0.09], width: 800, height: 450 },
  { at: [380, 830, -1400], turn: [0.4, -0.16, -0.1], width: 900, height: 506 }
];

export function hangPictures(pile: Pile, frame: HomeFrame, shown: number, passed: number, lit: number) {
  PICTURES.forEach(({ at: [x, y, z], turn, width, height }, i) =>
    hangPicture(pile, i, [outward(x, frame), y - 420 * passed, z], turn, { shown, width, height, picture: i, lit })
  );
}
