import { projectRows } from '@/data/cinematic/home-reel';
import { easeInOutCubic, easeOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { StageGeometry } from '@/lib/cinematic/types';

import { opacity, required, style } from '../frame-dom';
import { CORNER } from '../pictures/pictures-gl';
import { REEL_IMAGE_HEIGHT, REEL_IMAGE_WIDTH, reelGrowth } from '../reel/geometry';
import { LANDING } from './wave';

// The last project's picture as the reel leaves it: it beads up, hangs as a drop, falls to the middle and lands there.

/** The last project's picture where the reel leaves it, in stage units (its centre, and its size before the drum's
 * growth on a wide window). */
export const LAST = projectRows.length - 1;
const CARD = { x: 720 + projectRows[LAST].shift, y: 450, width: REEL_IMAGE_WIDTH, height: REEL_IMAGE_HEIGHT };
/** Where the picture hangs as a drop before it falls to the middle, and how wide the drop is there. */
const HANG = { x: 720, y: 262 };
const DROP = 92;
/** And as it lands. */
const LANDS = 58;
/** By this share of the splash it has gone under. */
const GONE = 0.1;

/** A pose of the drop in stage units: its centre, its box, its corners (top left, top right, bottom right, bottom
 * left), a turn and a stretch about its centre, and how soft the picture is. */
interface DropPose {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly corners: readonly [number, number, number, number];
  readonly turn: number;
  readonly stretch: readonly [number, number];
  readonly blur: number;
}

const round = (size: number) => [size, size, size, size] as const;
/** Turned an eighth, a box with three round corners and one square one is a drop with its point up. */
const tear = (size: number, point: number) => [size * (1 - point), size, size, size] as const;

/** The drop at time t: the last picture, `grown` times its base size, beads up as it rises, drips, falls and lands. */
function dropAt(t: number, grown: number): DropPose {
  const fall = segmentProgress(t, ...K.dropFall);
  if (fall <= 0) {
    // The picture rises and draws in to a bead, rounding first, then hangs and draws out at the bottom as a drip does
    // before it lets go.
    const gather = segmentProgress(t, ...K.dropGather);
    const move = easeInOutCubic(gather);
    const mean = Math.exp(lerp(Math.log(grown * Math.sqrt(CARD.width * CARD.height)), Math.log(DROP), move));
    const ratio = Math.exp(lerp(Math.log(CARD.width / CARD.height), 0, easeOutCubic(segmentProgress(gather, 0, 0.7))));
    const width = mean * Math.sqrt(ratio);
    const height = mean / Math.sqrt(ratio);
    const radius = lerp(CORNER * width, Math.min(width, height) / 2, easeOutCubic(segmentProgress(gather, 0, 0.55)));
    const drip = easeInOutCubic(segmentProgress(gather, 0.75, 1));
    return {
      x: lerp(CARD.x, HANG.x, move),
      y: lerp(CARD.y, HANG.y, move) + DROP * 0.12 * drip,
      width,
      height,
      corners: drip > 0 ? tear(radius, drip) : round(radius),
      // A bead turns unseen; the turn only shows once the point forms.
      turn: gather >= 0.72 ? 45 : 0,
      stretch: [1 - 0.06 * drip, 1 + 0.18 * drip],
      blur: 5 * Math.sin(Math.PI * segmentProgress(gather, 0.1, 0.8))
    };
  }
  // It falls as things fall, faster and faster, drawn out along its way, smaller as it goes. Then it goes flat, and
  // under.
  const size = lerp(DROP, LANDS, fall);
  const flat = easeOutCubic(segmentProgress(segmentProgress(t, ...K.bridgeSplash), 0, GONE));
  return {
    x: HANG.x,
    y: lerp(HANG.y + DROP * 0.12, LANDING.y, fall * fall),
    width: size,
    height: size,
    corners: tear(size / 2, 1 - flat),
    turn: 45,
    stretch: [lerp(0.94 - 0.16 * fall, 3.1, flat), lerp(1.18 + 0.36 * fall, 0.16, flat)],
    blur: 0
  };
}

export function createDrop(root: HTMLElement) {
  const picture = required<HTMLElement>(root, '.cin-bridge-drop-picture');
  return {
    /** `splash` is how far the splash has come, 0 to 1. */
    paint(t: number, splash: number, geometry: StageGeometry, reducedMotion: boolean) {
      const shown = reducedMotion && splash > 0 ? 0 : 1 - segmentProgress(splash, GONE * 0.35, GONE);
      opacity(root, shown);
      if (!shown) return;
      const { scale, clientRect } = geometry;
      const drop = dropAt(t, reelGrowth(geometry));
      const [width, height] = [drop.width * scale, drop.height * scale];
      const [left, top] = [clientRect.left + drop.x * scale, clientRect.top + drop.y * scale];
      style(
        root,
        'transform',
        `translate(${(left - width / 2).toFixed(1)}px,${(top - height / 2).toFixed(1)}px) scale(${drop.stretch[0].toFixed(3)},${drop.stretch[1].toFixed(3)}) rotate(${drop.turn}deg)`
      );
      style(root, 'width', `${width.toFixed(1)}px`);
      style(root, 'height', `${height.toFixed(1)}px`);
      style(root, 'borderRadius', drop.corners.map((corner) => `${(corner * scale).toFixed(1)}px`).join(' '));
      // The drop turns, and the picture in it stays upright.
      style(picture, 'transform', drop.turn ? `rotate(${-drop.turn}deg) scale(1.42)` : 'none');
      style(picture, 'filter', drop.blur > 0.05 ? `blur(${(drop.blur * scale).toFixed(2)}px)` : 'none');
      const rim = segmentProgress(t, lerp(...K.dropGather, 0.35), K.dropGather[1]);
      root.style.setProperty('--rim', rim.toFixed(3));
    }
  };
}
