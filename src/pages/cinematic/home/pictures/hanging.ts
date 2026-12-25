import { clamp, dampingFactor, lerp } from '@/lib/cinematic/easing';
import { pull, rested, spring } from '@/lib/cinematic/spring';
import type { Point } from '@/lib/cinematic/types';

import type { DrawnCard } from './pictures-gl';
import { type Place, smearOf } from './place';

/** What the pointer and its own movement do to a picture that hangs in the film, wherever that is. */

/** From here the glass covers its picture whole. */
const GLAZED = 0.985;
/** Drawn out, it is so quickly, and comes together again slowly, per second. */
const DRAWN_OUT = [22, 7] as const;

export interface Hanging {
  readonly pitch: ReturnType<typeof spring>;
  readonly yaw: ReturnType<typeof spring>;
  /** 1 when it is held up to the visitor: flat and whole. */
  readonly flat: ReturnType<typeof spring>;
  /** 1 when it is looked at: it comes together. */
  readonly focus: ReturnType<typeof spring>;
  readonly colour: ReturnType<typeof spring>;
  /** Where on it the pointer came, and then where it left. */
  touch: Point;
  place: Place | null;
  /** How far its movement draws it out now. */
  smear: { x: number; y: number };
  /** When its picture was first there to be drawn. */
  since: number;
}

export const newHanging = (): Hanging => ({
  pitch: spring(),
  yaw: spring(),
  flat: spring(),
  focus: spring(),
  colour: spring(),
  touch: { x: 0, y: 0 },
  place: null,
  smear: { x: 0, y: 0 },
  since: Infinity
});

interface Answer {
  readonly pitch: number;
  readonly yaw: number;
  readonly flat: number;
  /** It is the one pointed at. */
  readonly looked: boolean;
  /** It has its full colours for another reason. */
  readonly lit?: boolean;
}

/** Moves it on towards the answer; returns whether it is still on its way. */
export function answer(hanging: Hanging, to: Answer, dt: number, reducedMotion: boolean): boolean {
  const { looked } = to;
  let moving = false;
  for (const [part, target, rate, damping] of [
    [hanging.yaw, to.yaw, 9, 0.75],
    [hanging.pitch, to.pitch, 9, 0.75],
    [hanging.flat, to.flat, 20, 1],
    [hanging.focus, looked ? 1 : 0, looked ? 13 : 6, 1],
    [hanging.colour, looked || to.lit ? 1 : 0, looked ? 13 : 4, 1]
  ] as const) {
    if (reducedMotion) part.value = target;
    else if (!rested(part, target, 0.002)) {
      pull(part, target, rate, damping, dt);
      moving = true;
    }
  }
  return moving;
}

/** The glass spreads from where it was touched, and goes back to where it was left. */
export function touched(hanging: Hanging, at: Point, came: boolean) {
  if (came || hanging.focus.value > GLAZED) hanging.touch = at;
}

/** A jump to another part of the film is a cut, not a movement: so far, in stage units, in one frame. */
const CUT = 700;

/** Puts it in its new place, drawn out along its way there, by so much of what a camera would see, and by whatever else
 * pushes it, in stage units; returns whether it still comes together. */
export function moveTo(
  hanging: Hanging,
  place: Place,
  dt: number,
  reducedMotion: boolean,
  { push, spread = 1 }: { readonly push?: Point; readonly spread?: number } = {}
): boolean {
  const { place: before, smear } = hanging;
  hanging.place = place;
  if (reducedMotion) {
    smear.x = smear.y = 0;
    return false;
  }
  if (!dt) return false;
  const [dx, dy] = before ? [place.x - before.x, place.y - before.y] : [0, 0];
  const drawn = Math.hypot(dx, dy) > CUT ? { x: 0, y: 0 } : smearOf({ x: dx / dt, y: dy / dt });
  const want = { x: spread * drawn.x + (push?.x ?? 0), y: spread * drawn.y + (push?.y ?? 0) };
  const growing = Math.hypot(want.x, want.y) > Math.hypot(smear.x, smear.y);
  const follow = dampingFactor(dt, DRAWN_OUT[growing ? 0 : 1]);
  smear.x += (want.x - smear.x) * follow;
  smear.y += (want.y - smear.y) * follow;
  if (Math.abs(smear.x) + Math.abs(smear.y) >= 0.15) return true;
  smear.x = smear.y = 0;
  return false;
}

/** As it is drawn. At rest it has so much of its colours and its light, and pointed at all of both. */
export function drawn(
  { place, smear, touch, focus, flat, colour }: Hanging,
  picture: string,
  rest: { readonly colour: number; readonly light: number },
  more?: Partial<DrawnCard>
): DrawnCard | null {
  if (!place || place.shown <= 0) return null;
  const looked = clamp(colour.value);
  return {
    picture,
    place,
    smear: { x: place.smear.x + smear.x, y: place.smear.y + smear.y },
    colour: lerp(rest.colour, 1, looked),
    light: lerp(rest.light, 1, looked),
    touch,
    glass: clamp(focus.value) * (1 - clamp(flat.value)),
    ...more
  };
}
