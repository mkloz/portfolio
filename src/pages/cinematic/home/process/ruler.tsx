import './ruler.css';

import type { KeyboardEvent, PointerEvent } from 'react';
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { buildCaptions, processActs } from '@/data/cinematic/home-process';
import {
  clamp,
  dampingFactor,
  easeInOutCubic,
  easeOutCubic,
  easeSegment,
  segmentProgress
} from '@/lib/cinematic/easing';
import { HOME_TIMELINE, homeExternalTime } from '@/lib/cinematic/timeline';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';

import { all, attribute, content, opacity, required, setInert, style } from '../frame-dom';

const TRACK_TOP = 250;
const TRACK_LENGTH = 450;
const TICK_SPACING = 10;
const KEY_STEP = 0.05;
const DRAG_DISTANCE = 3;
const HOVER_GROWTH = 22;
const HOVER_RADIUS = 32;
const BUILD_START = 1;

const progressAt = (t: number) => segmentProgress(t, BUILD_START, HOME_TIMELINE.live);
const chapters = processActs.map(([name, start]) => ({ name, progress: progressAt(start) }));
const ticks = Array.from({ length: TRACK_LENGTH / TICK_SPACING + 1 }, (_, index) => {
  const chapter = chapters.some(({ progress }) => Math.round(progress * (TRACK_LENGTH / TICK_SPACING)) === index);
  return { chapter, initial: index % 5 ? 6 : 12, base: chapter ? 14 : index % 5 ? 6 : 12 };
});
const percentage = (value: number) => String(Math.round(value * 100)).padStart(3, '0');

export interface ProcessSeekOptions {
  readonly behavior: 'auto' | 'smooth';
}

export interface RulerHandle {
  paint(frame: HomeFrame<unknown>): boolean;
}

interface RulerProps {
  readonly onSeek: (outerTime: number, options: ProcessSeekOptions) => void;
  readonly invalidate: () => void;
}

function cacheRuler(root: HTMLDivElement) {
  return {
    amount: required<HTMLSpanElement>(root, '.proc-percent'),
    progress: required<HTMLDivElement>(root, '.proc-prog'),
    ruler: required<HTMLDivElement>(root, '.proc-ruler'),
    rulerTicks: all<HTMLDivElement>(root, '.tk'),
    labels: required<HTMLDivElement>(root, '.proc-rlabs'),
    chapters: all<HTMLDivElement>(root, '.proc-rlabs > div'),
    hoverLine: required<HTMLDivElement>(root, '.hl'),
    hoverPercent: required<HTMLDivElement>(root, '.rp'),
    marker: required<HTMLDivElement>(root, '.mk'),
    hit: required<HTMLDivElement>(root, '.proc-rhit'),
    acts: all<HTMLDivElement>(root, '.act').map((element) => ({
      element,
      caption: element.querySelector('small'),
      letters: all<HTMLSpanElement>(element, 'span')
    }))
  };
}

export const Ruler = forwardRef<RulerHandle, RulerProps>(function Ruler({ onSeek, invalidate }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const nodes = useRef<ReturnType<typeof cacheRuler> | null>(null);
  const state = useRef({
    widths: ticks.map(({ initial }) => initial),
    on: false,
    y: 0,
    gesture: null as { pointerId: number; startY: number; drag: boolean } | null,
    percent: 0,
    pendingKeyboard: null as number | null,
    reducedMotion: false,
    geometry: null as StageGeometry | null
  });

  useLayoutEffect(() => {
    if (!root.current) return;
    const input = state.current;
    nodes.current = cacheRuler(root.current);
    const clearPending = () => {
      input.pendingKeyboard = null;
    };
    window.addEventListener('scrollend', clearPending);
    window.addEventListener('wheel', clearPending, { passive: true });
    window.addEventListener('touchstart', clearPending, { passive: true });
    return () => {
      window.removeEventListener('scrollend', clearPending);
      window.removeEventListener('wheel', clearPending);
      window.removeEventListener('touchstart', clearPending);
      const hit = nodes.current?.hit;
      const pointerId = input.gesture?.pointerId;
      if (pointerId !== undefined && hit?.hasPointerCapture(pointerId)) hit.releasePointerCapture(pointerId);
      input.gesture = null;
      nodes.current = null;
    };
  }, []);

  const eventProgress = (event: PointerEvent<HTMLDivElement>) => {
    const rect = state.current.geometry?.clientRect;
    return rect ? clamp((((event.clientY - rect.top) * 900) / rect.height - TRACK_TOP) / TRACK_LENGTH) : 0;
  };

  const seek = (percent: number, instant: boolean) => {
    const value = clamp(percent);
    if (nodes.current) attribute(nodes.current.hit, 'aria-valuenow', Math.round(value * 100));
    onSeek(homeExternalTime(BUILD_START + value * (HOME_TIMELINE.live - BUILD_START)), {
      behavior: instant || state.current.reducedMotion ? 'auto' : 'smooth'
    });
  };

  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: number;
    const base = state.current.pendingKeyboard ?? state.current.percent;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        next = base + KEY_STEP;
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        next = base - KEY_STEP;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    state.current.pendingKeyboard = clamp(next);
    seek(next, false);
  };

  useImperativeHandle(
    ref,
    () => ({
      paint({ t, dt, reducedMotion, geometry }) {
        const dom = nodes.current;
        if (!dom) return false;
        const current = state.current;
        current.geometry = geometry;
        current.reducedMotion = reducedMotion;
        const hud = easeSegment(t, HOME_TIMELINE.hudIn) * (1 - easeSegment(t, HOME_TIMELINE.hudOut));
        const active = hud > 0.5;
        opacity(dom.progress, hud);
        opacity(dom.ruler, hud * (current.on ? 1 : 0.55));
        opacity(dom.labels, hud);
        style(dom.hit, 'pointerEvents', active ? 'auto' : 'none');
        style(dom.hit, 'visibility', active ? 'visible' : 'hidden');
        setInert(dom.hit, !active);
        if (!active) current.pendingKeyboard = null;
        if (!active && current.gesture) {
          const { pointerId } = current.gesture;
          if (dom.hit.hasPointerCapture(pointerId)) dom.hit.releasePointerCapture(pointerId);
          current.gesture = null;
        }
        if (dom.hit.tabIndex !== (active ? 0 : -1)) dom.hit.tabIndex = active ? 0 : -1;
        const on = current.on && active;
        const ease = reducedMotion ? 1 : dampingFactor(dt, 14);
        let moving = false;
        dom.ruler.classList.toggle('on', on);
        dom.labels.classList.toggle('on', on);
        dom.rulerTicks.forEach((tick, i) => {
          const { chapter, base } = ticks[i];
          const distance = (i * TICK_SPACING - current.y) / HOVER_RADIUS;
          const target = on ? base + HOVER_GROWTH * Math.exp(-(distance ** 2)) : base;
          current.widths[i] += (target - current.widths[i]) * ease;
          if (Math.abs(target - current.widths[i]) > 0.2) moving = true;
          const width = Number(current.widths[i].toFixed(1));
          style(tick, 'transform', 'scaleX(' + width / (base + HOVER_GROWTH) + ')');
          const grey = Math.round(clamp((current.widths[i] - base) / HOVER_GROWTH) * 204 + (chapter ? 138 : 51));
          style(tick, 'backgroundColor', 'rgb(' + grey + ',' + grey + ',' + grey + ')');
        });
        const progress = progressAt(t);
        current.percent = progress;
        let chapter = 0;
        chapters.forEach(({ progress: start }, i) => {
          if (progress >= start - 0.001) chapter = i;
        });
        dom.chapters.forEach((label, i) => label.classList.toggle('cur', chapter === i));
        style(dom.hoverLine, 'transform', 'translateY(' + current.y.toFixed(1) + 'px)');
        content(dom.hoverPercent, percentage(current.y / TRACK_LENGTH) + '%');
        style(dom.hoverPercent, 'transform', 'translateY(' + (current.y - 9).toFixed(1) + 'px)');
        content(dom.amount, percentage(progress));
        attribute(dom.hit, 'aria-valuenow', Math.round((current.pendingKeyboard ?? progress) * 100));
        style(dom.marker, 'transform', 'translateY(' + (progress * TRACK_LENGTH - 2).toFixed(1) + 'px)');
        dom.acts.forEach(({ element, letters, caption }, i) => {
          const [, start, end] = processActs[i];
          const enter = segmentProgress(t, start, start + 0.12);
          const exit =
            i === processActs.length - 1
              ? segmentProgress(t, ...HOME_TIMELINE.hudOut)
              : segmentProgress(t, end - 0.1, end);
          opacity(element, enter > 0 && exit < 1 ? 1 : 0);
          if (enter === 0 || exit === 1) return;
          if (caption) {
            const reveal = easeOutCubic(clamp((enter - 0.35) / 0.65)) * (1 - exit);
            opacity(caption, reveal);
            style(caption, 'transform', 'translateY(' + (8 * (1 - reveal)).toFixed(1) + 'px)');
          }
          letters.forEach((letter, j) => {
            const from = easeOutCubic(clamp(enter * 1.8 - j * 0.08));
            const to = easeInOutCubic(clamp(exit * 1.8 - j * 0.08));
            style(letter, 'transform', 'translateY(' + ((1 - from - to) * 105).toFixed(1) + '%)');
          });
        });
        return moving;
      }
    }),
    []
  );

  return (
    <div ref={root} className="proc-hud">
      <div className="proc-prog" aria-hidden="true">
        <span className="proc-percent">000</span>
        <i>%</i>
      </div>
      <div className="proc-ruler" aria-hidden="true">
        {ticks.map(({ chapter, base }, index) => (
          <div
            className={chapter ? 'tk ch' : 'tk'}
            key={index}
            style={{ top: index * TICK_SPACING, width: base + HOVER_GROWTH, left: 12 - base - HOVER_GROWTH }}
          />
        ))}
        <div className="mk" />
        <div className="hl" />
        <div className="rp" />
      </div>
      <div className="proc-rlabs" aria-hidden="true">
        {chapters.map(({ name, progress }) => (
          <div key={name} style={{ top: progress * TRACK_LENGTH - 9 }}>
            {name}
          </div>
        ))}
      </div>
      <div
        className="proc-rhit"
        role="slider"
        aria-label="Build progress: choose a point to jump to"
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        tabIndex={-1}
        onPointerEnter={() => {
          state.current.on = true;
          invalidate();
        }}
        onPointerLeave={() => {
          if (!state.current.gesture?.drag) {
            state.current.on = false;
            invalidate();
          }
        }}
        onPointerMove={(event) => {
          const current = state.current;
          const progress = eventProgress(event);
          current.y = progress * TRACK_LENGTH;
          const gesture = current.gesture;
          if (gesture?.pointerId === event.pointerId) {
            if (Math.abs(event.clientY - gesture.startY) > DRAG_DISTANCE) gesture.drag = true;
            if (gesture.drag) seek(progress, true);
          }
          invalidate();
        }}
        onPointerDown={(event) => {
          if (event.button !== 0 || state.current.gesture) return;
          state.current.pendingKeyboard = null;
          state.current.gesture = { pointerId: event.pointerId, startY: event.clientY, drag: false };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={(event) => {
          const gesture = state.current.gesture;
          if (gesture?.pointerId !== event.pointerId) return;
          if (!gesture.drag) seek(eventProgress(event), false);
          state.current.gesture = null;
          if (!event.currentTarget.matches(':hover')) state.current.on = false;
          invalidate();
        }}
        onLostPointerCapture={(event) => {
          if (state.current.gesture?.pointerId === event.pointerId) state.current.gesture = null;
          if (!event.currentTarget.matches(':hover')) state.current.on = false;
          invalidate();
        }}
        onKeyDown={keyDown}
      />
      {processActs.map(([title], index) => (
        <div className="act" key={title} aria-hidden="true">
          {Array.from(title, (letter, i) => (
            <span key={i}>{letter}</span>
          ))}
          {buildCaptions[index] && <small>{buildCaptions[index]}</small>}
        </div>
      ))}
    </div>
  );
});
