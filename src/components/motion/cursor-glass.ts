import { cutAlong, pastEdges } from '@/components/glass/cut';
import { boxRound, createGlass, glassPath } from '@/components/glass/glass';
import {
  bulgeOf,
  clear,
  CLEAR_DEPTH,
  type GlassBox,
  type GlassShape,
  lens,
  LOOSE_LENS,
  skewOf,
  slab
} from '@/components/glass/glass-box';
import { createLineRim } from '@/components/glass/line-rim';
import { type Outline, POINTS, roundPoints } from '@/components/glass/outline';
import { boxOf, cornersAt, eachCorner, quadMatrix, quadPath, shiftBy } from '@/components/glass/quad';
import { clamp, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { pull, rested, spring, strain, strainOf, strainShape } from '@/lib/cinematic/spring';
import type { Point } from '@/lib/cinematic/types';

/** Alone, the drop is this wide, in pixels. */
export const DROP = 40;
/** Below this it is only the dot. */
const DROP_LEAST = 4;
/** A glass higher than this lies over a whole figure. */
const LARGE = 300;
/** The tint of a glass on an easter egg: how strong round a word, and round something as large as a letter of the name or
 * more, and the diagonals between, in pixels. */
const TINT = [1, 0.5] as const;
const TINT_FADES = [180, 360] as const;
/** How quickly the glass follows the pointer, and how it goes to a thing and takes its shape: slower, and a little past
 * it, as a drop does. */
const FOLLOW = [24, 0.74] as const;
const SETTLE = [17, 0.76] as const;
const MOULD = [14.5, 0.62] as const;
/** It takes its time over something large, and does not go past it: that would be half the window jumping. From the
 * first diagonal to the second, in pixels, it slows to this share of its pace, or to this one as it lets go. */
const VAST = [300, 900] as const;
const UNHURRIED = { takes: 0.36, leaves: 0.7 } as const;
const VAST_DAMPING = 0.94;
/** Round an outline the glass closes from where the pointer is: there it is this much quicker, and at the far end this
 * much slower. */
const CLOSES = [1.35, 0.78] as const;
/** Alone, it never lets the dot out past this share of its half width. */
const DOT_STAYS = 0.6;
/** Quick, a drop is drawn out along its way, fully at this many of its own widths a second, at most this much. */
const FULL_SPEED = 12;
const MOST_DRAWN = 0.44;
const SURFACE = [25, 0.34] as const;
/** A thing that sways is followed closely, but its map is drawn again only for a turn this large, in radians. */
const ANGLE_STEP = 0.04;

/** What the glass goes to. */
interface Goal {
  /** What it takes the shape of; without it, it is a drop at the pointer. */
  readonly held: GlassBox | null;
  /** How far that leans. */
  readonly lean: Point;
  /** How wide the drop is, and whether it is a loose one over pictures. */
  readonly drop: number;
  readonly loose: boolean;
}

/** The pointer's glass: a drop that trails the pointer on springs, or takes the shape of what that is on. */
export function createPointerGlass(ring: HTMLElement | null, pointer: Point & { readonly in: boolean }) {
  /** The glass: where its middle is, and its size and corners. */
  const at = { x: spring(pointer.x), y: spring(pointer.y) };
  const size = { width: spring(DROP), height: spring(DROP), radius: spring(DROP / 2) };
  const surface = strain();
  const turn = spring();
  /** How far each corner is from where a flat glass has it, across and down: something turned in space pulls them. */
  const skew = Array.from({ length: 8 }, () => spring());
  let skewed = false;
  /** The same for the points of an outline, and how quick each is. */
  const bulge = Array.from({ length: 2 * POINTS }, () => spring());
  const haste = new Float32Array(POINTS).fill(1);
  const points = new Float32Array(2 * POINTS);
  let bulged = false;
  /** Where the points go, and whether they are still on their way. */
  let bulgeTo: Float32Array | null = null;
  let bulging = false;
  let wrapped: Outline | null = null;
  let shape: GlassShape | null = null;
  const glass = createGlass(ring);
  /** Its rim. The box that bends the page stays upright round it, as the browser bends along the window's axes; this
   * turns. */
  const rim = document.createElement('i');
  ring?.append(rim);
  const lineRim = createLineRim(ring, true);
  /** It holds a shape now, and is not a drop. */
  let holding = false;
  let drawn = '';
  let tint = '';
  /** What the glass was last drawn from. */
  const parts = [...Object.values(at), ...Object.values(size), ...Object.values(surface), turn, ...skew];
  const last = new Float64Array(parts.length);
  let lastHeld: GlassBox | null = null;

  /** Whether the glass, at rest, would be drawn as it was. A thing that creeps along takes it with it though it rests. */
  const unchanged = (held: GlassBox | null) => {
    let same = held?.kind === lastHeld?.kind && held?.room === lastHeld?.room && held?.outline === lastHeld?.outline;
    lastHeld = held;
    parts.forEach(({ value }, i) => {
      if (last[i] === value) return;
      last[i] = value;
      same = false;
    });
    return same;
  };
  /** Only a drop is drawn out; on its way from a picture's shape it turns as it gets round. 1 is round. */
  const roundness = ({ held, drop }: Goal) => {
    const [width, height] = [size.width.value, size.height.value];
    return held ? 0 : clamp(1 - Math.abs(width - height) / (0.5 * Math.max(DROP, drop)));
  };
  /** Moves every spring on; true while any is on its way. */
  const pullTo = (goal: Goal, dt: number, reducedMotion: boolean) => {
    const { held, lean, drop } = goal;
    let moving = false;
    const { width: wide, height: high } = held ?? { width: size.width.value, height: size.height.value };
    const vast = smoothstep(segmentProgress(Math.hypot(wide, high), ...VAST));
    const paced = ([rate, damping]: readonly [number, number]) =>
      [rate * lerp(1, held ? UNHURRIED.takes : UNHURRIED.leaves, vast), lerp(damping, VAST_DAMPING, vast)] as const;
    const [mould, settle] = [paced(MOULD), paced(SETTLE)];
    const skewTo = held ? skewOf(held) : null;
    const speed = Math.hypot(at.x.speed, at.y.speed);
    const [along, across] =
      held || speed < 1
        ? [0, 0]
        : strainOf(
            at.x.speed / speed,
            at.y.speed / speed,
            MOST_DRAWN * Math.min(1, speed / (Math.max(DROP, drop) * FULL_SPEED))
          );
    for (const [value, target, [rate, damping], slack] of [
      [at.x, held ? held.x + lean.x : pointer.x, held ? settle : FOLLOW, 0.1],
      [at.y, held ? held.y + lean.y : pointer.y, held ? settle : FOLLOW, 0.1],
      [size.width, held?.width ?? drop, mould, 0.1],
      [size.height, held?.height ?? drop, mould, 0.1],
      [size.radius, held?.radius ?? drop / 2, mould, 0.1],
      [turn, held?.angle ?? 0, mould, 0.002],
      [surface.along, along, SURFACE, 0.002],
      [surface.across, across, SURFACE, 0.002]
    ] as const) {
      if (reducedMotion) Object.assign(value, { value: target, speed: 0 });
      else pull(value, target, rate, damping, dt);
      if (!rested(value, target, slack)) moving = true;
    }
    skewed = !!held?.corners;
    skew.forEach((corner, i) => {
      const target = skewTo?.[i] ?? 0;
      if (reducedMotion) Object.assign(corner, { value: target, speed: 0 });
      else if (corner.value || corner.speed || target) pull(corner, target, ...mould, dt);
      if (!rested(corner, target, 0.1)) moving = true;
      if (Math.abs(corner.value) > 0.4) skewed = true;
    });
    const line = held?.outline ?? null;
    if (held && line && line !== wrapped) {
      const away = haste.map((_, i) =>
        Math.hypot(held.x + line.points[2 * i] - pointer.x, held.y + line.points[2 * i + 1] - pointer.y)
      );
      const far = Math.max(...away);
      away.forEach((distance, i) => (haste[i] = CLOSES[0] + ((CLOSES[1] - CLOSES[0]) * distance) / far));
    }
    wrapped = line;
    bulged = !!line;
    const to = held?.outline ? bulgeOf(held.outline, held.radius) : null;
    if (bulging || to !== bulgeTo) {
      bulgeTo = to;
      bulging = false;
      bulge.forEach((point, i) => {
        const target = bulgeTo?.[i] ?? 0;
        if (reducedMotion) Object.assign(point, { value: target, speed: 0 });
        else if (point.value || point.speed || target) pull(point, target, mould[0] * haste[i >> 1], mould[1], dt);
        if (!rested(point, target, 0.1)) bulging = true;
        if (Math.abs(point.value) > 0.4) bulged = true;
      });
      moving ||= bulging;
    }
    if (!held) {
      // However quick the pointer is, its dot stays in the glass.
      const [behindX, behindY] = [at.x.value - pointer.x, at.y.value - pointer.y];
      const behind = Math.hypot(behindX, behindY);
      const lets = Math.max(0, Math.min(size.width.value, size.height.value)) * 0.5 * DOT_STAYS;
      if (roundness(goal) === 1 && behind > lets) {
        at.x.value = pointer.x + (behindX / behind) * lets;
        at.y.value = pointer.y + (behindY / behind) * lets;
      }
    }
    return moving;
  };
  /** The shape the springs give it now. */
  const shapeNow = (goal: Goal): GlassShape => {
    const round = roundness(goal);
    const pulled = strainShape(surface);
    const width = Math.round(size.width.value * (1 + (pulled.long - 1) * round));
    const height = Math.round(size.height.value * (1 + (pulled.thin - 1) * round));
    // Drawn out it is an ellipse, which corners of half its width and half its height make.
    const oval = round > 0;
    const radius = clamp(size.radius.value, 0, Math.min(width, height) / 2);
    // As it gets round again it swings upright.
    const angle = turn.value + pulled.angle * round * smoothstep(clamp((pulled.long - 1) / 0.12));
    const flat = { x: at.x.value, y: at.y.value, width, height, angle };
    const corners = skewed
      ? eachCorner(cornersAt(flat), ({ x, y }, i) => ({
          x: x + skew[2 * i].value,
          y: y + skew[2 * i + 1].value
        }))
      : undefined;
    return { ...flat, radius: oval ? -1 : radius, corners, points: bulged ? pointsOn(flat, radius) : undefined };
  };
  /** The map is drawn for the shape it is going to, and stretches on the way there. */
  const bendFor = ({ held, drop, loose }: Goal) => {
    if (held) {
      const [w, h, own] = [held.width, held.height, held.radius].map(Math.round);
      const look = held.kind === 'picture' ? slab(Math.min(w, h)) : clear(held.room ?? CLEAR_DEPTH);
      if (held.outline) glass?.outline(held.outline, look);
      else if (held.corners) glass?.sheet(held.corners, own, look);
      else glass?.shape(w, h, own, look, Math.round((held.angle ?? 0) / ANGLE_STEP) * ANGLE_STEP);
    } else if (!skewed && !bulged) {
      const wide = drop || DROP;
      glass?.shape(wide, wide, wide / 2, loose ? LOOSE_LENS : lens(wide));
    }
  };
  /** The points of the outline now, in the window. */
  const pointsOn = (
    { x, y, width, height }: { x: number; y: number; width: number; height: number },
    radius: number
  ) => {
    roundPoints(width, height, radius, points);
    for (let i = 0; i < points.length; i += 2) {
      const [u, v] = [points[i] / width + 0.5, points[i + 1] / height + 0.5];
      const pulled = (axis: 0 | 1) =>
        (1 - v) * ((1 - u) * skew[axis].value + u * skew[2 + axis].value) +
        v * (u * skew[4 + axis].value + (1 - u) * skew[6 + axis].value);
      points[i] += x + bulge[i].value + pulled(0);
      points[i + 1] += y + bulge[i + 1].value + pulled(1);
    }
    return points;
  };
  /** Puts the glass where its shape is. */
  const draw = () => {
    if (!ring || !shape) return;
    const { x, y, width, height, radius, angle, corners } = shape;
    rim.hidden = !!shape.points;
    lineRim?.show(!!shape.points);
    const faint = segmentProgress(Math.hypot(size.width.value, size.height.value), ...TINT_FADES);
    const strength = lerp(...TINT, faint).toFixed(2);
    if (strength !== tint) ring.style.setProperty('--tint', (tint = strength));
    if (shape.points) {
      cutAlong(ring, shape.points, glass, lineRim, LARGE);
      ring.style.borderRadius = '0';
      drawn = '';
      return;
    }
    const [wide, high] = boxRound(width, height, angle).map(Math.round);
    const box = corners ? boxOf(corners) : { left: x - wide / 2, top: y - high / 2, width: wide, height: high };
    const [cutX, cutY] = pastEdges(box);
    ring.style.translate = `${(box.left + cutX).toFixed(1)}px ${(box.top + cutY).toFixed(1)}px`;
    glass?.fit(Math.ceil(box.width), Math.ceil(box.height), cutX, cutY);
    const rounded = radius < 0 ? '50%' : `${radius.toFixed(1)}px`;
    const next = corners ? '' : [width, height, rounded, angle.toFixed(3), cutX, cutY].join(' ');
    if (next && next === drawn) return;
    drawn = next;
    const turned = Math.abs(angle) > 0.002;
    const own = corners && shiftBy(corners, -box.left - cutX, -box.top - cutY);
    const middle = [box.width / 2 - cutX, box.height / 2 - cutY] as const;
    const path = own
      ? quadPath(own, width, height, radius)
      : turned || cutX || cutY
        ? glassPath(...middle, width / 2, height / 2, radius, angle)
        : '';
    Object.assign(ring.style, {
      width: `${(box.width - cutX).toFixed(1)}px`,
      height: `${(box.height - cutY).toFixed(1)}px`,
      borderRadius: path ? '0' : rounded,
      clipPath: path
    });
    Object.assign(rim.style, {
      width: `${width}px`,
      height: `${height}px`,
      left: own ? '0' : `${middle[0] - width / 2}px`,
      top: own ? '0' : `${middle[1] - height / 2}px`,
      borderRadius: rounded,
      rotate: turned && !own ? `${angle.toFixed(3)}rad` : '',
      transformOrigin: own ? '0 0' : '',
      transform: own ? quadMatrix(own, width, height) : ''
    });
  };

  return {
    /** It comes in with the pointer, not from where that left. */
    enter() {
      Object.assign(at.x, { value: pointer.x, speed: 0 });
      Object.assign(at.y, { value: pointer.y, speed: 0 });
    },
    /** Pressed, it gives, and springs back past its shape. */
    press() {
      const give = holding ? 90 : size.width.value * 9;
      size.width.speed -= give;
      size.height.speed -= give;
    },
    /** What it holds was seen to move and turn from one place to another: it is there with it at once. */
    carry(from: GlassBox, to: GlassBox) {
      if (!holding) return;
      at.x.value += to.x - from.x;
      at.y.value += to.y - from.y;
      size.width.value += to.width - from.width;
      size.height.value += to.height - from.height;
      turn.value += (to.angle ?? 0) - (from.angle ?? 0);
      const [now, before] = [skewOf(to), skewOf(from)];
      skew.forEach((corner, i) => (corner.value += now[i] - before[i]));
    },
    /** Moves it on and draws it; true while it is on its way. Reads nothing from the page. */
    step(goal: Goal, dt: number, reducedMotion: boolean) {
      holding = !!goal.held;
      const moving = pullTo(goal, dt, reducedMotion);
      const there = pointer.in && Math.min(size.width.value, size.height.value) > DROP_LEAST;
      if (ring) ring.style.visibility = there ? 'visible' : 'hidden';
      if (!there) shape = null;
      if (!there || !ring || (unchanged(goal.held) && !moving && shape)) return moving;
      shape = shapeNow(goal);
      bendFor(goal);
      draw();
      return moving;
    },
    shape: () => shape,
    dispose() {
      rim.remove();
      glass?.dispose();
    }
  };
}
