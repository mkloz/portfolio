import { describe, expect, it } from 'vitest';

import { createPulled } from '@/lib/cinematic/pulled';
import { createStackTurn } from '@/pages/cinematic/home/process/stack-turn';

const FRAME = 1 / 60;
const run = (thing: { step(dt: number, reducedMotion: boolean): boolean }, frames: number) => {
  let moving = false;
  for (let i = 0; i < frames; i++) moving = thing.step(FRAME, false);
  return moving;
};

describe('things pulled out of their place', () => {
  it('follow the hand, and swing back past their place and into it', () => {
    const table = createPulled([9.5, 0.42], 0.05);
    table.hold({ x: 120, y: -40 });
    expect(run(table, 60)).toBe(false);
    expect(table.at()).toEqual({ x: 120, y: -40 });
    table.release({ x: 0, y: 0 });
    let least = 120;
    for (let i = 0; i < 40; i++) {
      table.step(FRAME, false);
      least = Math.min(least, table.at().x);
    }
    expect(least).toBeLessThan(-10);
    expect(run(table, 240)).toBe(false);
    expect(table.at()).toEqual({ x: 0, y: 0 });
  });

  it('are in their place at once with motion reduced', () => {
    const table = createPulled([9.5, 0.42], 0.05);
    table.hold({ x: 50, y: 50 });
    table.step(FRAME, true);
    table.release({ x: 900, y: 0 });
    table.step(FRAME, true);
    expect(table.at()).toEqual({ x: 0, y: 0 });
  });

  it('turn the stack only as far as its sheets have sides, however far it is drawn or thrown', () => {
    for (const way of [-1, 1]) {
      const stack = createStackTurn();
      stack.draw({ x: 0, y: 0 }, { x: way * 4000, y: way * 4000 });
      run(stack, 120);
      expect(Math.abs(stack.at().x)).toBeLessThan(39);
      expect(Math.abs(stack.at().y)).toBeLessThan(33);
      stack.letGo({ x: -way * 9000, y: 0 });
      let most = 0;
      for (let i = 0; i < 120; i++) {
        stack.step(FRAME, false);
        most = Math.max(most, Math.abs(stack.at().x));
      }
      expect(most).toBeLessThan(39);
    }
  });
});
