/**
 * Whether what is drawn keeps up with the screen. A screen may show 60 frames a second or 144: how long it waits for one
 * is learned from the quickest frames of late, and what takes much longer than that is slow.
 */

/** Slower than this, in ms, movement is seen to stutter on any screen. */
const STUTTERS_MS = 21;
/** So much longer than the screen's own frame is slow, but never less than this. */
const FALLS_BEHIND = 1.35;
const SOONEST_MS = 9;
/** One frame counts for no more than this: a single long one is something else that held the page up. */
const LONGEST_MS = 40;
/** The quickest frames of the last so many, or twice as many, tell what the screen can do. */
const LATELY = 90;

/** The longest of three frames in a row, at the best of them: in the frames before the last `LATELY`, and since. */
const best = { before: Infinity, now: Infinity, seen: 0 };
const last = [Infinity, Infinity, Infinity];
function look(took: number) {
  last[best.seen % 3] = took;
  best.now = Math.min(best.now, Math.max(...last));
  if (++best.seen % LATELY) return;
  best.before = best.now;
  best.now = Infinity;
}

/** `behind`: the screen could show more frames than it is given. `stutters`: too few on any screen. */
export type Verdict = 'behind' | 'stutters' | null;

/** Judges every `after` frames of movement by how long they took on average. */
export function createPace(after: number) {
  let sum = 0;
  let frames = 0;
  return {
    /** A frame of movement came so long after the one before it, which was one too. */
    step(took: number): Verdict {
      look(took);
      sum += Math.min(took, LONGEST_MS);
      if (++frames < after) return null;
      const average = sum / frames;
      sum = frames = 0;
      if (average > STUTTERS_MS) return 'stutters';
      return average > Math.max(SOONEST_MS, Math.min(best.before, best.now) * FALLS_BEHIND) ? 'behind' : null;
    }
  };
}
