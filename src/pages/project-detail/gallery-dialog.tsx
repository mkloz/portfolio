import { ArrowLeft, ArrowRight, GalleryHorizontal, Maximize2, Minimize2, Minus, Plus, RotateCw, X } from 'lucide-react';
import { type KeyboardEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { getSmallImageSrc } from '@/data/project-summaries';
import type { GalleryItem } from '@/data/projects';

import { useGalleryZoom } from './use-gallery-zoom';

const number = (value: number) => String(value).padStart(2, '0');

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
  const original = useRef(index);
  const closing = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [thumbnails, setThumbnails] = useState(true);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [retry, setRetry] = useState(0);
  const item = gallery[index];
  const count = gallery.length;
  const selectable = count > 1;

  const { stage, image, wheel, down, move, up, ...zoom } = useGalleryZoom();
  function select(next: number) {
    if (next === index) return;
    zoom.reset();
    setState('loading');
    onIndexChange(next);
  }
  const step = (delta: number) => select((index + delta + count) % count);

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
    active.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }, [index, showStrip]);

  useEffect(() => {
    if (!selectable) return;
    for (const delta of [-1, 1]) {
      const img = new Image();
      img.decoding = 'async';
      img.src = gallery[(index + delta + count) % count].image;
    }
  }, [gallery, index, count, selectable]);

  function toggleFullScreen() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void layout.current?.requestFullscreen().catch(() => undefined);
  }

  function animatePhoto(entering: boolean) {
    const photo = image.current;
    const target = source.current?.querySelector('img');
    if (
      !photo ||
      !target ||
      fullscreen ||
      original.current !== index ||
      zoom.scale !== 1 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const a = target.getBoundingClientRect();
    const b = photo.getBoundingClientRect();
    if (a.bottom < 0 || a.top > window.innerHeight || !a.width || !b.width) return;
    const x = a.x + a.width / 2 - b.x - b.width / 2;
    const y = a.y + a.height / 2 - b.y - b.height / 2;
    const scale = Math.min(a.width / b.width, a.height / b.height);
    return photo.animate(
      [
        { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: 0.25 },
        { transform: 'none', opacity: 1 }
      ],
      {
        duration: entering ? 290 : 170,
        direction: entering ? 'normal' : 'reverse',
        easing: entering ? 'cubic-bezier(.22,1,.36,1)' : 'ease-in',
        fill: entering ? 'none' : 'forwards'
      }
    );
  }
  function dismiss() {
    if (closing.current) return;
    const animation = animatePhoto(false);
    if (!animation) {
      onClose();
      return;
    }
    closing.current = true;
    animation.onfinish = onClose;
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
          onPointerDown={state === 'ready' ? down : undefined}
          onPointerMove={move}
          onPointerUp={(event) => {
            const delta = up(event);
            if (delta === 'close') dismiss();
            else if (delta && selectable) step(delta);
          }}
          onPointerCancel={up}>
          {state === 'failed' ? (
            <button
              type="button"
              className="gallery-retry"
              onClick={() => {
                setState('loading');
                setRetry(retry + 1);
              }}>
              <RotateCw size={18} /> Retry image
            </button>
          ) : (
            <>
              {state === 'loading' && (
                <span role="status" className="gallery-loading">
                  Loading image
                </span>
              )}
              <div key={item.image + retry} className="gallery-canvas" data-ready={state === 'ready'}>
                <img
                  ref={image}
                  src={item.image}
                  alt={item.title}
                  draggable="false"
                  onLoad={() => {
                    setState('ready');
                    animatePhoto(true);
                  }}
                  onError={() => setState('failed')}
                  style={{ transform: zoom.transform }}
                />
              </div>
            </>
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
