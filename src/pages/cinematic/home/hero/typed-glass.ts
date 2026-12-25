import { createGlass } from '@/components/glass/glass';
import { createLineRim } from '@/components/glass/line-rim';
import { type Outline, POINTS, smoothLine } from '@/components/glass/outline';
import { clear } from '@/components/motion/cursor';
import type { Point } from '@/lib/cinematic/types';

// The glass round the letters of the name that have been typed. It starts as a drop in the middle of the first one, flows
// on over each that follows, and lets them go some time after the last.

/** How quickly its line goes where it should be, in radians a second, and how little it swings there. */
const RATE = 17;
const DAMPING = 0.68;
const STEP = 1 / 120;
/** It comes and goes this quickly, per second, and goes this much smaller. */
const FADES = 9;
const GOES = 0.94;
const RESTED = 0.05;

export interface TypedGlass {
  /** Round this outline, whose middle is here in the window, or round nothing. */
  close(outline: Outline | null, middle?: Point): void;
  /** Moves it on; true while it still moves. */
  step(dt: number, still: boolean): boolean;
  dispose(): void;
}

export function createTypedGlass(): TypedGlass {
  const pane = document.createElement('div');
  pane.className = 'cin-typed-glass';
  pane.setAttribute('aria-hidden', 'true');
  document.body.append(pane);
  const glass = createGlass(pane);
  const rim = createLineRim(pane);
  rim?.show(true);

  const points = new Float32Array(2 * POINTS);
  const speeds = new Float32Array(2 * POINTS);
  const goal = new Float32Array(2 * POINTS);
  let held: Outline | null = null;
  let shown = 0;
  let resting = true;

  const draw = () => {
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < points.length; i += 2) {
      left = Math.min(left, points[i]);
      right = Math.max(right, points[i]);
      top = Math.min(top, points[i + 1]);
      bottom = Math.max(bottom, points[i + 1]);
    }
    // Chrome shows a mirrored page in glass that begins outside the window.
    const [cutX, cutY] = [left, top].map((edge) => Math.max(0, Math.ceil(-edge)));
    const [x, y] = [left + cutX, top + cutY];
    glass?.fit(Math.ceil(right - left), Math.ceil(bottom - top), cutX, cutY);
    const path = smoothLine(points, -x, -y);
    rim?.draw(path);
    Object.assign(pane.style, {
      translate: `${x.toFixed(1)}px ${y.toFixed(1)}px`,
      width: `${(right - x).toFixed(1)}px`,
      height: `${(bottom - y).toFixed(1)}px`,
      clipPath: `path("${path}")`
    });
  };

  return {
    close(outline, middle) {
      if (!outline || !middle) {
        if (!held) return;
        held = null;
        // It draws together a little as it goes.
        const [x, y] = [0, 1].map((axis) => goal.reduce((sum, at, i) => (i % 2 === axis ? sum + at : sum), 0) / POINTS);
        for (let i = 0; i < goal.length; i += 2) {
          goal[i] = x + (goal[i] - x) * GOES;
          goal[i + 1] = y + (goal[i + 1] - y) * GOES;
        }
        resting = false;
        return;
      }
      const same = held === outline && Math.abs(goal[0] - outline.points[0] - middle.x) < 0.1;
      if (same && Math.abs(goal[1] - outline.points[1] - middle.y) < 0.1) return;
      for (let i = 0; i < goal.length; i += 2) {
        goal[i] = outline.points[i] + middle.x;
        goal[i + 1] = outline.points[i + 1] + middle.y;
        if (shown > 0) continue;
        points[i] = middle.x + outline.points[i] * 0.3;
        points[i + 1] = middle.y + outline.points[i + 1] * 0.3;
        speeds[i] = speeds[i + 1] = 0;
      }
      if (held !== outline) glass?.outline(outline, clear(Infinity));
      held = outline;
      resting = false;
    },
    step(dt, still) {
      if (resting) return false;
      const wanted = held ? 1 : 0;
      shown =
        still || Math.abs(wanted - shown) < 0.01 ? wanted : shown + (wanted - shown) * (1 - Math.exp(-dt * FADES));
      let moving = shown !== wanted;
      for (let i = 0; i < points.length; i++) {
        if (still) points[i] = goal[i];
        for (let left = still ? 0 : dt; left > 0; left -= STEP) {
          const time = Math.min(left, STEP);
          speeds[i] += (RATE * RATE * (goal[i] - points[i]) - 2 * DAMPING * RATE * speeds[i]) * time;
          points[i] += speeds[i] * time;
        }
        if (Math.abs(goal[i] - points[i]) > RESTED || Math.abs(speeds[i]) > 1) moving = true;
      }
      pane.style.opacity = shown.toFixed(3);
      pane.style.visibility = shown ? 'visible' : 'hidden';
      if (shown) draw();
      resting = !moving;
      return moving;
    },
    dispose() {
      glass?.dispose();
      pane.remove();
    }
  };
}
