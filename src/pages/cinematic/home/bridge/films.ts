import { glassPath } from '@/components/glass/glass';
import type { GlassShape } from '@/components/glass/glass-box';
import { easeSegment, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { inPieces } from '@/lib/cinematic/pieces';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';

import { whenIdle } from '../dom';
import { all, opacity, required, style } from '../frame-dom';
import { printDots } from './dots';
import { RIPPLE_SHARE } from './ripple';
import { GIVES_WAY, LEAVES, STRIP_HEIGHT, STRIP_TOPS, stripPath, STRIPS } from './strips';
import { LANDING, type Wave } from './wave';

// The two strips of pictures that pass above and below the paragraph. The wave uncovers them, they part, and one of
// them comes forward and grows into the build's app. They are printed in dots, and clear only inside the pointer's
// glass. Lengths are in stage units.

/** The strips' own layer goes this far past the stage on each side, for windows wider than it (bridge.css). */
const PAST = 700;
/** The wave has a picture up by this much, and nearer. */
const BOBS = 17;
const NEARS = 0.07;
/** A picture is clear on the crest of the wave, and printed by so many of its lengths behind it. */
const PRINTS = [0.5, 1.7] as const;
/** The wave of a pressed word clears the dots as it comes, and leaves them there again. */
const cleared = (past: number) =>
  1 - 0.85 * segmentProgress(past, 0, 0.3) * (1 - smoothstep(segmentProgress(past, 0.5, 1.7)));
/** The dots are printed for the window as it is, and again once it has grown or shrunk by more than this share. */
const PRINT_HOLDS = 0.1;
/** The film may leave no idle moment at all: a piece of the printing waits for one no longer than this. */
const PIECE_WITHIN_MS = 40;

export function createFilms(root: HTMLElement) {
  const films = all<HTMLElement>(root, '.cin-bridge-strip').map((element, row) => ({
    element,
    clear: required<HTMLElement>(element, '.cin-bridge-clear'),
    images: all<HTMLImageElement>(element, 'img'),
    frames: all<HTMLElement>(element, '.cin-bridge-picture').map((picture, i) => ({
      element: picture,
      dots: required<HTMLCanvasElement>(picture, 'canvas'),
      width: STRIPS[row].frames[i].width,
      middle: STRIPS[row].frames[i].x + STRIPS[row].frames[i].width / 2
    })),
    /** Where its left end is, and how far it has moved up or down, out of the way. */
    at: 0,
    off: 0
  }));
  const goes = films[LEAVES[0]].frames[LEAVES[1]];
  /** How large the stage was when the pictures were last printed, 0 before that; and what is still to be done of it. */
  let printed = 0;
  let forget = () => {};
  let passing = false;
  let waved = true;

  const print = async (scale: number) => {
    printed = scale;
    forget();
    // The middle of a strip is on the screen for longest, so those come first.
    const pictures = films
      .flatMap(({ images, frames }, row) =>
        frames.map((frame, i) => ({ ...frame, image: images[i], out: Math.abs(frame.middle - STRIPS[row].width / 2) }))
      )
      .sort((a, b) => a.out - b.out)
      .map((picture) => {
        const { element, image } = picture;
        image.src ||= image.dataset.src ?? '';
        const there = image.decode().then(
          () => !!(element.dataset.has ??= 'picture'),
          () => false
        );
        return { ...picture, there };
      });
    // Those behind the pointer's glass are the same files.
    for (const { images } of films) for (const image of images) image.src ||= image.dataset.src ?? '';
    // One after another, a piece at a time: together they would hold up the film.
    for (const { element, dots, width, image, there } of pictures) {
      if (!(await there)) continue;
      if (printed !== scale) return;
      await new Promise<void>((resolve) => {
        const done = () => {
          element.dataset.has = 'dots';
          resolve();
        };
        const work = printDots(dots, image, width * scale, STRIP_HEIGHT * scale);
        forget = whenIdle([inPieces(work, done)], 0, { within: PIECE_WITHIN_MS });
      });
    }
  };

  return {
    dispose() {
      printed = 0;
      forget();
    },
    /** Asks for the pictures and prints them, and again for a window of another size. */
    load({ scale }: StageGeometry) {
      if (Math.abs(scale / printed - 1) > PRINT_HOLDS) void print(scale);
    },
    /** Where the picture is that comes forward. */
    leaving: () => ({
      x: films[LEAVES[0]].at + goes.middle,
      // The strip goes on down without it.
      y: STRIP_TOPS[LEAVES[0]] + STRIP_HEIGHT / 2,
      width: STRIPS[LEAVES[0]].frames[LEAVES[1]].width
    }),
    hide() {
      // Hidden with the section, but shown in their own right, they would still take clicks: a jump skips their way out.
      passing = false;
      for (const { element } of films) opacity(element, 0);
    },
    /** `arrive` is how far the picture that comes forward has come, 0 to 1. */
    paint({ t, geometry, reducedMotion }: HomeFrame, wave: Wave, ripple: Wave | null, arrive: number) {
      const { scale, clientRect, viewport } = geometry;
      const waves = t < K.bridgeSplash[1] && !reducedMotion;
      passing = t > K.bridgeSplash[0] && t < K.bridgePart[1];
      // They pass right to left below, and left to right above. Each spans the screen from side to side throughout,
      // sliding as far as the screen's width leaves room.
      const slid = segmentProgress(t, ...K.bridgeStrip);
      const part = reducedMotion ? 0 : easeSegment(t, K.bridgePart);
      const left = -clientRect.left / scale;
      const right = (viewport.width - clientRect.left) / scale;
      const corner = Math.hypot(Math.max(LANDING.x - left, right - LANDING.x), LANDING.y);
      style(root, 'maskImage', waves ? wave.mask({ x: LANDING.x + PAST, y: LANDING.y }, corner) : 'none');
      films.forEach((film, i) => {
        opacity(film.element, passing ? 1 : 0);
        if (!passing) return;
        const [start, end] = stripPath(STRIPS[i].width, left, right);
        film.at = i === 0 ? lerp(end, start, slid) : lerp(start, end, slid);
        // They part: the upper one goes up and the lower one down.
        film.off = (i === 0 ? -1 : 1) * part * (STRIP_TOPS[0] + STRIP_HEIGHT + 20);
        style(film.element, 'transform', `translate(${film.at.toFixed(1)}px,${film.off.toFixed(1)}px)`);
        if (!waves && !waved && !ripple) return;
        const y = STRIP_TOPS[i] + STRIP_HEIGHT / 2;
        for (const { element, dots, middle } of film.frames) {
          const at = { x: film.at + middle, y };
          const up = (waves ? wave.bob(at) : 0) + (ripple ? RIPPLE_SHARE * ripple.bob(at) : 0);
          style(
            element,
            'transform',
            up ? `translateY(${(-BOBS * up).toFixed(2)}px) scale(${(1 + NEARS * up).toFixed(4)})` : 'none'
          );
          const printed = waves ? smoothstep(segmentProgress(wave.past(at), ...PRINTS)) : 1;
          style(dots, 'opacity', (printed * (ripple ? cleared(ripple.past(at)) : 1)).toFixed(3));
        }
      });
      waved = waves || !!ripple;
      opacity(goes.element, arrive >= GIVES_WAY ? 0 : 1);
      if (!waves) opacity(goes.dots, 1 - smoothstep(segmentProgress(arrive, 0, GIVES_WAY * 0.8)));
    },
    /** The strips show their pictures where this glass is. */
    showThrough(shape: GlassShape | null, { scale, clientRect }: StageGeometry) {
      const glass = passing ? shape : null;
      films.forEach(({ clear, at, off }, i) => {
        const x = glass ? (glass.x - clientRect.left) / scale - at : 0;
        const y = glass ? (glass.y - clientRect.top) / scale - STRIP_TOPS[i] - off : -Infinity;
        const [width, height] = [(glass?.width ?? 0) / scale / 2, (glass?.height ?? 0) / scale / 2];
        const reach = Math.max(width, height);
        const near = !!glass && y + reach > 0 && y - reach < STRIP_HEIGHT;
        style(clear, 'visibility', near ? 'visible' : 'hidden');
        if (!near) return;
        const radius = glass.radius < 0 ? -1 : glass.radius / scale;
        style(clear, 'clipPath', glassPath(x, y, width, height, radius, glass.angle));
      });
    }
  };
}
