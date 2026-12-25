import { projectRows } from '@/data/cinematic/home-reel';
import { clamp, easeInOutCubic, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import type { StageGeometry } from '@/lib/cinematic/types';

import { between, CENTRE, EYE, nearness, type Place, turned } from '../pictures/place';
import { REEL_IMAGE_HEIGHT, REEL_IMAGE_WIDTH, REEL_PITCH, reelDrum, reelGrowth, reelShrink } from '../reel/geometry';
import { CARDS } from './cards-motion';

/**
 * The cards do not go by with the rest of the first screen: each flies to its project's place in the list and hangs
 * there from then on. It is one picture the whole way, so nothing has to give way to anything else when it lands.
 */

/** The row of the list that each card flies to. */
export const ROWS = CARDS.map(({ project }) => projectRows.findIndex(({ slug }) => slug === project));

/** How far on its way a card is: the first project's goes first, and they land one after the other. */
export const flightOf = (share: number, row: number) =>
  easeInOutCubic(segmentProgress(share, 0.055 * row, 0.68 + 0.055 * row));

/** Away from the middle of the list a picture is a little soft, and drawn out along the way the list turns, as the far
 * cards round the name are: this much by the next row, in stage units. */
const SOFT = { smear: 5, blur: 0.7 } as const;
/** The list is looked at from nearer than the cards round the name (reel.css), so that its drum turns away more. */
const LIST_EYE = 1000;
const DEEPER = EYE / LIST_EYE;
const deeper = ([x, y, z]: Place['across'], share = 1): Place['across'] => [x, y, z * lerp(1, DEEPER, share)];

/** Where a project's picture hangs in the list, this many rows from the middle. `eye` is where it is looked at from. */
export function inList(
  distance: number,
  row: number,
  shown: number,
  touch: { readonly pitch: number; readonly yaw: number; readonly focus: number },
  geometry: StageGeometry,
  eye: { readonly x: number; readonly y: number }
): Place {
  const growth = reelGrowth(geometry);
  const { y, z, angle } = reelDrum(distance, REEL_PITCH * growth);
  const near = nearness(z * DEEPER);
  const width = REEL_IMAGE_WIDTH * growth * reelShrink(distance) * near;
  const away = Math.abs(distance);
  const off = smoothstep(clamp(away));
  const soft = (off + 0.7 * Math.max(0, away - 1)) * (1 - touch.focus);
  const { across, down, turn } = turned({ pitch: (-angle * Math.PI) / 180 + touch.pitch, yaw: touch.yaw, roll: 0 });
  return {
    x: eye.x + (CENTRE.x + projectRows[row].shift - eye.x) * near,
    y: eye.y + (y - eye.y) * near,
    z: z * DEEPER,
    width,
    height: (width * REEL_IMAGE_HEIGHT) / REEL_IMAGE_WIDTH,
    turn,
    across: deeper(across),
    down: deeper(down),
    smear: { x: 0, y: SOFT.smear * soft },
    blur: SOFT.blur * soft,
    shown
  };
}

/** How far over its line a card flies, in stage units. */
const RISES = 70;
/** On its way from one place to another. */
export function onTheWay(from: Place, to: Place, share: number): Place {
  if (share <= 0) return from;
  if (share >= 1) return to;
  const { across, down, ...place } = between(from, to, share);
  return {
    ...place,
    y: place.y - RISES * Math.sin(Math.PI * share),
    across: deeper(across, share),
    down: deeper(down, share)
  };
}
