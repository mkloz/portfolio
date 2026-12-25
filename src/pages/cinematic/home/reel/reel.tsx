import './reel.css';

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import type { Pile } from '@/components/space/pile';
import { placed } from '@/components/space/views';
import { reelHeading } from '@/data/cinematic/home-copy';
import { projectRows } from '@/data/cinematic/home-reel';
import { easeInOutCubic, easeSegment, segmentProgress } from '@/lib/cinematic/easing';
import { onGrab } from '@/lib/cinematic/grab';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { opacity, setInert, style } from '../frame-dom';
import type { ListScene } from '../hero/floating-cards';
import { READING_IDS } from '../reading-order';
import { createDetent, type Push, reelTimeAt } from './detent';
import { REEL_PITCH, reelEye, reelGrowth } from './geometry';
import { findRow, paintPicture, paintText, type ReelRowNodes } from './paint-row';
import { ReelRow } from './reel-row';
import { createWave } from './wave';

/** The scroll is a wheel's or a key's if one was used this recently, in ms: a hand on the scroll bar is left alone. */
const PUSHED_LATELY = 1500;
/** The big number is printed round a small drum of its own, which turns with the pictures: how far apart its figures
 * are, and the drum's radius, which sets one figure's height between them. */
const FIGURE_TURN = 74;
const FIGURE_RADIUS = 56;
const FIGURE_EDGE = Math.cos((FIGURE_TURN * Math.PI) / 180);
/** The ring of words round the drum, how far it turns from one project to the next, and how long it takes to go round by
 * itself. */
const RING = { radius: 1150, height: 150, z: -250, tone: 0.24 } as const;
/** It passes under the middle picture, behind the next one. */
const RING_Y = 374;
const RING_STEP = 0.045;
const RING_SECONDS = 240;
interface ReelPaint {
  readonly active: boolean;
  readonly moving: boolean;
  /** The scroll belongs in the middle of this project's part now, or null to leave it where it is. */
  readonly centre: number | null;
  /** How far it is ahead of the scroll, in units of scroll. */
  readonly ahead: number;
  /** How its pictures hang, while it shows. */
  readonly list: ListScene | null;
}
export interface ReelHandle {
  /** `drawn` says whether the film draws this picture already. */
  paint(frame: HomeFrame, pile: Pile, finePointer: boolean, drawn: (picture: string) => boolean): ReelPaint;
  seek(index: number): void;
  title(index: number): HTMLElement | null;
  link(index: number): HTMLAnchorElement | null;
  /** The row's picture and its frame. */
  picture(index: number): { image: HTMLImageElement; frame: HTMLElement } | null;
  /** Every row's picture as it stands. */
  pictures(): { index: number; element: HTMLElement }[];
  current(): number;
  pointAt(element: Element | null): void;
}
interface ReelProps {
  readonly onSeek: (time: number) => void;
  readonly onOpenProject: (slug: string, row: number) => void;
  readonly invalidate: () => void;
}
const LAST = projectRows.length - 1;
/** How a key pushes the scroll: a button takes the space bar for itself, and what it leads to is not a push. */
const pushOf = ({ key, target }: KeyboardEvent): Push | null => {
  if (key === 'ArrowDown' || key === 'ArrowUp') return 'free';
  const page = key === 'PageDown' || key === 'PageUp' || (key === ' ' && !(target instanceof HTMLButtonElement));
  return page ? 'page' : null;
};
export const Reel = forwardRef<ReelHandle, ReelProps>(function Reel({ onSeek, onOpenProject, invalidate }, ref) {
  const root = useRef<HTMLElement>(null);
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
    /** Where the list was a frame ago: how far it has come since is its speed. */
    before: null as number | null,
    current: -1,
    previous: -1,
    since: 0,
    previousSince: 0,
    until: 0,
    rowsHidden: false
  });
  const [menu, setMenu] = useState(-1);
  const nodes = useRef<{
    figures: HTMLElement[];
    chrome: HTMLElement[];
    rows: ReelRowNodes[];
  } | null>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    nodes.current = {
      figures: Array.from(el.querySelectorAll<HTMLElement>('.reel-index-column span')),
      chrome: Array.from(el.querySelectorAll('[data-chrome]')),
      rows: Array.from(el.querySelectorAll<HTMLElement>('[data-row]')).flatMap((row) => findRow(row) ?? [])
    };
    return () => {
      nodes.current = null;
    };
  }, [invalidate]);

  const interactive = (target: EventTarget | null) => {
    const el = root.current;
    return !!el && !el.closest('[inert]') && !(target instanceof Element && target.closest('dialog,[role="dialog"]'));
  };
  const seek = (i: number) => {
    if (i < 0 || i >= projectRows.length) return;
    onSeek(reelTimeAt(i));
  };
  useEffect(() => {
    const click = (e: globalThis.MouseEvent) => {
      if (e.target instanceof Element && !e.target.closest('.wicons')) setMenu(-1);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menu >= 0)
          root.current
            ?.querySelectorAll<HTMLButtonElement>('.wib[aria-controls]')
            [menu - 1]?.focus({ preventScroll: true });
        setMenu(-1);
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
  useEffect(
    () =>
      onGrab<{ rows: number }>({
        // A picture draws the reel with it: the one in the middle, or one of its neighbours.
        take({ target }) {
          const { current, height } = state.current;
          const picture = target instanceof Element && target.closest('.wimg');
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
      const kind = event instanceof KeyboardEvent ? pushOf(event) : 'free';
      if (kind) Object.assign(state.current, { push: kind, pushedAt: performance.now() });
    };
    window.addEventListener('wheel', push, { passive: true });
    window.addEventListener('keydown', push);
    return () => {
      window.removeEventListener('wheel', push);
      window.removeEventListener('keydown', push);
    };
  }, []);
  /** The wave follows the list's real speed. */
  const drive = (dt: number, cursor: number) => {
    const s = state.current;
    const { before } = s;
    if (!dt) return s.wave.strength !== 0;
    s.before = cursor;
    // A jump to another part of the film is a cut, not a turn.
    if (before === null || Math.abs(cursor - before) > 1.5) return false;
    return s.wave.step(dt, (cursor - before) / dt);
  };
  useImperativeHandle(ref, () => ({
    seek,
    title: (i) => titles.current[i] ?? null,
    link: (i) => links.current[i] ?? null,
    picture(i) {
      const frame = nodes.current?.rows[i]?.image;
      const image = frame?.querySelector('img');
      return frame && image ? { image, frame } : null;
    },
    pictures: () => nodes.current?.rows.flatMap(({ image }, index) => (image ? [{ index, element: image }] : [])) ?? [],
    current: () => state.current.current,
    pointAt(element) {
      state.current.pointed = element?.closest<HTMLElement>('.wimg') ?? null;
    },
    paint(frame, pile, finePointer, drawn) {
      const el = root.current,
        { t, now, reducedMotion, geometry } = frame,
        s = state.current;
      const { index, moving, centre, ahead } = s.detent.step(now - s.pushedAt < PUSHED_LATELY ? s.push : 'held', frame);
      const growth = reelGrowth(geometry);
      const pitch = REEL_PITCH * growth;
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
        setMenu(-1);
      }
      const waving = !reducedMotion && wIn > 0.6 && wOut < 1 && !frame.covered && drive(frame.dt, cursor);
      if (!waving) s.wave.still();
      const rows = nodes.current?.rows;
      // The drum is seen from where the pointer is: its far pictures move by it, and the middle one stays.
      const eye = reelEye(frame);
      // As the reel leaves, the last picture becomes the bridge's drop, which takes its place exactly.
      const dropped = (i: number) => i === LAST && t >= K.dropGather[0];
      const painted: ReelPaint = {
        moving,
        active: moving || waving || (now < s.until && !reducedMotion),
        centre,
        ahead,
        list:
          wOut < 1
            ? {
                rows: projectRows.map((_, i) => ({
                  distance: i - cursor,
                  shown: dropped(i) ? 0 : (1 - segmentProgress(Math.abs(i - cursor), 2.4, 3.2)) * (1 - wOut)
                })),
                pointed: finePointer && s.pointed && rows ? rows.findIndex(({ image }) => image === s.pointed) : -1,
                eye,
                wave: { strength: s.wave.strength, run: s.wave.run }
              }
            : null
      };
      const shown = wIn * (1 - wOut);
      const chrome = 1 - segmentProgress(t, K.reelExit[0] + 0.02, K.reelExit[0] + 0.3);
      // How many projects there are, and since when, goes round the drum far behind it, and turns with it.
      if (shown > 0)
        pile.ring = {
          ...RING,
          view: placed(pile.air, [0, RING_Y * growth, 0], [0, 0, 0]).view,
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
          paintPicture(row, {
            distance,
            pitch,
            shown: dropped(i) ? 0 : 1 - segmentProgress(Math.abs(distance), 2.15, 2.9),
            pressable: near && !dropped(i),
            drawn: drawn(projectRows[i].picture)
          });
          paintText(row, {
            now,
            reducedMotion,
            distance,
            pitch,
            clearing: i === LAST ? 1 - segmentProgress(t, K.dropGather[0], K.dropGather[0] + 0.2) : 1,
            pressable: near,
            arrived: i === s.current ? s.since : null,
            left: i === s.previous ? s.previousSince : null
          });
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
      <div className="reel-band" data-chrome aria-hidden="true" />
      <div className="reel-label" data-chrome>
        <b>Selected work</b>
        <span className="cin-sr">{reelHeading[1]}</span>
      </div>
      <div className="reel-index" data-chrome aria-hidden="true" translate="no">
        <b>0</b>
        <div className="reel-index-column">
          {projectRows.map(({ slug }, i) => (
            <span key={slug}>{i + 1}</span>
          ))}
        </div>
      </div>
      <div className="reel-index-of" data-chrome aria-hidden="true">
        /06
      </div>
      {projectRows.map(({ slug }, i) => (
        <ReelRow
          key={slug}
          index={i}
          menuOpen={menu === i}
          onMenu={(open) => {
            setMenu(open ? i : -1);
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
