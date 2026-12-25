import { describe, expect, it, vi } from 'vitest';

import { inPieces, type Task, whole } from '@/lib/cinematic/pieces';

/** Adds up to a number, one piece for each step. */
function* sum(upTo: number, worked: () => void = () => {}) {
  let total = 0;
  for (let i = 1; i <= upTo; i++) {
    total += i;
    worked();
    yield;
  }
  return total;
}

/** Runs a task to its end, and says how many turns it took. */
function run(task: Task) {
  let turns = 0;
  for (let next: Task | void = task; next; turns++) next = next();
  return turns;
}

describe('long work in pieces', () => {
  it('comes to the same whether it is done at once or in turns', () => {
    const keep = vi.fn();
    expect(run(inPieces(sum(4), keep))).toBe(5);
    expect(keep).toHaveBeenCalledExactlyOnceWith(whole(sum(4)));
  });

  it('does one piece a turn', () => {
    const worked = vi.fn();
    inPieces(sum(4, worked), vi.fn())();
    expect(worked).toHaveBeenCalledOnce();
  });

  it('stops, and keeps nothing, once nobody wants it', () => {
    const worked = vi.fn();
    const keep = vi.fn();
    run(inPieces(sum(9, worked), keep, () => worked.mock.calls.length < 3));
    expect(worked).toHaveBeenCalledTimes(3);
    expect(keep).not.toHaveBeenCalled();
  });
});
