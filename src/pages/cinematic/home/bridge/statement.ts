import type { GlassBox } from '@/components/glass/glass-box';
import { dampingFactor, easeSegment, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { pull, rested, spring } from '@/lib/cinematic/spring';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';

import { all, opacity, required, style } from '../frame-dom';
import { RIPPLE_SHARE } from './ripple';
import type { Wave } from './wave';

// The paragraph between the strips. Its words come up with the wave, light up one after another as they are read and
// under the pointer, and go one after another from the full stop. Lengths are in stage units.

/** The words go over this share of the time they have; each falls this far. */
const LEAVE_OVER = 0.55;
const FALLS = 34;
/** How far a word that is pointed at comes up; how far the wave has one up; and from how far under its line it comes. */
const LIFTED = 5;
const BOBS = 13;
const RISES = 14;
/** How bright a word is before it is read. */
const UNREAD = 0.49;
/** A word that is pressed sets off down this fast, in stage units a second. */
const PRESSED = 420;
/** The light on the words spans so many of them. */
const EDGE = 3;
/** The glass round a word: this much room at its ends, half the space to the next one, and this high. */
const WORD_ROOM = 7;
const WORD_HEIGHT = 58;

export function createStatement(root: HTMLElement) {
  const ending = required<HTMLElement>(root, '.cin-bridge-ending');
  const end = required<HTMLElement>(root, '.cin-bridge-stop');
  const words = all<HTMLElement>(root, '.cin-bridge-word').map((element) => ({
    element,
    left: 0,
    right: 0,
    /** The middle of its line. */
    y: 0,
    /** When it goes, of the time the words have for it, 0 to `LEAVE_OVER`. */
    leaves: 0,
    glow: 0,
    hover: 0,
    /** Pushed down by the full stop as it bounces off. */
    pushed: spring()
  }));
  const readCount = words.length - ending.childElementCount;
  /** The word at a point of the stage, with its room. */
  const wordAt = ({ x, y }: Point) =>
    words.find(
      ({ left, right, y: middle }) =>
        x > left - WORD_ROOM && x < right + WORD_ROOM && Math.abs(y - middle) < WORD_HEIGHT / 2
    );
  const stands = (t: number) => t >= K.bridgeTextIn[1] && t < K.bridgeTextOut[0];
  /** The full stop's place at the end of the sentence. */
  const stop = { x: 720, y: 450, size: 8 };

  return {
    words,
    /** Measures untransformed positions, so only the layout and the fonts change them. */
    measure() {
      for (const word of words) {
        word.left = word.element.offsetLeft;
        word.right = word.left + word.element.offsetWidth;
        word.y = word.element.offsetTop + word.element.offsetHeight / 2;
      }
      stop.size = end.offsetWidth;
      stop.x = 720 + end.offsetLeft + (stop.size - root.offsetWidth) / 2;
      stop.y = 450 + end.offsetTop + (end.offsetHeight - root.offsetHeight) / 2;
      const away = words.map(({ left, right, y }) =>
        Math.hypot((left + right) / 2 - end.offsetLeft, (y - end.offsetTop) * 2)
      );
      const farthest = Math.max(...away, 1);
      words.forEach((word, i) => (word.leaves = (LEAVE_OVER * away[i]) / farthest));
    },

    /** The word under the pointer, for its glass, while the paragraph stands whole. */
    outline({ t, pointer, geometry, reducedMotion }: HomeFrame): GlassBox | null {
      const word = !reducedMotion && pointer.on && stands(t) ? wordAt(pointer.stage) : null;
      if (!word) return null;
      const { scale, clientRect } = geometry;
      return {
        x: clientRect.left + ((word.left + word.right) / 2) * scale,
        y: clientRect.top + (word.y - word.hover * LIFTED) * scale,
        width: (word.right - word.left + 2 * WORD_ROOM) * scale,
        height: WORD_HEIGHT * scale,
        radius: (WORD_HEIGHT / 2.6) * scale,
        angle: 0,
        kind: 'word'
      };
    },

    /** A word is pressed: it goes down like a key. Returns whether there is one. */
    press(t: number, at: Point) {
      const word = stands(t) ? wordAt(at) : null;
      if (word) word.pushed.speed += PRESSED;
      return !!word;
    },

    /** Paints the words, and says where the full stop belongs and how bright it is: it goes with the last word. */
    paint(
      { t, dt, reducedMotion, pointer }: HomeFrame,
      wave: Wave,
      ripple: Wave | null
    ): { readonly stop: Point & { readonly size: number }; readonly light: number; readonly moving: boolean } {
      const leaving = segmentProgress(t, ...K.bridgeTextOut);
      const remaining = 1 - leaving;
      const shown = t > K.bridgeSplash[0] && remaining > 0;
      opacity(root, shown ? 1 : 0);
      if (!shown) {
        for (const word of words) word.glow = word.hover = word.pushed.value = word.pushed.speed = 0;
        return { stop, light: remaining ? 0 : 1, moving: false };
      }

      // A soft leading edge spans a few words. The last three light up together after a short pause.
      const progress = reducedMotion ? 1 : segmentProgress(t, ...K.bridgeRead);
      const head = lerp(EDGE, readCount + EDGE - 1, progress);
      const ended = reducedMotion ? 1 : easeSegment(t, K.bridgeEnding);
      const point = !reducedMotion && pointer.on ? pointer.stage : null;
      let moving = false;
      let [stopLight, stopY] = [1, stop.y];
      words.forEach((word, i) => {
        const at = { x: (word.left + word.right) / 2, y: word.y };
        const arrival = reducedMotion ? 1 : wave.met(at);
        const read = i >= readCount ? ended : smoothstep(segmentProgress(head, i, i + EDGE));
        // Keep the whole word responsive, with a narrower reach across lines than along the baseline.
        let target = 0;
        if (point) {
          const dx = Math.max(word.left - point.x, 0, point.x - word.right);
          const distance = Math.hypot(dx, (word.y - point.y) * 2.2);
          target = 1 - smoothstep(segmentProgress(distance, 18, 125));
        }
        const next = lerp(word.hover, target, dampingFactor(dt, target > word.hover ? 22 : 16));
        word.hover = reducedMotion || Math.abs(next - target) < 0.002 ? target : next;
        const glow = lerp(word.glow, target, dampingFactor(dt, target > word.glow ? 22 : 8));
        word.glow = reducedMotion || Math.abs(glow - target) < 0.002 ? target : glow;
        moving ||= word.hover !== target || word.glow !== target;
        if (word.pushed.value || word.pushed.speed) {
          pull(word.pushed, 0, 34, 0.32, dt);
          if (!rested(word.pushed, 0, 0.05)) moving = true;
        }
        const light = arrival * lerp(lerp(UNREAD, 1, read), 1, word.glow * remaining * arrival);
        // The wave has it up, and the pointer; it comes from under its line and goes there again.
        const bob = wave.bob(at) + (ripple ? RIPPLE_SHARE * ripple.bob(at) : 0);
        const waved = reducedMotion ? 0 : RISES * (1 - arrival) - BOBS * bob;
        const lifted = word.hover * remaining * arrival * LIFTED;
        const goes = reducedMotion ? leaving : segmentProgress(leaving, word.leaves, word.leaves + 1 - LEAVE_OVER);
        style(word.element, 'opacity', (light * (1 - goes)).toFixed(3));
        const y = word.pushed.value - lifted + waved + FALLS * goes * goes;
        style(word.element, 'transform', Math.abs(y) > 0.005 ? `translate(0px,${y.toFixed(2)}px)` : 'none');
        if (i === words.length - 1) [stopLight, stopY] = [light, stop.y + waved - lifted];
      });
      return { stop: { ...stop, y: stopY }, light: stopLight, moving };
    }
  };
}
