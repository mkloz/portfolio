import { clamp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import type { Spring } from '@/lib/cinematic/spring';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';
import { hintWanted, learnHint } from '@/lib/hints';
import { findSecret } from '@/lib/secrets';

import { setInert, style } from '../frame-dom';
import { type Box, createFullStop } from './full-stop';
import { STRIP_HEIGHT, STRIP_TOPS } from './strips';

// While the paragraph is read its full stop can be kicked, by a click or by a pointer that runs into it. The scroll
// always wins: as the words come in or go, the timeline draws it home, however far it has gone. Lengths are in stage
// units, times in seconds.

export const KICK_HINT = 'Kick it';
/** With the paragraph read, the full stop waits this long and hops, once each time it is read until it is kicked. */
const READ_T = K.bridgeTextOut[0] - 0.12;
const BECKON_S = 0.7;
/** How near a passing pointer has to come, and how quick it has to be: slower ones only pass over it. */
const REACH = 15;
const QUICK = 1000;
const CLICK_SPEED = 1450;
/** Half the height of a line of words as the full stop meets it, above and below the middle of the line. */
const LINE_ABOVE = 16;
const LINE_BELOW = 20;

export interface KickWord {
  readonly left: number;
  readonly right: number;
  /** The middle of its line. */
  readonly y: number;
  /** Pushed by the full stop as it bounces off, down. */
  readonly pushed: Spring;
}

export function createKick(foot: HTMLElement, words: readonly KickWord[]) {
  const ball = createFullStop();
  let lines: Box[] = [];
  let last: (Point & { at: number }) | null = null;
  /** Where its middle was last drawn, in client pixels. */
  let drawn: Point = { x: 0, y: 0 };
  let ready = false;
  let waited = 0;

  const kick = (vx: number, vy: number) => {
    ball.kick(vx, vy);
    learnHint(KICK_HINT);
    findSecret('stop');
  };
  const push = (x: number, y: number, speed: number) => {
    const word = words.find(
      ({ left, right, y: middle }) => x >= left - 7 && x <= right + 7 && Math.abs(middle - y) < 30
    );
    if (word) word.pushed.speed += clamp(speed * 0.16, -130, 130);
  };
  const setReady = (next: boolean) => {
    ready = next;
    setInert(foot, !next);
    style(foot, 'visibility', next ? 'visible' : 'hidden');
  };

  return {
    ball,
    /** The words have been measured: they make the lines it bounces off. */
    measure() {
      lines = [];
      for (const { left, right, y } of words) {
        const line = lines.findIndex(({ top }) => Math.abs(top + LINE_ABOVE - y) < 4);
        const box = { left, right, top: y - LINE_ABOVE, bottom: y + LINE_BELOW };
        if (line < 0) lines.push(box);
        else {
          const { left: from, right: to } = lines[line];
          lines[line] = { ...box, left: Math.min(from, left), right: Math.max(to, right) };
        }
      }
    },
    /** A click here, in client pixels, sends it away from the pointer, and up. */
    click(x: number, y: number) {
      if (!ready) return;
      const [dx, dy] = [drawn.x - x, drawn.y - y];
      const distance = Math.hypot(dx, dy);
      const [ax, ay] = distance < 3 ? [0.6, -0.6] : [dx / distance, dy / distance];
      kick(ax * CLICK_SPEED, ay * CLICK_SPEED - 520);
    },
    /** One frame, with its place in the sentence. Returns whether it is moving. */
    step({ t, now, dt, pointer, geometry, reducedMotion }: HomeFrame, home: Point) {
      setReady(!reducedMotion && t >= K.bridgeTextIn[1] && t < K.bridgeTextOut[0]);
      const before = last;
      last = pointer.on ? { ...pointer.stage, at: now } : null;
      if (!ready) ball.recall();
      else if (before && last && now > before.at) {
        const [mx, my] = [last.x - before.x, last.y - before.y];
        const way = Math.hypot(mx, my);
        const speed = (way * 1000) / (now - before.at);
        if (speed > QUICK) {
          // Where the pointer's way came nearest to it; it is hit off the side it was passed on, and only
          // by a pointer on its way to it.
          const [bx, by] = [home.x + ball.at.x - before.x, home.y + ball.at.y - before.y];
          const ahead = bx * mx + by * my;
          const along = clamp(ahead / (way * way));
          const [ox, oy] = [bx - mx * along, by - my * along];
          if (ahead > 0 && Math.hypot(ox, oy) < REACH) {
            const force = clamp(speed * 0.8, 1000, 2500);
            kick((mx / way) * force + ox * 40, (my / way) * force + oy * 40 - 260);
          }
        }
      }
      const { clientRect, scale, viewport } = geometry;
      const room = {
        left: -clientRect.left / scale,
        right: (viewport.width - clientRect.left) / scale,
        top: STRIP_TOPS[0] + STRIP_HEIGHT,
        bottom: STRIP_TOPS[1],
        lines
      };
      if (!ready || t < READ_T) waited = 0;
      else if (waited < BECKON_S && hintWanted(KICK_HINT)) {
        waited += dt;
        if (waited < BECKON_S) return ball.step(dt, home, room, push) || true;
        ball.beckon();
      }
      return ball.step(dt, home, room, push);
    },
    /** How much of its way from home the timeline lets it keep. */
    leash: (t: number) =>
      smoothstep(segmentProgress(t, ...K.bridgeTextIn)) *
      (1 - smoothstep(segmentProgress(t, K.bridgeTextOut[0], K.bridgeWord[0]))),
    /** It has been drawn here, in client pixels: that is where a click finds it. */
    place(x: number, y: number) {
      drawn = { x, y };
      if (ready) style(foot, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`);
    },
    /** The film has left the paragraph. */
    rest() {
      last = null;
      ball.rest();
      setReady(false);
    }
  };
}
