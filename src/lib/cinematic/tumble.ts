import { lerp } from './easing';
import type { Point } from './types';

/**
 * Solid pieces that fall, knock against each other and pile up on the floor of the window. Each is a stiff frame of
 * points, and turns and rolls because its corners do: they fly on by themselves, and are then put right again and again
 * until nothing is out of shape, in the floor or in one another. Lengths are in pixels, times in seconds.
 */

const STEP = 1 / 180;
/** The longest frame that is worked out whole: a slower one falls behind instead of through the floor. */
const LONGEST = 1 / 24;
const PASSES = 5;
const AIR = 0.9994;
/** Swinging from a hand it slows down sooner. */
const HELD_AIR = 0.993;
/** How much of its speed a corner keeps as it bounces off the floor and the walls, above this speed, in pixels a step. */
const BOUNCES = 0.34;
const BOUNCES_FROM = 0.9;
/** How much of its way along the floor a corner loses in a step. */
const GRIPS = 0.16;
/** The same for one piece on another, and how far one has to be pushed into one at rest to move it, in pixels. */
const RUBS = 0.12;
const WAKES = 1.4;
/** Something that has come up where a piece lies moves it out of its way without throwing it: this much at a time. */
const ELBOWS = 3;
/** A piece that has moved less than this in a frame, for so many frames, has come to rest. */
const RESTED = 0.12;
const REST_FRAMES = 24;

export interface Room {
  readonly width: number;
  readonly floor: number;
  readonly gravity: number;
  /** The floor has gone, and all falls out of the window. */
  readonly open: boolean;
}

export interface Pose extends Point {
  /** Where its middle is, and how far it is turned from how it was made, in radians. */
  readonly angle: number;
}

export interface Piece {
  pose(): Pose;
  /** Hold it by the point of it that is here, or let it go. */
  hold(at: Point | null): void;
  /** Where the hand that holds it is now. */
  carry(to: Point): void;
  /** Knocked at a point of it, this fast, in pixels a second. */
  strike(at: Point, speed: Point): void;
  readonly resting: boolean;
}

export interface Tumble {
  /** Adds a piece with these corners, clockwise and with no dent, turned by `angle` round `at`. */
  add(corners: readonly Point[], at: Point, angle?: number): Piece;
  remove(piece: Piece): void;
  /** Something that stands in the room and does not move, with these corners, or nothing. */
  block(corners: readonly Point[] | null): void;
  /** One frame on; true while anything moves. */
  step(dt: number, room: Room): boolean;
}

interface Body extends Piece {
  /** The corners, and then the hand. */
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly wasX: Float64Array;
  readonly wasY: Float64Array;
  /** The corners round the middle, as it was made. */
  readonly made: readonly Point[];
  readonly links: readonly (readonly [number, number, number])[];
  readonly grip: Float64Array;
  held: boolean;
  still: number;
  resting: boolean;
  /** Nothing moves it. */
  fixed: boolean;
}

const middleOf = (corners: readonly Point[]): Point => ({
  x: corners.reduce((sum, { x }) => sum + x, 0) / corners.length,
  y: corners.reduce((sum, { y }) => sum + y, 0) / corners.length
});

export function createTumble(): Tumble {
  const bodies: Body[] = [];

  const poseOf = ({ x, y, made }: Body): Pose => {
    const n = made.length;
    let [midX, midY, along, across] = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      midX += x[i] / n;
      midY += y[i] / n;
    }
    for (let i = 0; i < n; i++) {
      along += made[i].x * (x[i] - midX) + made[i].y * (y[i] - midY);
      across += made[i].x * (y[i] - midY) - made[i].y * (x[i] - midX);
    }
    return { x: midX, y: midY, angle: Math.atan2(across, along) };
  };

  const wake = (body: Body) => {
    if (body.fixed) return;
    body.still = 0;
    body.resting = false;
  };

  /** Puts the corners of one piece back at their distances. */
  const stiffen = ({ x, y, links, grip, held, made }: Body) => {
    const hand = made.length;
    for (const [a, b, long] of links) {
      const [dx, dy] = [x[b] - x[a], y[b] - y[a]];
      const now = Math.hypot(dx, dy) || 1e-6;
      const off = (now - long) / now / 2;
      x[a] += dx * off;
      y[a] += dy * off;
      x[b] -= dx * off;
      y[b] -= dy * off;
    }
    if (!held) return;
    for (let i = 0; i < hand; i++) {
      const [dx, dy] = [x[i] - x[hand], y[i] - y[hand]];
      const now = Math.hypot(dx, dy) || 1e-6;
      const off = (now - grip[i]) / now;
      x[i] -= dx * off;
      y[i] -= dy * off;
    }
  };

  /** Pushes two pieces that lie in one another apart along the shortest way out. */
  const part = (a: Body, b: Body) => {
    let least = Infinity;
    let edge = 0;
    let owner = a;
    let [outX, outY] = [0, 0];
    for (const [one, other] of [
      [a, b],
      [b, a]
    ]) {
      const n = one.made.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const [ex, ey] = [one.x[j] - one.x[i], one.y[j] - one.y[i]];
        const long = Math.hypot(ex, ey) || 1;
        // Out of a piece whose corners go round clockwise on the screen.
        const [nx, ny] = [ey / long, -ex / long];
        const line = one.x[i] * nx + one.y[i] * ny;
        let deepest = Infinity;
        for (let k = 0; k < other.made.length; k++)
          deepest = Math.min(deepest, other.x[k] * nx + other.y[k] * ny - line);
        if (deepest >= 0) return;
        if (-deepest < least) {
          least = -deepest;
          edge = i;
          owner = one;
          [outX, outY] = [nx, ny];
        }
      }
    }
    const other = owner === a ? b : a;
    let corner = 0;
    let low = Infinity;
    for (let k = 0; k < other.made.length; k++) {
      const at = other.x[k] * outX + other.y[k] * outY;
      if (at < low) [low, corner] = [at, k];
    }
    const next = (edge + 1) % owner.made.length;
    const [ex, ey] = [owner.x[next] - owner.x[edge], owner.y[next] - owner.y[edge]];
    const share = Math.min(
      1,
      Math.max(
        0,
        ((other.x[corner] - owner.x[edge]) * ex + (other.y[corner] - owner.y[edge]) * ey) / (ex * ex + ey * ey || 1)
      )
    );
    // One at rest does not give way, unless it is hit.
    if (least > WAKES) for (const body of [a, b]) if (body.resting) wake(body);
    if (owner.fixed || other.fixed) least = Math.min(least, 4 * ELBOWS);
    const own = other.resting ? least : owner.resting ? 0 : least / 2;
    const even = own / (share * share + (1 - share) * (1 - share));
    owner.x[edge] -= outX * (1 - share) * even;
    owner.y[edge] -= outY * (1 - share) * even;
    owner.x[next] -= outX * share * even;
    owner.y[next] -= outY * share * even;
    other.x[corner] += outX * (least - own);
    other.y[corner] += outY * (least - own);
    // Pushed out from deep inside, it does not take that for speed.
    if ((owner.fixed || other.fixed) && least > ELBOWS) {
      const body = owner.fixed ? other : owner;
      const sign = owner.fixed ? 1 : -1;
      for (let i = 0; i < body.made.length; i++) {
        body.wasX[i] = body.x[i] - sign * outX * 0.2;
        body.wasY[i] = body.y[i] - sign * outY * 0.2;
      }
      return;
    }
    // Where they touch they rub.
    const [alongX, alongY] = [-outY, outX];
    const pace = (body: Body, i: number) => (body.x[i] - body.wasX[i]) * alongX + (body.y[i] - body.wasY[i]) * alongY;
    const slide = pace(other, corner) - lerp(pace(owner, edge), pace(owner, next), share);
    const rub = (body: Body, i: number, by: number) => {
      if (body.resting) return;
      body.wasX[i] += alongX * by;
      body.wasY[i] += alongY * by;
    };
    rub(other, corner, slide * RUBS);
    rub(owner, edge, -slide * RUBS * (1 - share));
    rub(owner, next, -slide * RUBS * share);
  };

  const stop = ({ x, y, wasX, wasY, made }: Body, { width, floor }: Room, last: boolean) => {
    for (let i = 0; i < made.length; i++) {
      if (y[i] > floor) {
        const fell = y[i] - wasY[i];
        y[i] = floor;
        if (last) {
          wasY[i] = fell > BOUNCES_FROM ? floor + fell * BOUNCES : floor;
          wasX[i] += (x[i] - wasX[i]) * GRIPS;
        }
      }
      const wall = x[i] < 0 ? 0 : x[i] > width ? width : null;
      if (wall === null) continue;
      const flew = x[i] - wasX[i];
      x[i] = wall;
      if (last) wasX[i] = wall + flew * BOUNCES;
    }
  };

  const advance = (room: Room) => {
    for (const { x, y, wasX, wasY, made, resting, held } of bodies) {
      if (resting) continue;
      const air = held ? HELD_AIR : AIR;
      for (let i = 0; i < made.length; i++) {
        const [nowX, nowY] = [x[i], y[i]];
        x[i] += (nowX - wasX[i]) * air;
        y[i] += (nowY - wasY[i]) * air + room.gravity * STEP * STEP;
        wasX[i] = nowX;
        wasY[i] = nowY;
      }
    }
    for (let pass = 0; pass < PASSES; pass++) {
      for (const body of bodies) if (!body.resting) stiffen(body);
      if (room.open) continue;
      for (let i = 0; i < bodies.length; i++)
        for (let j = i + 1; j < bodies.length; j++)
          if (!bodies[i].resting || !bodies[j].resting) part(bodies[i], bodies[j]);
      for (const body of bodies) if (!body.resting) stop(body, room, pass === PASSES - 1);
    }
  };

  let left = 0;
  let stands: Body | null = null;
  const tumble: Tumble = {
    block(corners) {
      if (stands) bodies.splice(bodies.indexOf(stands), 1);
      stands = null;
      if (corners) {
        stands = tumble.add(corners, middleOf(corners)) as Body;
        stands.resting = stands.fixed = true;
      }
      bodies.forEach(wake);
    },
    add(corners, at, angle = 0) {
      const n = corners.length;
      const middle = middleOf(corners);
      const made = corners.map(({ x, y }) => ({ x: x - middle.x, y: y - middle.y }));
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const x = new Float64Array(n + 1);
      const y = new Float64Array(n + 1);
      made.forEach((corner, i) => {
        x[i] = at.x + corner.x * cos - corner.y * sin;
        y[i] = at.y + corner.x * sin + corner.y * cos;
      });
      const links = made.flatMap((a, i) =>
        made.slice(i + 1).map((b, k) => [i, i + 1 + k, Math.hypot(a.x - b.x, a.y - b.y)] as const)
      );
      const body: Body = {
        x,
        y,
        wasX: x.slice(),
        wasY: y.slice(),
        made,
        links,
        grip: new Float64Array(n),
        held: false,
        still: 0,
        resting: false,
        fixed: false,
        pose: () => poseOf(body),
        hold(point) {
          body.held = !!point;
          wake(body);
          if (!point) return;
          body.carry(point);
          for (let i = 0; i < n; i++) body.grip[i] = Math.hypot(x[i] - point.x, y[i] - point.y);
        },
        carry(to) {
          x[n] = to.x;
          y[n] = to.y;
        },
        strike(point, speed) {
          wake(body);
          const reach = Math.max(...made.map((corner) => Math.hypot(corner.x, corner.y)));
          // The corners near the blow take most of it, and that turns the piece.
          const shares = made.map((_, i) => Math.exp(-((Math.hypot(x[i] - point.x, y[i] - point.y) / reach) ** 2)));
          const mean = shares.reduce((sum, share) => sum + share, 0) / n;
          shares.forEach((share, i) => {
            body.wasX[i] -= speed.x * STEP * (0.45 + (0.55 * share) / mean);
            body.wasY[i] -= speed.y * STEP * (0.45 + (0.55 * share) / mean);
          });
        }
      };
      bodies.push(body);
      return body;
    },
    remove(piece) {
      const at = bodies.indexOf(piece as Body);
      if (at < 0) return;
      bodies.splice(at, 1);
      // What lay on it has to fall.
      bodies.forEach(wake);
    },
    step(dt, room) {
      if (room.open) bodies.forEach(wake);
      if (bodies.every(({ resting }) => resting)) return false;
      const before = bodies.map(poseOf);
      left += Math.min(dt, LONGEST);
      for (; left >= STEP; left -= STEP) advance(room);
      bodies.forEach((body, i) => {
        const now = poseOf(body);
        const reach = Math.hypot(body.made[0].x, body.made[0].y);
        const far =
          Math.hypot(now.x - before[i].x, now.y - before[i].y) + Math.abs(now.angle - before[i].angle) * reach;
        body.still = far < RESTED && !body.held ? body.still + 1 : 0;
        if (body.still < REST_FRAMES) return;
        body.resting = true;
        body.wasX.set(body.x);
        body.wasY.set(body.y);
      });
      return bodies.some(({ resting }) => !resting);
    }
  };
  return tumble;
}
