import { describe, expect, it } from 'vitest';

import { aimAtCorner, type Drift, driftSpeed, nextLeg, type Room } from '@/components/secrets/bounce';

const MARK = { width: 150, height: 48 };
const roomIn = (width: number, height: number): Room => ({ width: width - MARK.width, height: height - MARK.height });
const ROOMS = [
  [1024, 600],
  [1280, 585],
  [1440, 860],
  [1917, 927],
  [2560, 1080],
  [3840, 1600],
  [1200, 1800]
] as const;
const HEADINGS = [
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: -1 }
] as const;

/** Follow the drift until it is in a corner. */
const untilCorner = (start: Drift, room: Room) => {
  let drift = start;
  let seconds = 0;
  for (let bounces = 0; bounces < 60; bounces++) {
    const leg = nextLeg(drift, room);
    seconds += leg.seconds;
    expect(leg.at.x).toBeGreaterThanOrEqual(-0.001);
    expect(leg.at.x).toBeLessThanOrEqual(room.width + 0.001);
    expect(leg.at.y).toBeGreaterThanOrEqual(-0.001);
    expect(leg.at.y).toBeLessThanOrEqual(room.height + 0.001);
    if (leg.corner) return { seconds, bounces, at: leg.at, velocity: leg.velocity };
    drift = leg;
  }
  return null;
};

describe('the drifting mark', () => {
  it('comes to a corner within the first minute from anywhere, after bouncing about', () => {
    for (const [width, height] of ROOMS) {
      const room = roomIn(width, height);
      for (const heading of HEADINGS) {
        for (const [x, y] of [
          [0.5, 0.82],
          [0.5, 0.5],
          [0.03, 0.4],
          [0.97, 0.99]
        ]) {
          const hit = untilCorner(aimAtCorner({ x: room.width * x, y: room.height * y }, room, heading), room);
          expect(hit, `${width} x ${height}`).not.toBeNull();
          expect(hit!.seconds).toBeLessThan(55);
          expect(hit!.bounces).toBeGreaterThanOrEqual(3);
          expect([0, room.width]).toContain(hit!.at.x);
          expect([0, room.height]).toContain(hit!.at.y);
        }
      }
    }
  });

  it('sets off the way it is told at an even speed, and leaves a corner the way it came', () => {
    const room = roomIn(1440, 860);
    for (const heading of HEADINGS) {
      const { velocity } = aimAtCorner({ x: 600, y: 400 }, room, heading);
      expect(Math.sign(velocity.x)).toBe(heading.x);
      expect(Math.sign(velocity.y)).toBe(heading.y);
      expect(Math.hypot(velocity.x, velocity.y)).toBeCloseTo(driftSpeed(room), 6);
    }
    const leg = nextLeg({ at: { x: 100, y: 50 }, velocity: { x: -100, y: -50 } }, room);
    expect(leg).toEqual({ at: { x: 0, y: 0 }, velocity: { x: 100, y: 50 }, seconds: 1, corner: true });
  });

  it('goes out of a corner to another one', () => {
    const room = roomIn(1917, 927);
    const hit = untilCorner(aimAtCorner({ x: 0, y: room.height }, room, { x: 1, y: -1 }), room);
    expect(hit!.seconds).toBeGreaterThan(15);
    expect(hit!.seconds).toBeLessThan(55);
  });
});
