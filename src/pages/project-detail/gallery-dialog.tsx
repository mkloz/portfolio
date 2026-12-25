import { ArrowLeft, ArrowRight, GalleryHorizontal, Maximize2, Minimize2, Minus, Plus, RotateCw, X } from 'lucide-react';
import { type CSSProperties, type KeyboardEvent, type RefObject, useLayoutEffect, useRef, useState } from 'react';

import { getSmallImageSrc } from '@/data/project-summaries';
import type { GalleryItem } from '@/data/projects';

import { useGalleryStage } from './use-gallery-stage';

const number = (value: number) => String(value).padStart(2, '0');
/** The pictures laid out beside the open one, so a drag or a run of key presses always has the next in sight. */
const BESIDE = [-2, -1, 0, 1, 2];
/** Far enough that a picture picked from the thumbnails shares no place with the ones on show. */
const ELSEWHERE = 1000;
const wrap = (index: number, count: number) => ((index % count) + count) % count;

export function GalleryDialog({
  gallery,
  index,
  onIndexChange,
  onClose,
  source
}: {
  source: RefObject<HTMLElement | null>;
  gallery: GalleryItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}) {
  const layout = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const closing = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [thumbnails, setThumbnails] = useState(true);
  /** How each picture's file has fared, by its address. */
  const [media, setMedia] = useState<Partial<Record<string, 'ready' | 'failed'>>>({});
  const [retry, setRetry] = useState(0);
  const item = gallery[index];
  const count = gallery.length;
  const selectable = count > 1;
  const state = media[item.image] ?? 'loading';

  const { stage, strip: slides, image, wheel, down, move, up, carry, release, ...zoom } = useGalleryStage(selectable);
  // Each picture keeps its place in a line without end while the open one changes, so a neighbour that has been
  // carried in is the same element, already drawn. The address changes a moment after a key, so quick presses add up
  // in `asked`, and the line moves on by as many of them as the address has caught up with.
  const [asked, setAsked] = useState(0);
  const [line, setLine] = useState({ index, place: 0 });
  if (line.index !== index) {
    let places = Math.sign(asked);
    while (places && Math.abs(places) <= Math.abs(asked) && wrap(line.index + places, count) !== index)
      places += Math.sign(asked);
    const known = places && Math.abs(places) <= Math.abs(asked);
    setLine({ index, place: line.place + (known ? places : ELSEWHERE) });
    setAsked(known ? asked - places : 0);
  }
  const wanted = useRef(index);
  const placed = useRef(line.place);
  useLayoutEffect(() => {
    const places = line.place - placed.current;
    placed.current = line.place;
    if (Math.abs(places) >= ELSEWHERE) release({ x: 0, v: 0 });
    else if (places) carry(places);
    // The strip moves only when the picture in the middle changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line.place]);
  useLayoutEffect(() => {
    if (!asked) wanted.current = index;
  }, [asked, index]);

  function select(next: number, by = 0) {
    if (next === wanted.current) return;
    zoom.reset();
    wanted.current = next;
    setAsked(by ? (known) => known + by : 0);
    onIndexChange(next);
  }
  const step = (delta: number) => select(wrap(wanted.current + delta, count), delta);

  const showStrip = selectable && thumbnails;

  useLayoutEffect(() => {
    const element = dialog.current!;
    const previous = document.body.style.overflow;
    const trigger = source.current;
    document.body.style.overflow = 'hidden';
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === layout.current);
    document.addEventListener('fullscreenchange', syncFullscreen);
    element.showModal();
    close.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      element.close();
      document.body.style.overflow = previous;
      // Hash navigation can move focus back to the document after the dialog closes.
      requestAnimationFrame(() => {
        if (trigger?.isConnected && document.activeElement === document.body) trigger.focus({ preventScroll: true });
      });
    };
  }, [source]);

  useLayoutEffect(() => {
    if (!showStrip) return;
    const active = strip.current?.querySelector<HTMLButtonElement>('[aria-current]');
    if (!active) return;
    if (strip.current?.contains(document.activeElement)) active.focus({ preventScroll: true });
    const [thumbnail, row] = [active, active.parentElement ?? active].map((node) => node.getBoundingClientRect());
    // Only the strip moves. Asked of the thumbnail itself, the browser would push the whole viewer aside too, because
    // the next picture waits beside it.
    strip.current?.scrollBy({
      left: thumbnail.left + thumbnail.width / 2 - (row.left + row.width / 2),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }, [index, showStrip]);

  function toggleFullScreen() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void layout.current?.requestFullscreen().catch(() => undefined);
  }

  /** Between the picture's own tile on the page and its place here; null when that tile is not in sight. */
  function flight() {
    const photo = image.current;
    if (
      !photo ||
      !stage.current ||
      fullscreen ||
      zoom.scale !== 1 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return null;
    const tile = Array.from(document.querySelectorAll('.gallery-tile:not([hidden]) img')).find(
      (picture) => picture.getAttribute('src') === item.image
    );
    if (!tile) return null;
    const a = tile.getBoundingClientRect();
    // The photograph fills the stage; its own box may be pulled about by a finger.
    const b = stage.current.getBoundingClientRect();
    if (a.bottom < 0 || a.top > window.innerHeight || !a.width || !b.width) return null;
    const x = a.x + a.width / 2 - b.x - b.width / 2;
    const y = a.y + a.height / 2 - b.y - b.height / 2;
    const scale = Math.min(a.width / b.width, a.height / b.height);
    return { photo, away: { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: 0.25 } };
  }
  const opened = useRef(false);
  function arrive() {
    if (opened.current) return;
    opened.current = true;
    const way = flight();
    way?.photo.animate([{ ...way.away, offset: 0 }], { duration: 290, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  function dismiss() {
    const element = dialog.current;
    if (closing.current || !element) return;
    closing.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }
    const way = flight();
    element.style.setProperty('--pull', '1');
    const leave = way
      ? way.photo.animate([{ ...way.away, offset: 1 }], { duration: 200, easing: 'ease-in', fill: 'forwards' })
      : element.animate([{ opacity: 0, offset: 1 }], { duration: 160, easing: 'ease-out', fill: 'forwards' });
    leave.onfinish = onClose;
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.key;
    if (event.shiftKey && zoom.scale > 1 && key.startsWith('Arrow')) {
      zoom.pan(
        key === 'ArrowLeft' ? 64 : key === 'ArrowRight' ? -64 : 0,
        key === 'ArrowUp' ? 64 : key === 'ArrowDown' ? -64 : 0
      );
    } else if (key === 'ArrowLeft') step(-1);
    else if (key === 'ArrowRight') step(1);
    else if (key === 'Home') select(0);
    else if (key === 'End') select(count - 1);
    else if (key === '+' || key === '=') zoom.zoomIn();
    else if (key === '-') zoom.zoomOut();
    else if (key === '0') zoom.reset();
    else if (key === 'f' && document.fullscreenEnabled) toggleFullScreen();
    else return;
    event.preventDefault();
  };

  return (
    <dialog
      ref={dialog}
      className="gallery-viewer"
      aria-label="Image gallery"
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}>
      <div ref={layout} className="gallery-layout">
        <div className="gallery-heading-line" aria-live="polite" aria-atomic="true">
          <span>
            {number(index + 1)} / {number(count)}
          </span>
          <strong>{item.title}</strong>
        </div>
        <div className="gallery-zoom" role="group" aria-label="Image zoom">
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out (-)"
            onClick={zoom.zoomOut}
            disabled={zoom.scale <= 1}>
            <Minus size={18} />
          </button>
          <button type="button" className="gallery-percent" onClick={zoom.reset} title="Reset zoom (0)">
            {Math.round(zoom.scale * 100)}%<span className="sr-only"> Reset zoom</span>
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in (+)"
            onClick={zoom.zoomIn}
            disabled={zoom.scale >= 4 || state !== 'ready'}>
            <Plus size={18} />
          </button>
        </div>
        <div className="gallery-tools">
          {selectable && (
            <button
              type="button"
              aria-label="Show thumbnails"
              title={showStrip ? 'Hide thumbnails' : 'Show thumbnails'}
              aria-pressed={showStrip}
              onClick={() => setThumbnails(!thumbnails)}>
              <GalleryHorizontal size={19} />
            </button>
          )}
          {document.fullscreenEnabled && (
            <button
              type="button"
              className="gallery-fullscreen"
              aria-label={fullscreen ? 'Exit full screen' : 'Enter full screen'}
              onClick={toggleFullScreen}>
              {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          )}
          <button ref={close} type="button" aria-label="Close gallery" title="Close (Esc)" onClick={dismiss}>
            <X size={22} />
          </button>
        </div>
        {selectable && (
          <button type="button" className="gallery-prev" onClick={() => step(-1)} aria-label="Previous image">
            <ArrowLeft size={21} />
          </button>
        )}
        <div
          ref={stage}
          className="gallery-stage"
          data-zoomed={zoom.scale > 1}
          data-dragging={zoom.dragging}
          onWheel={wheel}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={(event) => {
            const delta = up(event);
            if (delta === 'close') dismiss();
            else if (delta && selectable) step(delta);
          }}
          onPointerCancel={up}>
          {state === 'loading' && (
            <span role="status" className="gallery-loading">
              Loading image
            </span>
          )}
          <div ref={slides} className="gallery-slides">
            {(selectable ? BESIDE : [0]).map((beside) => {
              const slide = gallery[wrap(index + beside, count)];
              const open = beside === 0;
              return (
                <div
                  key={line.place + beside}
                  className="gallery-canvas"
                  data-ready={media[slide.image] === 'ready'}
                  style={{ '--beside': beside } as CSSProperties}>
                  {media[slide.image] !== 'failed' && (
                    <img
                      key={retry}
                      ref={open ? image : undefined}
                      src={slide.image}
                      alt={open ? slide.title : ''}
                      fetchPriority={open ? 'high' : 'low'}
                      decoding="async"
                      draggable="false"
                      onLoad={() => {
                        setMedia((known) => ({ ...known, [slide.image]: 'ready' }));
                        if (open) arrive();
                      }}
                      onError={() => setMedia((known) => ({ ...known, [slide.image]: 'failed' }))}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {state === 'failed' && (
            <button
              type="button"
              className="gallery-retry"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => {
                setMedia(({ [item.image]: _, ...others }) => others);
                setRetry(retry + 1);
              }}>
              <RotateCw size={18} /> Retry image
            </button>
          )}
        </div>
        {selectable && (
          <button type="button" className="gallery-next" onClick={() => step(1)} aria-label="Next image">
            <ArrowRight size={21} />
          </button>
        )}
        {showStrip && (
          <div ref={strip} className="gallery-film" role="group" aria-label="Gallery thumbnails">
            {gallery.map((thumbnail, i) => (
              <button
                key={thumbnail.image}
                type="button"
                aria-current={i === index ? 'true' : undefined}
                tabIndex={i === index ? 0 : -1}
                onClick={() => select(i)}
                aria-label={`View ${thumbnail.title}`}
                title={thumbnail.title}>
                <img draggable="false" src={getSmallImageSrc(thumbnail.image)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
