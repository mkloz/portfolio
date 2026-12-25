import './chapter-parts.css';

import { type PointerEvent, type Ref, useImperativeHandle, useRef } from 'react';

import { processActs } from '@/data/cinematic/home-process';
import { clamp, dampingFactor, easeSegment, lerp } from '@/lib/cinematic/easing';
import { buildProgress, HOME_TIMELINE as K, homeExternalTime } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { attribute, content, setInert, style } from './frame-dom';

// The parts of the build, inside the film's side menu: while the build is on, they open out under its name, evenly, and
// a dot goes down along them. The marks beside them can be dragged.

const BUILD_START = 1;
const parts = processActs.map(([name, start]) => ({ name, progress: buildProgress(start) }));
/** Fine marks from the first part to the last, so many to a part. */
const FINE = 5;
const MARKS = (parts.length - 1) * FINE + 1;
/** A mark near the pointer comes out by so much, within so many marks. */
const COMES_OUT = 20;
const REACHES = 2.6;
const MARK = 4;
const KEY_STEP = 0.05;
const DRAG_DISTANCE = 3;

/** How far down the parts a share of the build is, from 0 at the first to 1 at the last, and back. */
const placeOf = (progress: number) => {
  const next = parts.findIndex((part) => part.progress > progress);
  if (next < 1) return next ? 1 : 0;
  const [from, to] = [parts[next - 1].progress, parts[next].progress];
  return (next - 1 + (progress - from) / (to - from)) / (parts.length - 1);
};
const progressAt = (place: number) => {
  const at = clamp(place) * (parts.length - 1);
  const part = Math.min(parts.length - 2, Math.floor(at));
  return lerp(parts[part].progress, parts[part + 1].progress, at - part);
};

export interface ChapterPartsHandle {
  /** True while its marks still move. */
  paint(frame: HomeFrame): boolean;
}

interface ChapterPartsProps {
  readonly onSeek: (outerTime: number, smooth: boolean) => void;
  readonly invalidate: () => void;
  readonly ref: Ref<ChapterPartsHandle>;
}

export function ChapterParts({ onSeek, invalidate, ref }: ChapterPartsProps) {
  const root = useRef<HTMLDivElement>(null);
  const names = useRef<(HTMLButtonElement | null)[]>([]);
  const marks = useRef<(HTMLElement | null)[]>([]);
  const line = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLElement>(null);
  const says = useRef<HTMLSpanElement>(null);
  const state = useRef({
    out: Array.from({ length: MARKS }, () => 0),
    on: false,
    place: 0,
    progress: 0,
    drag: null as { pointerId: number; from: number; moved: boolean } | null,
    asked: null as number | null
  });

  const seek = (progress: number, smooth: boolean) =>
    onSeek(homeExternalTime(BUILD_START + clamp(progress) * (K.live - BUILD_START)), smooth);
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { top, height } = event.currentTarget.getBoundingClientRect();
    // The first and the last part stand in the middle of their rows.
    const row = height / parts.length;
    state.current.place = clamp((event.clientY - top - row / 2) / (height - row));
    invalidate();
  };
  const letGo = (hovered: boolean) => {
    state.current.drag = null;
    state.current.on = hovered;
    invalidate();
  };

  useImperativeHandle(
    ref,
    () => ({
      paint({ t, dt, reducedMotion }) {
        const node = root.current;
        if (!node) return false;
        const now = state.current;
        const open = easeSegment(t, K.hudIn) * (1 - easeSegment(t, K.hudOut)) > 0.5;
        attribute(node, 'data-open', String(open));
        setInert(node, !open);
        now.progress = buildProgress(t);
        if (now.asked !== null && Math.abs(now.asked - now.progress) < 0.004) now.asked = null;
        if (!open) return false;
        const current = parts.filter(({ progress }) => now.progress >= progress - 0.001).length - 1;
        names.current.forEach((name, i) => name && attribute(name, 'data-current', String(i === current)));
        const down = (place: number) => `translateY(calc(var(--part) * ${(place * (parts.length - 1)).toFixed(3)}))`;
        if (dot.current) style(dot.current, 'transform', down(placeOf(now.progress)));
        if (line.current) {
          attribute(line.current, 'data-on', String(now.on));
          attribute(line.current, 'aria-valuenow', Math.round((now.asked ?? now.progress) * 100));
        }
        if (says.current && now.on) {
          content(says.current, `${Math.round(progressAt(now.place) * 100)}%`);
          style(says.current, 'transform', down(now.place));
        }
        const ease = reducedMotion ? 1 : dampingFactor(dt, 14);
        let moving = false;
        now.out.forEach((out, i) => {
          const away = (now.place * (MARKS - 1) - i) / REACHES;
          const to = now.on ? Math.exp(-(away ** 2)) : 0;
          const next = Math.abs(to - out) < 0.004 ? to : out + (to - out) * ease;
          if (next !== to) moving = true;
          if (next === out) return;
          now.out[i] = next;
          const mark = marks.current[i];
          if (!mark) return;
          style(mark, 'transform', `scaleX(${((MARK + next * COMES_OUT) / (MARK + COMES_OUT)).toFixed(3)})`);
          style(mark, 'opacity', (0.24 + 0.76 * next).toFixed(2));
        });
        return moving;
      }
    }),
    []
  );

  return (
    <div ref={root} className="cin-parts" data-open="false" role="group" aria-label="Parts of the build">
      <div className="cin-parts-room">
        {parts.map(({ name, progress }, i) => (
          <button
            type="button"
            key={name}
            className="cin-part"
            ref={(node) => {
              names.current[i] = node;
            }}
            onClick={() => seek(progress, true)}>
            <span data-glass="word">{name}</span>
          </button>
        ))}
        <div className="cin-parts-marks" aria-hidden="true">
          {Array.from({ length: MARKS }, (_, i) => (
            <i
              key={i}
              ref={(node) => {
                marks.current[i] = node;
              }}
              style={{
                top: `calc(var(--part) * ${(i / FINE).toFixed(2)})`,
                transform: `scaleX(${MARK / (MARK + COMES_OUT)})`
              }}
            />
          ))}
          <b ref={dot} />
          <span ref={says} />
        </div>
        <div
          ref={line}
          className="cin-parts-line"
          data-glass="none"
          role="slider"
          aria-label="Build progress"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          tabIndex={0}
          onPointerEnter={() => {
            state.current.on = true;
          }}
          onPointerLeave={() => {
            if (!state.current.drag) letGo(false);
          }}
          onPointerMove={(event) => {
            point(event);
            const { drag, place } = state.current;
            if (drag?.pointerId !== event.pointerId) return;
            if (Math.abs(event.clientY - drag.from) > DRAG_DISTANCE) drag.moved = true;
            if (drag.moved) seek(progressAt(place), false);
          }}
          onPointerDown={(event) => {
            if (event.button !== 0 || state.current.drag) return;
            state.current.drag = { pointerId: event.pointerId, from: event.clientY, moved: false };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => {
            const { drag, place } = state.current;
            if (drag?.pointerId !== event.pointerId) return;
            if (!drag.moved) seek(progressAt(place), true);
            letGo(event.currentTarget.matches(':hover'));
          }}
          onPointerCancel={() => letGo(false)}
          onKeyDown={(event) => {
            const from = state.current.asked ?? state.current.progress;
            const steps: Record<string, number> = {
              ArrowDown: from + KEY_STEP,
              ArrowRight: from + KEY_STEP,
              ArrowUp: from - KEY_STEP,
              ArrowLeft: from - KEY_STEP,
              Home: 0,
              End: 1
            };
            if (!(event.key in steps)) return;
            event.preventDefault();
            state.current.asked = clamp(steps[event.key]);
            seek(state.current.asked, true);
          }}
        />
      </div>
    </div>
  );
}
