import { clamp, dampingFactor, lerp } from '@/lib/cinematic/easing';
import { pull, rested, spring, strain, strainOf, strainShape } from '@/lib/cinematic/spring';
import type { Point } from '@/lib/cinematic/types';

/**
 * The paragraph's full stop, kicked. It flies off with weight, bounces off the window's sides, the strips and the
 * lines of words, rolls to a stop, gathers itself and hops back to the end of the sentence. Lengths are in stage
 * units, times in seconds.
 */

const GRAVITY = 2500;
/** What a bounce gives back, off something level and off something upright, and what is kept along the surface. */
const BOUNCE = 0.62;
const SIDE_BOUNCE = 0.74;
const SLIP = 0.93;
/** Slower than this it no longer leaves the ground, and rolls. */
const ROLLS_UNDER = 105;
const ROLLING_DRAG = 430;
/** It rolls off a line of words, never comes to rest on one. */
const ROLLS_OFF = 240;
/** Its radius in flight, a little more than in the sentence. */
const RADIUS = 5;
const STEP = 1 / 480;
/** It heads back once it has all but stopped, or has been away this long. */
const STOPPED = 26;
const MOST_AWAY = 5;
const SITS = 0.2;
const CROUCHES = 0.12;
/** How quickly its shape answers, and how much it wobbles after. */
const SHAPE = [62, 0.3] as const;
/** At this speed it is drawn out the most. */
const FULL_SPEED = 2600;
const MOST_DRAWN = 0.7;

export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Where it can go: the window's sides, the strips above and below, and the lines of words in between. */
export interface Room extends Box {
  readonly lines: readonly Box[];
}

/** It came down on a line of words, or up under one, this fast (down is positive). */
type OnHit = (x: number, y: number, speed: number) => void;

export interface FullStop {
  /** Away from its place, or not yet settled back in it. */
  loose(): boolean;
  /** Where its middle is, measured from its place, and how much of its larger size in flight it has, 0 to 1. */
  readonly at: { readonly x: number; readonly y: number; readonly size: number };
  /** Drawn out along its way, or flattened by a bounce. */
  shape(): ReturnType<typeof strainShape>;
  kick(vx: number, vy: number): void;
  /** Two small hops on the spot, to say it is not only a full stop. */
  beckon(): void;
  /** The film moves on: come back at once. */
  recall(): void;
  /** It is in its place, with no way back to show. */
  rest(): void;
  /** One frame; `home` is its place in the sentence. Returns whether it still moves. */
  step(dt: number, home: Point, room: Room, onHit: OnHit): boolean;
}

export function createFullStop(): FullStop {
  let state: 'home' | 'flies' | 'sits' | 'hops' | 'lands' | 'recalled' = 'home';
  /** Seconds in this state, and since it left. */
  let since = 0;
  let away = 0;
  const at = { x: 0, y: 0, size: 0 };
  const ball = { x: 0, y: 0, vx: 0, vy: 0 };
  let hop = { x: 0, y: 0, time: 1 };
  const landing = spring();
  const shape = strain();

  const enter = (next: typeof state) => {
    state = next;
    since = 0;
  };
  /** A blow along (x, y), a unit vector, flattens it that way for a moment. */
  const flatten = (x: number, y: number, speed: number) => {
    const [along, across] = strainOf(x, y, -46 * clamp(speed / 900));
    shape.along.speed += along;
    shape.across.speed += across;
  };
  /** Off a surface that faces (nx, ny). Returns how fast it came in. */
  const bounce = (nx: number, ny: number) => {
    const into = -(ball.vx * nx + ball.vy * ny);
    if (into <= 0) return 0;
    if (nx) {
      ball.vx = nx * into * SIDE_BOUNCE;
      ball.vy *= SLIP;
    } else {
      ball.vy = ny * into * BOUNCE;
      ball.vx *= SLIP;
    }
    if (into > ROLLS_UNDER) flatten(nx, ny, into);
    return into;
  };

  const meetLine = (line: Box, onHit: OnHit) => {
    const dx = ball.x - clamp(ball.x, line.left, line.right);
    const dy = ball.y - clamp(ball.y, line.top, line.bottom);
    if ((!dx && !dy) || Math.hypot(dx, dy) >= RADIUS) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      ball.x = (dx < 0 ? line.left : line.right) + Math.sign(dx) * RADIUS;
      bounce(Math.sign(dx), 0);
      return;
    }
    const down = dy < 0;
    ball.y = down ? line.top - RADIUS : line.bottom + RADIUS;
    if (down && ball.vy < ROLLS_UNDER) {
      const way = Math.sign(ball.vx) || (ball.x < (line.left + line.right) / 2 ? -1 : 1);
      ball.vx = way * Math.max(Math.abs(ball.vx), ROLLS_OFF);
      ball.vy = Math.min(0, ball.vy);
      return;
    }
    const speed = bounce(0, Math.sign(dy));
    if (speed) onHit(ball.x, ball.y, down ? speed : -speed);
  };

  const fly = (dt: number, room: Room, onHit: OnHit) => {
    for (let left = dt; left > 0; left -= STEP) {
      const step = Math.min(STEP, left);
      ball.vy += GRAVITY * step;
      ball.x += ball.vx * step;
      ball.y += ball.vy * step;
      if (ball.x < room.left + RADIUS || ball.x > room.right - RADIUS) {
        ball.x = clamp(ball.x, room.left + RADIUS, room.right - RADIUS);
        bounce(ball.x < (room.left + room.right) / 2 ? 1 : -1, 0);
      }
      if (ball.y < room.top + RADIUS) {
        ball.y = room.top + RADIUS;
        bounce(0, 1);
      } else if (ball.y >= room.bottom - RADIUS) {
        ball.y = room.bottom - RADIUS;
        if (ball.vy < ROLLS_UNDER) {
          ball.vy = 0;
          ball.vx -= Math.sign(ball.vx) * Math.min(Math.abs(ball.vx), ROLLING_DRAG * step);
        } else bounce(0, -1);
      }
      for (const line of room.lines) meetLine(line, onHit);
    }
  };

  const leap = (home: Point) => {
    const time = clamp(0.46 + Math.hypot(home.x - ball.x, home.y - ball.y) / 2600, 0.5, 0.86);
    hop = { x: ball.x, y: ball.y, time };
    enter('hops');
  };

  const rest = () => {
    enter('home');
    at.x = at.y = at.size = 0;
    for (const part of [shape.along, shape.across, landing]) part.value = part.speed = 0;
  };

  return {
    at,
    rest,
    loose: () => state !== 'home',
    shape: () => strainShape(shape),
    kick(vx, vy) {
      if (state === 'home' || state === 'lands') {
        away = 0;
        // It leaves from its place, which the first step knows.
        if (state === 'home') ball.x = NaN;
      }
      ball.vx = vx;
      ball.vy = vy;
      enter('flies');
      const speed = Math.max(1, Math.hypot(vx, vy));
      flatten(vx / speed, vy / speed, speed);
    },
    beckon() {
      if (state !== 'home') return;
      enter('lands');
      landing.value = 0;
      landing.speed = 330;
    },
    recall() {
      if (state !== 'home' && state !== 'recalled') enter('recalled');
    },
    step(dt, home, room, onHit) {
      if (state === 'home') return false;
      if (Number.isNaN(ball.x)) Object.assign(ball, home);
      since += dt;
      away += dt;
      let crouch = 0;
      let big = 0;
      if (state === 'flies' || state === 'sits') {
        fly(dt, room, onHit);
        big = 1;
        if (away > MOST_AWAY) leap(home);
        else if (state === 'flies') {
          const down = ball.y >= room.bottom - RADIUS - 0.5;
          if (down && Math.hypot(ball.vx, ball.vy) < STOPPED) enter('sits');
        } else if (since > SITS + CROUCHES) leap(home);
        else if (since > SITS) crouch = 0.45;
      } else if (state === 'hops') {
        // The same arc whatever its place does meanwhile: that lifts a little under the pointer.
        const time = Math.min(since, hop.time);
        ball.x = lerp(hop.x, home.x, time / hop.time);
        ball.y = lerp(hop.y, home.y, time / hop.time) - (GRAVITY / 2) * time * (hop.time - time);
        ball.vx = (home.x - hop.x) / hop.time;
        ball.vy = (home.y - hop.y) / hop.time - GRAVITY * (hop.time / 2 - time);
        big = 1 - clamp((time / hop.time - 0.4) / 0.6);
        if (since >= hop.time) {
          enter('lands');
          flatten(0, 1, 620);
          landing.value = 0;
          landing.speed = 170;
          ball.vx = ball.vy = 0;
        }
      } else if (state === 'lands') {
        // One small hop, half of another, and it is a full stop again.
        pull(landing, 0, 24, 0.34, dt);
        ball.x = home.x;
        ball.y = home.y - Math.abs(landing.value);
        if (rested(landing, 0, 0.1) && since > 0.2) enter('home');
      } else {
        const back = dampingFactor(dt, 22);
        ball.x = lerp(ball.x, home.x, back);
        ball.y = lerp(ball.y, home.y, back);
        ball.vx = ball.vy = 0;
        if (Math.hypot(ball.x - home.x, ball.y - home.y) < 0.2) enter('home');
      }
      const speed = Math.hypot(ball.vx, ball.vy);
      const [along, across] =
        crouch || speed < 1
          ? strainOf(0, 1, -crouch)
          : strainOf(ball.vx / speed, ball.vy / speed, MOST_DRAWN * clamp(speed / FULL_SPEED));
      pull(shape.along, along, ...SHAPE, dt);
      pull(shape.across, across, ...SHAPE, dt);
      at.size += (big - at.size) * dampingFactor(dt, 18);
      at.x = ball.x - home.x;
      at.y = ball.y - home.y;
      // Read again: the state may have changed on the way through.
      if ((state as string) !== 'home') return true;
      rest();
      return false;
    }
  };
}
