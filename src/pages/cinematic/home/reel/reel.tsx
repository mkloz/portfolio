import './reel.css';

import type { MouseEvent } from 'react';
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { createPrintHover, type PrintHover } from '@/components/motion/print-hover';
import { RollText } from '@/components/motion/roll-text';
import { FEATURED_PROJECT } from '@/data/cinematic/featured-project';
import { githubBase, projectRows, projectSlugs } from '@/data/cinematic/home-reel';
import { clamp, easeInOutCubic, easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { reelRowTime } from '../chapters';
import { attribute, setInert, style } from '../frame-dom';
import type { ProcessReelFrame } from '../process/process';
import { READING_IDS } from '../reading-order';
import {
  createReelPosition,
  REEL_IMAGE_HEIGHT,
  REEL_IMAGE_TOP,
  REEL_IMAGE_WIDTH,
  reelDim,
  reelScale
} from './geometry';

const WORD_STAGGER_MS = 12;
const WORD_FADE_MS = 270;

const bend = (x: number) => (Math.min(80, 14 * x + 4 * x * x) * Math.PI) / 180;
function reelDrum(distance: number) {
  const absolute = Math.abs(distance),
    sign = distance < 0 ? -1 : 1;
  if (absolute < 1e-4) return { y: 450, z: 0, angle: 0 };
  const x = Math.min(absolute, 3.2),
    count = Math.max(2, Math.ceil(x / 0.04)),
    step = x / count;
  let y = 0,
    z = 0;
  for (let i = 0; i < count; i++) {
    const angle = bend((i + 0.5) * step);
    y += Math.cos(angle) * step;
    z += Math.sin(angle) * step;
  }
  return { y: 450 + sign * REEL_IMAGE_HEIGHT * y, z: -REEL_IMAGE_HEIGHT * z, angle: (-sign * bend(x) * 180) / Math.PI };
}
export interface ReelPaint {
  readonly process: ProcessReelFrame;
  readonly active: boolean;
  readonly moving: boolean;
  readonly row: number;
  /** How far the last project's picture has turned to colour: the bridge's drop takes it over from there. */
  readonly lastColor: number;
}
export interface ReelHandle {
  paint(frame: HomeFrame<unknown>, finePointer: boolean): ReelPaint;
  seek(index: number): void;
  title(index: number): HTMLElement | null;
  link(index: number): HTMLAnchorElement | null;
  /** The row's picture in colour and the frame it is cropped to; the first row shows the finished build instead. */
  picture(index: number): { image: HTMLImageElement; frame: HTMLElement } | null;
  current(): number;
  pointAt(element: Element | null, x: number, y: number): void;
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
const plain = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
function Github() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"
      />
    </svg>
  );
}
function Live() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3" />
    </svg>
  );
}
export const Reel = forwardRef<ReelHandle, ReelProps>(function Reel({ onSeek, onOpenProject, invalidate }, ref) {
  const root = useRef<HTMLElement>(null),
    band = useRef<HTMLDivElement>(null);
  /** The picture under a mouse lifts off its frame as cloth. */
  const hover = useRef<PrintHover | null>(null);
  useEffect(() => {
    const current = createPrintHover();
    hover.current = current;
    return () => {
      current.dispose();
      hover.current = null;
    };
  }, []);
  const titles = useRef<(HTMLElement | null)[]>([]),
    links = useRef<(HTMLAnchorElement | null)[]>([]);
  const state = useRef({
    position: createReelPosition(),
    named: -2,
    pointed: null as HTMLElement | null,
    sheet: false,
    colors: projectRows.map(() => 0),
    current: -1,
    previous: -1,
    since: 0,
    previousSince: 0,
    until: 0,
    rowsHidden: false
  });
  const [menu, setMenu] = useState(-1);
  const nodes = useRef<{
    column: HTMLElement | null;
    chrome: HTMLElement[];
    rows: {
      image: HTMLElement | null;
      text: HTMLElement;
      title: HTMLElement | null;
      year: HTMLElement | null;
      words: HTMLElement[];
      /** The description itself, unseen over the words drawn for its reveal; it highlights once every word shows. */
      copy: HTMLElement | null;
      actions: HTMLElement[];
      act: HTMLElement | null;
      /** Each layer's colour picture and vignette: the sharp one, then the two blurred copies. */
      colors: HTMLElement[][];
      dim: HTMLElement | null;
      layers: HTMLElement[];
    }[];
  } | null>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    nodes.current = {
      column: el.querySelector('.reel-index-column'),
      chrome: Array.from(el.querySelectorAll('[data-chrome]')),
      rows: Array.from(el.querySelectorAll<HTMLElement>('[data-row]')).flatMap((row) => {
        const text = row.querySelector<HTMLElement>('.wt');
        if (!text) return [];
        const image = row.querySelector<HTMLElement>('.wimg');
        return [
          {
            image,
            text,
            title: text.querySelector('b'),
            year: text.querySelector('em'),
            words: Array.from(text.querySelectorAll('.wt-word')),
            copy: text.querySelector('p .selection-copy'),
            actions: Array.from(text.querySelectorAll('.wact > a, .wact .wib')),
            act: text.querySelector('.wact'),
            colors: image
              ? Array.from(image.querySelectorAll('.reel-layer'), (layer) =>
                  Array.from(layer.querySelectorAll<HTMLElement>('.c,.vig'))
                )
              : [],
            dim: image?.querySelector('.reel-dim') ?? null,
            layers: image ? Array.from(image.querySelectorAll('.reel-layer')) : []
          }
        ];
      })
    };
    return () => {
      nodes.current = null;
    };
  }, []);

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
        !(target instanceof Element && target.closest('a,button,.wmenu,nav,.wimg'))
      );
    };
    const move = (event: PointerEvent) => {
      root.current?.querySelector<HTMLElement>('[data-row] .wt')?.classList.toggle('chov', inBand(event));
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
    pointAt(element, x, y) {
      const s = state.current;
      const image = element?.closest<HTMLElement>('.wimg,.proc-pUI[data-cursor]') ?? null;
      if (image !== s.pointed) {
        hover.current?.leave();
        s.pointed = image;
        const picture = image?.querySelector<HTMLImageElement>('.reel-layer-0 img.c');
        s.sheet = !!(
          image &&
          picture &&
          hover.current?.enter(
            {
              frame: image,
              picture,
              before: image.querySelector('.reel-dim'),
              // Left for another, the row's own colour picture lies down from where the canvas had lifted it.
              onLetGo: ({ amount, scale, timing }) => {
                picture.parentElement?.animate([{ scale }, { scale: '1 1' }], timing);
                picture.animate([{ opacity: amount }, { opacity: 0 }], timing);
              }
            },
            { clientX: x, clientY: y }
          )
        );
      } else if (image) hover.current?.move({ clientX: x, clientY: y });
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
    paint(frame, finePointer = true) {
      const el = root.current,
        { t, now, reducedMotion } = frame,
        s = state.current;
      let raw = 0;
      K.list.forEach((range) => {
        raw += easeSegment(t, range);
      });
      const { index, moving } = s.position(raw, t >= K.list[0][0] && t <= K.list[LAST - 1][1], frame);
      const cursor = index + 3.4 * easeInOutCubic(segmentProgress(t, ...K.reelExit));
      const near = Math.round(cursor),
        wIn = easeSegment(t, K.workIn),
        wOut = segmentProgress(t, ...K.reelOut);
      const next = wIn > 0.6 && near >= 0 && near < projectRows.length && Math.abs(cursor - near) < 0.2 ? near : -1;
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
      // Keep the fallback layers, the live app and the final handoff in sync with the pointer.
      let changing = false;
      const pointed = s.pointed;
      const rows = nodes.current?.rows;
      // Keep the backing prints monochrome through the entire WebGL handoff.
      // A rapid crossing can move the canvas before its previous lift has settled.
      if (wIn > 0 && wOut < 1 && !s.sheet) {
        const amount = 1 - Math.exp(-frame.dt * 10);
        const release = 1 - Math.exp(-frame.dt * 16);
        s.colors.forEach((value, i) => {
          const hovered =
            pointed && (i === FEATURED ? pointed.classList.contains('proc-pUI') : pointed === rows?.[i].image);
          const goal = (finePointer ? hovered : i === s.current) ? 1 : 0;
          if (value === goal) return;
          s.colors[i] =
            reducedMotion || Math.abs(value - goal) < 0.003 ? goal : lerp(value, goal, goal ? amount : release);
          changing ||= s.colors[i] !== goal;
        });
      } else s.colors.fill(0);
      const colorFor = (i: number) => s.colors[i];
      const painted = {
        moving,
        process: { firstRow: reelDrum(-cursor), cursor, color: colorFor(0) },
        active: moving || changing || (now < s.until && !reducedMotion),
        row: s.current,
        lastColor: colorFor(LAST)
      };
      const shown = wIn * (1 - wOut);
      if (el) {
        style(el, 'opacity', String(shown));
        setInert(el, wIn <= 0.6 || wOut > 0.5);
        const cached = nodes.current;
        if (!cached) return painted;
        // While the reel is hidden, its rows keep what they last showed; the frame it shows again repaints them.
        const hidden = shown === 0;
        if (hidden && s.rowsHidden) return painted;
        s.rowsHidden = hidden;
        const { column } = cached;
        // A neighbour comes into focus. The centred picture opens its case study.
        if (s.named !== s.current) {
          s.named = s.current;
          cached.rows.forEach(({ image }, i) => {
            if (image) image.dataset.cursor = i === s.current ? 'Open' : 'View';
          });
        }
        if (column) style(column, 'transform', `translateY(${(-72 * index).toFixed(2)}px)`);
        cached.chrome.forEach((node) => {
          style(node, 'opacity', String(1 - segmentProgress(t, K.reelExit[0] + 0.02, K.reelExit[0] + 0.3)));
        });
        cached.rows.forEach((row, i) => {
          const d = i - cursor,
            ad = Math.abs(d),
            focus = clamp(1 - ad);
          const { image, text, title, year, words, copy, actions, act, colors, dim, layers } = row;
          if (image) {
            // As the reel leaves, the last picture becomes the bridge's drop, which takes its place exactly.
            const dropped = i === LAST && t >= K.dropGather[0];
            const pictureShown =
              (dropped ? 0 : 1) *
              (i === 1 ? segmentProgress(t, K.workIn[0] + 0.1, K.workIn[1]) : 1) *
              (1 - segmentProgress(ad, 2.15, 2.9));
            style(image, 'opacity', String(pictureShown));
            style(image, 'pointerEvents', wIn > 0.6 && wOut <= 0.5 && ad < 2 && !dropped ? 'auto' : 'none');
            // A picture out of sight keeps what it last showed; the frame that brings it back writes the rest.
            if (pictureShown > 0) {
              const dr = reelDrum(d);
              const y = dr.y - 450;
              style(
                image,
                'transform',
                dr.angle
                  ? `translateY(${y.toFixed(2)}px) translateZ(${dr.z.toFixed(1)}px) rotateX(${dr.angle.toFixed(2)}deg) scale(${reelScale(d).toFixed(4)})`
                  : 'none'
              );
              style(image, 'zIndex', String(20 - Math.round(ad * 4)));
              const blur = Math.max(0, (ad - 1.1) * 5);
              const layerShown = [1, clamp(blur / 4.5), clamp((blur - 4.5) / 4.5)];
              if (layers[1]) style(layers[1], 'opacity', String(layerShown[1]));
              if (layers[2]) style(layers[2], 'opacity', String(layerShown[2]));
              if (dim) style(dim, 'opacity', String(reelDim(d).toFixed(3)));
              // A blurred copy's colour matters only while the copy shows.
              colors.forEach((nodes, layer) => {
                if (layerShown[layer] > 0) nodes.forEach((n) => style(n, 'opacity', String(colorFor(i))));
              });
            }
          }
          // The last project's text clears early as the reel leaves, so the drop its picture becomes is alone.
          const clearing = i === LAST ? 1 - segmentProgress(t, K.dropGather[0], K.dropGather[0] + 0.2) : 1;
          const textShown = (1 - segmentProgress(ad, 1.4, 2)) * clearing;
          style(text, 'opacity', String(textShown));
          if (textShown > 0)
            style(
              text,
              'transform',
              `translateY(calc(${(d * REEL_IMAGE_HEIGHT - 18 * (1 - focus)).toFixed(2)}px - ${(50 * focus).toFixed(2)}%))`
            );
          style(text, 'pointerEvents', wIn > 0.6 && wOut <= 0.5 && ad < 2 ? 'auto' : 'none');
          // The first project's text is whole from the moment the reel brings it in: no fade-up of its title and
          // no word-by-word reveal. It still dims like the others once another project takes over.
          const settled = i === FEATURED && (i === s.current || (wIn <= 0.6 && near === FEATURED));
          const lit = settled
            ? 1
            : i === s.current
              ? reducedMotion
                ? 1
                : easeInOutCubic(clamp((now - s.since) / 420))
              : i === s.previous
                ? reducedMotion
                  ? 0
                  : 1 - easeInOutCubic(clamp((now - s.previousSince) / 420))
                : 0;
          const tc = Math.round(lerp(112, 255, lit)),
            yc = Math.round(lerp(108, 176, lit));
          const q = i === s.previous && !reducedMotion ? 1 - clamp((now - s.previousSince) / 240) : 0;
          // A row's words out of sight keep what they last showed; its links stay inert or not regardless.
          if (textShown > 0) {
            // Dimmed by colour rather than transparency, so a selection over them is as bright as anywhere.
            if (title) style(title, 'color', `rgb(${tc} ${tc} ${tc})`);
            if (year) style(year, 'color', `rgb(${yc} ${yc} ${yc})`);
            words.forEach((word, j) => {
              style(
                word,
                'opacity',
                String(
                  settled
                    ? 1
                    : i === s.current
                      ? reducedMotion
                        ? 1
                        : clamp((now - s.since - j * WORD_STAGGER_MS) / WORD_FADE_MS)
                      : q
                )
              );
            });
            const whole =
              settled ||
              (i === s.current &&
                (reducedMotion || now - s.since >= (words.length - 1) * WORD_STAGGER_MS + WORD_FADE_MS));
            if (copy) attribute(copy, 'data-hold', String(!whole));
          }
          actions.forEach((action, j) => {
            const shown = settled
              ? 1
              : i === s.current
                ? reducedMotion
                  ? 1
                  : clamp((now - s.since - words.length * WORD_STAGGER_MS - 50 - j * 55) / 330)
                : q;
            style(action, 'opacity', String(shown));
            style(action, 'visibility', shown > 0.002 ? 'visible' : 'hidden');
            setInert(action, shown <= 0.002);
            // The first project's link, once fully shown, asks to be opened: the build was not the whole of it.
            if (i === FEATURED && j === 0) {
              const inviting = i === s.current && shown >= 1;
              if (action.classList.contains('is-inviting') !== inviting)
                action.classList.toggle('is-inviting', inviting);
            }
          });
          if (act) setInert(act, i !== s.current || wIn <= 0.6 || wOut > 0.5);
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
      <div
        className="reel-band"
        style={{ top: REEL_IMAGE_TOP, height: REEL_IMAGE_HEIGHT }}
        ref={band}
        data-chrome
        aria-hidden="true"
      />
      <div className="reel-label" data-chrome>
        <b>Selected work</b>
        <span>Six projects, 2023 to now</span>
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
        <div data-row key={row[0]}>
          {i > 0 && (
            <div
              className="wimg"
              style={{
                top: REEL_IMAGE_TOP,
                width: REEL_IMAGE_WIDTH,
                height: REEL_IMAGE_HEIGHT,
                left: 720 - REEL_IMAGE_WIDTH / 2 + row[4]
              }}
              onClick={(event) => {
                if (plain(event)) openOrSeek(i);
              }}
              data-testid={`cinematic-reel-image-${i}`}>
              {[0, 1, 2].map((level) => (
                <div className={`reel-layer reel-layer-${level}`} key={level}>
                  <img src={cinematicImages.reel[(i - 1) * 2].src} alt={level === 0 ? `${row[0]} screen` : ''} />
                  <img className="c" src={cinematicImages.reel[(i - 1) * 2 + 1].src} alt="" fetchPriority="low" />
                  <div className="vig" />
                </div>
              ))}
              <div className="reel-dim" />
            </div>
          )}
          <div
            className="wt"
            onClick={(e) => {
              if (!plain(e) || !(e.target instanceof Element) || e.target.closest('a,button,.wmenu')) return;
              openOrSeek(i);
            }}
            onPointerEnter={(e) => {
              if (i === FEATURED) e.currentTarget.classList.add('chov');
            }}
            onPointerLeave={(e) => e.currentTarget.classList.remove('chov')}>
            <div className="hd">
              <b
                ref={(node) => {
                  titles.current[i] = node;
                }}>
                {row[0]}
              </b>
              <em>{row[1]}</em>
            </div>
            <p>
              {row[2].split(' ').map((word, j) => (
                <span className="wt-word" data-piece={word + ' '} aria-hidden="true" key={j} />
              ))}
              <span className="selection-copy">{row[2]}</span>
            </p>
            <div className="wact">
              <a
                className={i === FEATURED ? 'wview wview-featured' : 'wview'}
                ref={(node) => {
                  links.current[i] = node;
                }}
                href={`/projects/${projectSlugs[i]}`}
                aria-label={`${i === FEATURED ? 'Open the full project' : 'View project'}, ${row[0]}`}
                onClick={(e) => {
                  if (plain(e)) {
                    e.preventDefault();
                    onOpenProject(projectSlugs[i], i);
                  }
                }}>
                <RollText text={i === FEATURED ? 'Open the full project' : 'View project'} hover />
                <ProjectArrow className="size-6" />
              </a>
              <div className="wicons">
                <a
                  className="wib"
                  href={row[6]}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${row[0]} live site`}>
                  <Live />
                  <span className="wtip">Live site</span>
                </a>
                <button
                  className="wib"
                  type="button"
                  aria-label={row[5].length ? `${row[0]} source code` : `${row[0]} source code is private`}
                  aria-disabled={!row[5].length || undefined}
                  aria-controls={row[5].length ? `reel-source-${i}` : undefined}
                  aria-expanded={row[5].length ? menu === i : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (row[5].length) {
                      setMenuState(menu === i ? -1 : i);
                      invalidate();
                    }
                  }}>
                  <Github />
                  <span className="wtip">{row[5].length ? 'Source code' : 'Private repository'}</span>
                </button>
                {row[5].length > 0 && (
                  <div
                    id={`reel-source-${i}`}
                    className={`wmenu${menu === i ? ' open' : ''}`}
                    ref={(node) => {
                      if (node) node.inert = menu !== i;
                    }}>
                    {row[5].map((repo) => (
                      <a
                        href={githubBase + repo}
                        target="_blank"
                        rel="noopener noreferrer"
                        key={repo}
                        aria-label={repo.endsWith('frontend') ? 'Frontend repository' : 'Backend repository'}>
                        <Github />
                        <RollText
                          text={repo.endsWith('frontend') ? 'Frontend repository' : 'Backend repository'}
                          hover
                        />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
});
