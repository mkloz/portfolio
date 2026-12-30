import { describe, expect, it } from 'vitest';

import { createTumble, type Room } from '@/lib/cinematic/tumble';

const ROOM: Room = { width: 1000, floor: 800, gravity: 3200, open: false };
const block = (width: number, height: number) => [
  { x: 0, y: 0 },
  { x: width, y: 0 },
  { x: width, y: height },
  { x: 0, y: height }
];
const run = (tumble: ReturnType<typeof createTumble>, seconds: number, room = ROOM) => {
  let moving = true;
  for (let i = 0; i < seconds * 120 && moving; i++) moving = tumble.step(1 / 120, room);
  return moving;
};

describe('pieces that fall', () => {
  it('come to rest on the floor, upright when nothing turns them', () => {
    const tumble = createTumble();
    const piece = tumble.add(block(80, 200), { x: 300, y: 200 });
    expect(run(tumble, 8)).toBe(false);
    const { x, y, angle } = piece.pose();
    expect(y).toBeCloseTo(700, 0);
    expect(x).toBeCloseTo(300, 0);
    expect(angle).toBeCloseTo(0, 2);
  });

  it('fall over when they are struck high up, and stay in the window', () => {
    const tumble = createTumble();
    const piece = tumble.add(block(80, 200), { x: 700, y: 690 });
    piece.strike({ x: 660, y: 600 }, { x: 1600, y: -300 });
    expect(run(tumble, 12)).toBe(false);
    const { x, y, angle } = piece.pose();
    expect(Math.abs(Math.abs(angle) - Math.PI / 2)).toBeLessThan(0.05);
    expect(y).toBeCloseTo(760, 0);
    expect(x).toBeLessThan(901);
  });

  it('do not lie in one another', () => {
    const tumble = createTumble();
    const pieces = [200, 0, -260].map((y, i) => tumble.add(block(120, 120), { x: 400 + i * 8, y }));
    run(tumble, 14);
    const middles = pieces.map((piece) => piece.pose());
    // Two squares whose middles are nearer than their side lie in one another.
    for (const [i, a] of middles.entries())
      for (const b of middles.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(116);
    expect(Math.max(...middles.map(({ y }) => y))).toBeLessThan(745);
  });

  it('lie on what stands in the room, and make way for it without a jump when it comes up under them', () => {
    const tumble = createTumble();
    const stand = [
      { x: 850, y: 740 },
      { x: 1200, y: 740 },
      { x: 1200, y: 1000 },
      { x: 850, y: 1000 }
    ];
    tumble.block(stand);
    const piece = tumble.add(block(100, 100), { x: 930, y: 300 });
    run(tumble, 8);
    expect(piece.pose().y).toBeCloseTo(690, 0);

    tumble.block(null);
    run(tumble, 8);
    expect(piece.pose().y).toBeCloseTo(750, 0);
    tumble.block(stand);
    let highest = 750;
    for (let i = 0; i < 600; i++) {
      tumble.step(1 / 120, ROOM);
      highest = Math.min(highest, piece.pose().y);
    }
    const { x, y } = piece.pose();
    expect(x < 801 || y < 692).toBe(true);
    expect(highest).toBeGreaterThan(600);
  });

  it('hang from the hand that holds them, fall out where there is no floor, and move the others when taken away', () => {
    const tumble = createTumble();
    const piece = tumble.add(block(80, 200), { x: 300, y: 300 });
    piece.hold({ x: 300, y: 210 });
    piece.carry({ x: 500, y: 210 });
    for (let i = 0; i < 1200; i++) tumble.step(1 / 120, ROOM);
    expect(piece.pose().x).toBeCloseTo(500, -1);
    expect(piece.pose().y).toBeCloseTo(300, -1);
    piece.hold(null);
    run(tumble, 2, { ...ROOM, open: true });
    expect(piece.pose().y).toBeGreaterThan(1500);
    tumble.remove(piece);
    expect(tumble.step(1 / 120, ROOM)).toBe(false);
  });
});
