import './reel.css';

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import {} from '@/components/motion/cursor';
import { lookAgain } from '@/components/motion/look-again';
import { rollWords } from '@/components/motion/roll-hover';
import type { Pile } from '@/components/space/pile';
import { placed } from '@/components/space/views';
import { FEATURED_PROJECT } from '@/data/cinematic/featured-project';
import { reelHeading } from '@/data/cinematic/home-copy';
import { projectRows } from '@/data/cinematic/home-reel';
import {
  clamp,
  dampingFactor,
  easeInOutCubic,
  easeSegment,
  lerp,
  segmentProgress,
  smoothstep
} from '@/lib/cinematic/easing';
import { onGrab } from '@/lib/cinematic/grab';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { reelRowTime } from '../chapters';
import { attribute, opacity, setInert, style } from '../frame-dom';
import { WINDOW_HEIGHT, WINDOW_WIDTH } from '../process/geometry';
import type { ProcessReelFrame } from '../process/process';
import { READING_IDS } from '../reading-order';
import { type Brush, createBends, createWave, waveShare } from '../wave';
import { createDetent, type Push } from './detent';
import { fitReel, REEL_IMAGE_HEIGHT, REEL_IMAGE_WIDTH, REEL_PITCH, reelColor, reelDrum, reelEye } from './geometry';
import { findRow, paintPicture, paintText, type ReelRowNodes } from './paint-row';
import { ReelRow } from './reel-row';

/** The scroll is a wheel's or a key's if one was used this recently, in ms: a hand on the scroll bar is left alone. */
const PUSHED_LATELY = 1500;
/** The big number is printed round a small drum of its own, which turns with the pictures: how far apart its figures
 * are, and the drum's radius, which sets one figure's height between them. */
const FIGURE_TURN = 74;
const FIGURE_RADIUS = 56;
const FIGURE_EDGE = Math.cos((FIGURE_TURN * Math.PI) / 180);
/** The first project is in full colour by the time the reel starts to turn (logical time). */
const FIRST_COLOR = [K.toRow[1], 8.9] as const;
/** After the loader lands on a grey picture, its colour comes on at this rate, per second. */
const LANDED_COLOR_RATE = 4;
/** The last picture has stopped waving by this time on the way out (logical time). */
const LAST_SETTLES = [K.rows[1] - 0.04, K.dropGather[0]] as const;
/** The part of the finished build that shows as the first row's picture. */
const BUILD_WIDTH = (WINDOW_HEIGHT * REEL_IMAGE_WIDTH) / REEL_IMAGE_HEIGHT;
const BUILD_PICTURE = { x: (WINDOW_WIDTH - BUILD_WIDTH) / 2, y: 0, width: BUILD_WIDTH, height: WINDOW_HEIGHT };
/** The ring of words round the drum, how far it turns from one project to the next, and how long it takes to go round by
 * itself. */
const RING = { radius: 1150, height: 150, z: -250, tone: 0.24 } as const;
/** It passes under the middle picture, behind the next one. */
const RING_Y = 374;
const RING_STEP = 0.045;
const RING_SECONDS = 240;
interface ReelPaint {
  readonly process: ProcessReelFrame;
  readonly active: boolean;
  readonly moving: boolean;
  readonly row: number;
  /** The scroll belongs in the middle of this project's part now, or null to leave it where it is. */
  readonly centre: number | null;
  /** How far the last project's picture has turned to colour: the bridge's drop takes it over from there. */
  readonly lastColor: number;
}
export interface ReelHandle {
  paint(frame: HomeFrame, pile: Pile, finePointer: boolean): ReelPaint;
  seek(index: number): void;
  title(index: number): HTMLElement | null;
  link(index: number): HTMLAnchorElement | null;
  /** The row's picture in colour and the frame it is cropped to; the first row shows the finished build instead. */
  picture(index: number): { image: HTMLImageElement; frame: HTMLElement } | null;
  current(): number;
  pointAt(element: Element | null): void;
  bandAt(x: number, y: number, target: EventTarget | null): boolean;
}
interface ReelProps {
  readonly onSeek: (outerTime: number) => void;
  readonly onOpenProject: (slug: string, row: number) => void;
  readonly invalidate: () => void;
}
// The first row also opens from the finished screen in the build sequence.
const FEATURED = FEATURED_PROJECT.reelRow;
const LAST = projectRows.length - 1;
export const Reel = forwardRef<ReelHandle, ReelProps>(function Reel({ onSeek, onOpenProject, invalidate }, ref) {
  const root = useRef<HTMLElement>(null),
    band = useRef<HTMLDivElement>(null);
  const titles = useRef<(HTMLElement | null)[]>([]),
    links = useRef<(HTMLAnchorElement | null)[]>([]);
  const state = useRef({
    detent: createDetent(),
    /** What pushed the scroll last, and when. */
    push: 'held' as Push,
    pushedAt: -Infinity,
    /** From one project to the next, in the window's pixels. */
    height: 0,
    named: -2,
    pointed: null as HTMLElement | null,
    wave: createWave(),
    /** Where the drum and the pointer were a frame ago: how far each has come since is its speed. */
    before: null as { readonly cursor: number; readonly x: number; readonly y: number } | null,
    /** Colour a picture has from its place on the drum, and what pointing at it adds. */
    colors: projectRows.map(() => 0),
    pointing: projectRows.map(() => 0),
    landed: 1,
    current: -1,
    previous: -1,
    since: 0,
    previousSince: 0,
    until: 0,
    rowsHidden: false,
    /** The picture in the middle while it lies flat, or -1. */
    flat: -1
  });
  const [menu, setMenu] = useState(-1);
  const nodes = useRef<{
    figures: HTMLElement[];
    /** The finished build, which is the first row's picture, and the scene that crops it. */
    build: HTMLElement | null;
    bends: ReturnType<typeof createBends>;
    chrome: HTMLElement[];
    rows: ReelRowNodes[];
  } | null>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    nodes.current = {
      figures: Array.from(el.querySelectorAll<HTMLElement>('.reel-index-column span')),
      build: document.querySelector<HTMLElement>('.proc-pUI'),
      // Two neighbours on the drum bend at once, never three; the build is larger than the part of it that shows.
      bends: createBends([{ crop: false }, { crop: false }, { crop: true }]),
      chrome: Array.from(el.querySelectorAll('[data-chrome]')),
      rows: Array.from(el.querySelectorAll<HTMLElement>('[data-row]')).flatMap((row) => findRow(row) ?? [])
    };
    return () => {
      nodes.current?.bends.dispose();
      nodes.current = null;
    };
  }, [invalidate]);

  const setMenuState = (next: number) => {
    root.current?.querySelectorAll<HTMLElement>('.wmenu').forEach((node, index) => {
      setInert(node, index + 1 !== next);
    });
    setMenu(next);
  };
  const interactive = (target: EventTarget | null) => {
    const el = root.current;
    return !!el && !el.closest('[inert]') && !(target instanceof Element && target.closest('dialog,[role="dialog"]'));
  };
  const seek = (i: number) => {
    if (i < 0 || i >= projectRows.length) return;
    onSeek(reelRowTime(i));
  };
  useEffect(() => {
    const click = (e: globalThis.MouseEvent) => {
      if (e.target instanceof Element && !e.target.closest('.wicons')) setMenuState(-1);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menu >= 0)
          root.current
            ?.querySelectorAll<HTMLButtonElement>('.wib[aria-controls]')
            [menu - 1]?.focus({ preventScroll: true });
        setMenuState(-1);
      }
    };
    document.addEventListener('click', click);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', click);
      document.removeEventListener('keydown', key);
    };
  }, [menu]);
  useEffect(() => {
    if (menu >= 0)
      root.current
        ?.querySelectorAll<HTMLElement>('.wmenu')
        [menu - 1]?.querySelector('a')
        ?.focus({ preventScroll: true });
  }, [menu]);
  useEffect(() => {
    const inBand = (event: PointerEvent | globalThis.MouseEvent) => {
      const rect = band.current?.getBoundingClientRect();
      const target = event.target;
      return (
        interactive(target) &&
        state.current.current === FEATURED &&
        !!rect &&
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom &&
        !(target instanceof Element && target.closest('a,button,.wmenu,nav,.wimg,.wt'))
      );
    };
    const move = (event: PointerEvent) => {
      const text = root.current?.querySelector<HTMLElement>('[data-row] .wt');
      const on = inBand(event);
      if (!text || text.classList.contains('chov') === on) return;
      text.classList.toggle('chov', on);
      const link = links.current[FEATURED];
      if (on && link) rollWords(link);
    };
    const click = (event: globalThis.MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !inBand(event)) return;
      if (event.target instanceof Element && event.target.closest('.wt,[data-testid="cinematic-reel-image-0"]')) return;
      onOpenProject(FEATURED_PROJECT.slug, FEATURED);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('click', click);
    return () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('click', click);
    };
  }, [onOpenProject]);
  useEffect(
    () =>
      onGrab<{ rows: number }>({
        // A picture draws the reel with it: the one in the middle, or one of its neighbours.
        take({ target }) {
          const { current, height } = state.current;
          const picture = target instanceof Element && target.closest('.wimg,.proc-pUI[data-cursor]');
          return picture && current >= 0 && height > 0 && interactive(target) ? { rows: height } : null;
        },
        move({ rows }, by) {
          state.current.detent.draw(-by.y / rows);
          invalidate();
        },
        drop({ rows }, _, speed) {
          state.current.detent.letGo(-speed.y / rows);
          invalidate();
        }
      }),
    [invalidate]
  );
  useEffect(() => {
    const push = (event: Event) => {
      const page = event instanceof KeyboardEvent && [' ', 'PageDown', 'PageUp'].includes(event.key);
      Object.assign(state.current, { push: page ? 'page' : 'free', pushedAt: performance.now() });
    };
    window.addEventListener('wheel', push, { passive: true });
    window.addEventListener('keydown', push);
    return () => {
      window.removeEventListener('wheel', push);
      window.removeEventListener('keydown', push);
    };
  }, []);
  /** The wave follows the drum's real speed; with the drum still, a pointer brushing the middle picture ripples it. */
  const drive = ({ dt, pointer, geometry }: HomeFrame, cursor: number, finePointer: boolean) => {
    const s = state.current;
    const { before } = s;
    const { x, y } = pointer.stage;
    if (!dt) return s.wave.strength !== 0;
    s.before = { cursor, x, y };
    // A jump to another part of the film is a cut, not a turn.
    if (!before || Math.abs(cursor - before.cursor) > 1.5) return false;
    const middle = s.current === FEATURED ? nodes.current?.build : nodes.current?.rows[s.current]?.image;
    let brush: Brush | null = null;
    if (finePointer && pointer.on && middle && s.pointed === middle) {
      const [dx, dy] = [x - before.x, y - before.y];
      const height = REEL_IMAGE_HEIGHT * fitReel(geometry);
      brush = { speed: (Math.hypot(dx, dy) / dt) * (dx < 0 ? -1 : 1), at: clamp((y - 450) / height + 0.5) };
    }
    return s.wave.step(dt, (cursor - before.cursor) / dt, brush);
  };
  useImperativeHandle(ref, () => ({
    seek,
    title: (i) => titles.current[i] ?? null,
    link: (i) => links.current[i] ?? null,
    picture(i) {
      const frame = nodes.current?.rows[i]?.image;
      const image = frame?.querySelector<HTMLImageElement>('.reel-layer-0 img.c');
      return frame && image ? { image, frame } : null;
    },
    current: () => state.current.current,
    pointAt(element) {
      state.current.pointed = element?.closest<HTMLElement>('.wimg,.proc-pUI[data-cursor]') ?? null;
    },
    bandAt(x, y, target) {
      const rect = band.current?.getBoundingClientRect();
      return (
        interactive(target) &&
        state.current.current === FEATURED &&
        !!rect &&
        x >= rect.left &&
        x <= rect.right &&
        y >= rect.top &&
        y <= rect.bottom &&
        !(target instanceof Element && target.closest('a,button,.wmenu,nav,.wimg'))
      );
    },
    paint(frame, pile, finePointer = true) {
      const el = root.current,
        { t, now, reducedMotion, geometry } = frame,
        s = state.current;
      const { index, moving, centre } = s.detent.step(now - s.pushedAt < PUSHED_LATELY ? s.push : 'held', frame);
      const pitch = REEL_PITCH * fitReel(geometry);
      s.height = pitch * geometry.scale;
      const cursor = index + 3.4 * easeInOutCubic(segmentProgress(t, ...K.reelExit));
      const nearest = Math.round(cursor);
      const wIn = easeSegment(t, K.workIn);
      const wOut = segmentProgress(t, ...K.reelOut);
      const centred = nearest >= 0 && nearest < projectRows.length && Math.abs(cursor - nearest) < 0.2;
      const next = wIn > 0.6 && centred ? nearest : -1;
      if (next !== s.current) {
        if (s.current >= 0) {
          s.previous = s.current;
          s.previousSince = now;
        }
        s.current = next;
        s.since = now;
        s.until = now + 1600;
        setMenuState(-1);
      }
      // Each picture's colour comes from its place on the drum, so the scroll scrubs it; pointing at one adds the rest.
      let changing = false;
      if (frame.covered) s.landed = 0;
      else if (s.landed < 1) {
        s.landed =
          reducedMotion || s.landed > 0.995 ? 1 : lerp(s.landed, 1, dampingFactor(frame.dt, LANDED_COLOR_RATE));
        changing = s.landed < 1;
      }
      const pointed = s.pointed;
      const rows = nodes.current?.rows;
      const lit = s.landed * smoothstep(segmentProgress(t, ...FIRST_COLOR));
      s.colors.forEach((_, i) => {
        s.colors[i] = lit * reelColor(i - cursor);
      });
      if (wIn > 0 && wOut < 1) {
        s.pointing.forEach((value, i) => {
          const hovered =
            pointed && (i === FEATURED ? pointed.classList.contains('proc-pUI') : pointed === rows?.[i].image);
          const goal = finePointer && hovered ? 1 : 0;
          if (value === goal) return;
          s.pointing[i] =
            reducedMotion || Math.abs(value - goal) < 0.003
              ? goal
              : lerp(value, goal, dampingFactor(frame.dt, goal ? 10 : 16));
          changing ||= s.pointing[i] !== goal;
        });
      } else s.pointing.fill(0);
      const colorFor = (i: number, color = s.colors[i]) => 1 - (1 - color) * (1 - s.pointing[i]);
      const waving = !reducedMotion && wIn > 0.6 && wOut < 1 && !frame.covered && drive(frame, cursor, finePointer);
      if (!waving) s.wave.still();
      const painted = {
        moving,
        process: { firstRow: reelDrum(-cursor, pitch), cursor, color: colorFor(0) },
        active: moving || changing || waving || (now < s.until && !reducedMotion),
        row: s.current,
        centre,
        // The drop takes the last picture as it stood in the middle, not as the drum then carries it off.
        lastColor: colorFor(LAST, lit * reelColor(LAST - index))
      };
      const shown = wIn * (1 - wOut);
      const chrome = 1 - segmentProgress(t, K.reelExit[0] + 0.02, K.reelExit[0] + 0.3);
      // How many projects there are, and since when, goes round the drum far behind it, and turns with it.
      if (shown > 0)
        pile.ring = {
          ...RING,
          view: placed(pile.air, [0, RING_Y * fitReel(geometry), 0], [0, 0, 0]).view,
          turn: pile.time / RING_SECONDS - cursor * RING_STEP,
          shown: segmentProgress(shown, 0.3, 1) * chrome
        };
      if (el) {
        style(el, 'opacity', String(shown));
        setInert(el, wIn <= 0.6 || wOut > 0.5);
        const cached = nodes.current;
        if (!cached) return painted;
        // While the reel is hidden, its rows keep what they last showed; the frame it shows again repaints them.
        const hidden = shown === 0;
        if (hidden && s.rowsHidden) return painted;
        s.rowsHidden = hidden;
        // A neighbour comes into focus. The centred picture opens its case study.
        if (s.named !== s.current) {
          s.named = s.current;
          cached.rows.forEach(({ image }, i) => {
            if (image) image.dataset.cursor = i === s.current ? 'Open' : 'View';
          });
        }
        const strength = s.wave.strength;
        // The picture in the middle lies flat, and a brush ripples it there; the pointer's glass lies on the others as they
        // are turned.
        const flat = Math.abs(cursor - s.current) < 0.004 && (!strength || s.wave.touch) ? s.current : -1;
        if (flat !== s.flat) {
          s.flat = flat;
          for (const [i, { image }] of cached.rows.entries()) {
            const part = i === FEATURED ? cached.build?.querySelector<HTMLElement>('[data-crop]') : image;
            if (part) attribute(part, 'data-glass', i === flat ? 'shape' : 'turned');
          }
          lookAgain();
          painted.active = true;
        }
        const bent = Math.abs(cursor) < 1 ? strength * waveShare(cursor) : 0;
        if (cached.build) {
          const bend = cached.bends.bends[2];
          if (bent) bend.set(BUILD_PICTURE, s.wave, bent, 0);
          style(cached.build, 'filter', bent ? bend.url : 'none');
          // The scene crops the build to the picture; while it bends, the filter does, so its edges can leave the crop.
          cached.build.closest('.proc-scene')?.classList.toggle('is-bent', bent !== 0);
        }
        // The drum is seen from where the pointer is: its far pictures move by it, and the middle one stays.
        const eye = reelEye(frame);
        style(el, 'perspectiveOrigin', `${eye.x.toFixed(1)}px ${eye.y.toFixed(1)}px`);
        cached.figures.forEach((figure, i) => {
          const turn = (i - index) * FIGURE_TURN;
          const facing = Math.cos((turn * Math.PI) / 180);
          // Turned away as far as the next figure along, it is out of sight.
          const shown = Math.abs(turn) < FIGURE_TURN ? segmentProgress(facing, FIGURE_EDGE, 1) : 0;
          opacity(figure, shown);
          if (!shown) return;
          const y = FIGURE_RADIUS * Math.sin((turn * Math.PI) / 180);
          style(
            figure,
            'transform',
            turn
              ? `perspective(420px) translateY(${y.toFixed(2)}px) translateZ(${(FIGURE_RADIUS * (facing - 1)).toFixed(2)}px) rotateX(${(-turn).toFixed(2)}deg)`
              : 'none'
          );
        });
        cached.chrome.forEach((node) => {
          style(node, 'opacity', String(chrome));
        });
        const pressable = wIn > 0.6 && wOut <= 0.5;
        cached.rows.forEach((row, i) => {
          const distance = i - cursor;
          const near = pressable && Math.abs(distance) < 2;
          // As the reel leaves, the last picture becomes the bridge's drop, which takes its place exactly: it lies still
          // by then, and its text has cleared early, so that the drop is alone.
          const last = i === LAST;
          const dropped = last && t >= K.dropGather[0];
          const shown = dropped
            ? 0
            : (i === 1 ? segmentProgress(t, K.workIn[0] + 0.1, K.workIn[1]) : 1) *
              (1 - segmentProgress(Math.abs(distance), 2.15, 2.9));
          const settling = last ? 1 - segmentProgress(t, ...LAST_SETTLES) : 1;
          const bent = shown > 0 && row.image ? strength * waveShare(distance) * settling : 0;
          const bend = cached.bends.bends[i % 2];
          if (bent) {
            const drawn = fitReel(geometry);
            const box = { x: 0, y: 0, width: REEL_IMAGE_WIDTH * drawn, height: REEL_IMAGE_HEIGHT * drawn };
            bend.set(box, s.wave, bent, i);
          }
          paintPicture(row, {
            distance,
            pitch,
            shown,
            pressable: near && !dropped,
            filter: bent ? bend.url : 'none',
            color: colorFor(i)
          });
          const settled = i === FEATURED && (i === s.current || (wIn <= 0.6 && nearest === FEATURED));
          paintText(row, {
            now,
            reducedMotion,
            distance,
            pitch,
            clearing: last ? 1 - segmentProgress(t, K.dropGather[0], K.dropGather[0] + 0.2) : 1,
            pressable: near,
            arrived: i === s.current ? s.since : null,
            left: i === s.previous ? s.previousSince : null,
            settled
          });
          // The first project's link, once fully shown, asks to be opened: the build was not the whole of it.
          if (i === FEATURED) row.actions[0]?.classList.toggle('is-inviting', i === s.current);
        });
      }
      return painted;
    }
  }));
  const openOrSeek = (i: number) => {
    if (state.current.current !== i) seek(i);
    else links.current[i]?.click();
  };
  return (
    <section id={READING_IDS.reel} className="cin-reel" ref={root} aria-label="Selected work">
      <div className="reel-band" ref={band} data-chrome aria-hidden="true" />
      <div className="reel-label" data-chrome>
        <b>Selected work</b>
        <span className="cin-sr">{reelHeading[1]}</span>
      </div>
      <div className="reel-index" data-chrome aria-hidden="true">
        <b>0</b>
        <div className="reel-index-column">
          {projectRows.map((r, i) => (
            <span key={r[0]}>{i + 1}</span>
          ))}
        </div>
      </div>
      <div className="reel-index-of" data-chrome aria-hidden="true">
        /06
      </div>
      {projectRows.map((row, i) => (
        <ReelRow
          key={row[0]}
          index={i}
          menuOpen={menu === i}
          onMenu={(open) => {
            setMenuState(open ? i : -1);
            invalidate();
          }}
          onPress={openOrSeek}
          onOpen={onOpenProject}
          title={(node) => {
            titles.current[i] = node;
          }}
          link={(node) => {
            links.current[i] = node;
          }}
        />
      ))}
    </section>
  );
});
