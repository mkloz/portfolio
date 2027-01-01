import { clamp, lerp } from '../easing';

/** So much of the matching has to be scrolled back before the film has it again. */
const LETS_GO = 0.12;

/** A run in time, started by the visitor. */
export interface MatchRun {
  /** When it began, how much of the matching was done then, and in how many ms it does the rest. */
  readonly at: number;
  readonly from: number;
  readonly duration: number;
  /** How far the scroll had it. */
  readonly scrolled: number;
}

/** How far the matching is. What the visitor has started plays to its end wherever the page stands, and what it found
 * stays, until they scroll back from there. */
export function matchAt(run: MatchRun | null, scrolled: number, now: number, reducedMotion: boolean) {
  if (!run) return { progress: scrolled, running: false, over: true };
  const played = reducedMotion ? 1 : clamp((now - run.at) / run.duration);
  if (played < 1) return { progress: lerp(run.from, 1, played), running: true, over: false };
  const back = clamp((run.scrolled - scrolled) / LETS_GO);
  const over = scrolled === 1 || back === 1;
  return { progress: over ? scrolled : lerp(1, scrolled, back), running: false, over };
}
