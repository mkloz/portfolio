import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { getSmallImageSrc } from '@/data/project-summaries';
import type { GalleryItem } from '@/data/projects';
import { cn } from '@/lib/utils';

import { SIGNAL_COLORS } from './signal-colors';

const GALLERY_ZOOM_LEVELS = [1, 1.5, 2, 3] as const;
const GALLERY_ZOOM_MIN = GALLERY_ZOOM_LEVELS[0];
const GALLERY_ZOOM_MAX = GALLERY_ZOOM_LEVELS[GALLERY_ZOOM_LEVELS.length - 1];
const GALLERY_DOUBLE_TAP_DELAY = 320;
const GALLERY_GESTURE_HINT_STORAGE_KEY = 'mkloz:gallery-gestures-seen:v1';

type GalleryTouchPoint = {
  x: number;
  y: number;
};

const clampGalleryZoom = (zoom: number) => Math.min(GALLERY_ZOOM_MAX, Math.max(GALLERY_ZOOM_MIN, zoom));

const shouldShowGalleryGestureHint = () => {
  if (typeof window === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return false;
  try {
    return window.localStorage.getItem(GALLERY_GESTURE_HINT_STORAGE_KEY) !== 'true';
  } catch {
    return true;
  }
};

const rememberGalleryGestures = () => {
  try {
    window.localStorage.setItem(GALLERY_GESTURE_HINT_STORAGE_KEY, 'true');
  } catch {
    // The hint can reappear when storage is unavailable.
  }
};

const getTouchDistance = (points: GalleryTouchPoint[]) => {
  const [first, second] = points;
  return Math.hypot(second.x - first.x, second.y - first.y);
};

export const GalleryDialog = ({
  gallery,
  index,
  onIndexChange,
  onClose
}: {
  gallery: GalleryItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const touchPointsRef = useRef<Map<number, GalleryTouchPoint>>(new Map());
  const touchGestureRef = useRef<{
    didPinch: boolean;
    panStart: (GalleryTouchPoint & { scrollLeft: number; scrollTop: number }) | null;
    pinchDistance: number | null;
    pinchZoom: number;
    swipeStartX: number | null;
    tapStart: GalleryTouchPoint | null;
  }>({ didPinch: false, panStart: null, pinchDistance: null, pinchZoom: 1, swipeStartX: null, tapStart: null });
  const desktopPanRef = useRef<(GalleryTouchPoint & { scrollLeft: number; scrollTop: number }) | null>(null);
  const lastTapRef = useRef<(GalleryTouchPoint & { time: number }) | null>(null);
  const activeIndexRef = useRef(index);
  const closeTimerRef = useRef<number | null>(null);
  const isClosingRef = useRef(false);
  const returnFocusRef = useRef<HTMLElement | null>(document.activeElement as HTMLElement | null);
  const [zoom, setZoom] = useState<number>(GALLERY_ZOOM_MIN);
  const [isClosing, setIsClosing] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [showGestureHint, setShowGestureHint] = useState(shouldShowGalleryGestureHint);

  const dismissGestureHint = useCallback(() => {
    setShowGestureHint(false);
    rememberGalleryGestures();
  }, []);

  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }

    isClosingRef.current = true;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, 180);
  }, [onClose]);

  useEffect(() => {
    activeIndexRef.current = index;
    touchPointsRef.current.clear();
    touchGestureRef.current = {
      didPinch: false,
      panStart: null,
      pinchDistance: null,
      pinchZoom: GALLERY_ZOOM_MIN,
      swipeStartX: null,
      tapStart: null
    };
    desktopPanRef.current = null;
    lastTapRef.current = null;
    // Resets the gallery when the image changes; a keyed remount would replace this in the Phase 4 split.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsPanning(false);
    setZoom(GALLERY_ZOOM_MIN);
  }, [index]);

  useEffect(() => {
    if (!showGestureHint) return;
    const timer = window.setTimeout(dismissGestureHint, 4500);
    return () => window.clearTimeout(timer);
  }, [dismissGestureHint, showGestureHint]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const returnFocus = returnFocusRef.current;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
      if (event.key === 'ArrowLeft') {
        onIndexChange((activeIndexRef.current - 1 + gallery.length) % gallery.length);
      }
      if (event.key === 'ArrowRight') onIndexChange((activeIndexRef.current + 1) % gallery.length);
      if (event.key === 'Tab') {
        const controls = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], [tabindex]:not([tabindex="-1"])'
        );
        if (!controls?.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      returnFocus?.focus();
    };
  }, [gallery.length, onIndexChange, requestClose]);

  const item = gallery[index];
  const showPrevious = () => onIndexChange((index - 1 + gallery.length) % gallery.length);
  const showNext = () => onIndexChange((index + 1) % gallery.length);

  const zoomOut = () => {
    setZoom((current) => {
      const next = [...GALLERY_ZOOM_LEVELS].reverse().find((level) => level < current - 0.01);
      return next ?? GALLERY_ZOOM_MIN;
    });
  };

  const zoomIn = () => {
    setZoom((current) => {
      const next = GALLERY_ZOOM_LEVELS.find((level) => level > current + 0.01);
      return next ?? GALLERY_ZOOM_MAX;
    });
  };

  const toggleGalleryZoom = () => {
    setZoom((current) => (current > GALLERY_ZOOM_MIN + 0.01 ? GALLERY_ZOOM_MIN : 2));
  };

  useEffect(() => {
    const adjacentImages = [
      gallery[(index - 1 + gallery.length) % gallery.length]?.image,
      gallery[(index + 1) % gallery.length]?.image
    ].filter(Boolean) as string[];
    const preloaders = adjacentImages.map((src) => {
      const image = new Image();
      image.decoding = 'async';
      image.src = src;
      return image;
    });
    return () => preloaders.forEach((image) => image.removeAttribute('src'));
  }, [gallery, index]);

  const startTouchGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') {
      if (event.button !== 0 || zoom <= GALLERY_ZOOM_MIN + 0.01 || !stageRef.current) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      desktopPanRef.current = {
        x: event.clientX,
        y: event.clientY,
        scrollLeft: stageRef.current.scrollLeft,
        scrollTop: stageRef.current.scrollTop
      };
      setIsPanning(true);
      return;
    }

    if (event.pointerType !== 'touch') return;

    dismissGestureHint();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    const points = touchPointsRef.current;
    points.set(event.pointerId, point);

    if (points.size === 1) {
      touchGestureRef.current.didPinch = false;
      touchGestureRef.current.swipeStartX = zoom <= GALLERY_ZOOM_MIN + 0.01 ? event.clientX : null;
      touchGestureRef.current.tapStart = point;
      touchGestureRef.current.panStart =
        zoom > GALLERY_ZOOM_MIN + 0.01 && stageRef.current
          ? {
              ...point,
              scrollLeft: stageRef.current.scrollLeft,
              scrollTop: stageRef.current.scrollTop
            }
          : null;
      return;
    }

    if (points.size === 2) {
      touchGestureRef.current.didPinch = true;
      touchGestureRef.current.swipeStartX = null;
      touchGestureRef.current.panStart = null;
      touchGestureRef.current.pinchDistance = getTouchDistance([...points.values()]);
      touchGestureRef.current.pinchZoom = zoom;
      touchGestureRef.current.tapStart = null;
    }
  };

  const moveTouchGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && desktopPanRef.current && stageRef.current) {
      event.preventDefault();
      stageRef.current.scrollLeft = desktopPanRef.current.scrollLeft - (event.clientX - desktopPanRef.current.x);
      stageRef.current.scrollTop = desktopPanRef.current.scrollTop - (event.clientY - desktopPanRef.current.y);
      return;
    }

    if (event.pointerType !== 'touch' || !touchPointsRef.current.has(event.pointerId)) return;

    const points = touchPointsRef.current;
    points.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (points.size >= 2 && touchGestureRef.current.pinchDistance) {
      event.preventDefault();
      const distance = getTouchDistance([...points.values()].slice(0, 2));
      const nextZoom = touchGestureRef.current.pinchZoom * (distance / touchGestureRef.current.pinchDistance);
      setZoom(clampGalleryZoom(nextZoom));
      return;
    }

    const panStart = touchGestureRef.current.panStart;
    const stage = stageRef.current;
    if (points.size === 1 && panStart && stage && zoom > GALLERY_ZOOM_MIN + 0.01) {
      event.preventDefault();
      stage.scrollLeft = panStart.scrollLeft - (event.clientX - panStart.x);
      stage.scrollTop = panStart.scrollTop - (event.clientY - panStart.y);
    }
  };

  const endTouchGesture = (event: ReactPointerEvent<HTMLDivElement>, allowSwipe: boolean) => {
    if (event.pointerType === 'mouse') {
      desktopPanRef.current = null;
      setIsPanning(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId))
        event.currentTarget.releasePointerCapture(event.pointerId);
      return;
    }

    if (event.pointerType !== 'touch') return;

    const points = touchPointsRef.current;
    const gesture = touchGestureRef.current;
    const wasPinching = gesture.didPinch || points.size > 1;
    const tapStart = gesture.tapStart;
    points.delete(event.pointerId);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (points.size === 1) {
      const remainingPoint = [...points.values()][0];
      const stage = stageRef.current;
      gesture.pinchDistance = null;
      gesture.panStart =
        stage && zoom > GALLERY_ZOOM_MIN + 0.01
          ? {
              ...remainingPoint,
              scrollLeft: stage.scrollLeft,
              scrollTop: stage.scrollTop
            }
          : null;
      return;
    }

    if (allowSwipe && !wasPinching && zoom <= GALLERY_ZOOM_MIN + 0.01 && gesture.swipeStartX !== null) {
      const distance = event.clientX - gesture.swipeStartX;
      if (Math.abs(distance) >= 45) {
        onIndexChange(distance > 0 ? (index - 1 + gallery.length) % gallery.length : (index + 1) % gallery.length);
      }
    }

    if (
      allowSwipe &&
      !wasPinching &&
      tapStart &&
      Math.hypot(event.clientX - tapStart.x, event.clientY - tapStart.y) < 12
    ) {
      const now = performance.now();
      const previousTap = lastTapRef.current;
      if (
        previousTap &&
        now - previousTap.time <= GALLERY_DOUBLE_TAP_DELAY &&
        Math.hypot(event.clientX - previousTap.x, event.clientY - previousTap.y) < 32
      ) {
        toggleGalleryZoom();
        lastTapRef.current = null;
      } else {
        lastTapRef.current = { x: event.clientX, y: event.clientY, time: now };
      }
    }

    gesture.didPinch = false;
    gesture.panStart = null;
    gesture.pinchDistance = null;
    gesture.pinchZoom = zoom;
    gesture.swipeStartX = null;
    gesture.tapStart = null;
    if (zoom < 1.04) setZoom(GALLERY_ZOOM_MIN);
  };

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const stage = stageRef.current;
      if (!stage) return;
      stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
      stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [index, zoom]);

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Gallery image: ${item.title}`}
      data-state={isClosing ? 'closing' : 'open'}
      className="gallery-dialog fixed inset-0 z-[200] grid min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-[#080808] text-white">
      <header className="gallery-dialog-header grid min-h-16 grid-cols-[1fr_auto] items-center gap-4 border-b border-white/25 px-4 md:min-h-20 md:grid-cols-[1fr_auto_auto] md:px-8">
        <p className="min-w-0 truncate font-semibold md:text-lg">
          <span className="mr-3 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-white/50 md:text-xs">
            {String(index + 1).padStart(2, '0')} / {String(gallery.length).padStart(2, '0')}
          </span>
          {item.title}
        </p>
        <div className="hidden items-center border border-white/30 md:flex" role="group" aria-label="Image zoom">
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoom <= GALLERY_ZOOM_MIN}
            className="gallery-tool-control flex size-11 items-center justify-center border-r border-white/30 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Zoom out">
            <ZoomOut className="size-4" aria-hidden="true" />
          </button>
          <span className="w-16 text-center font-mono text-xs font-semibold tabular-nums" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoom >= GALLERY_ZOOM_MAX}
            className="gallery-tool-control flex size-11 items-center justify-center border-l border-white/30 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Zoom in">
            <ZoomIn className="size-4" aria-hidden="true" />
          </button>
        </div>
        <button
          ref={closeButtonRef}
          onClick={requestClose}
          className="gallery-tool-control flex size-11 items-center justify-center rounded-full border border-white/60 md:size-12"
          aria-label="Close gallery">
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      <div className="gallery-dialog-workspace relative grid min-h-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-stretch md:grid-cols-[5rem_minmax(0,1fr)_5rem]">
        <button
          type="button"
          onClick={showPrevious}
          className="gallery-direction-control group flex min-h-11 items-center justify-center border-r border-white/20"
          aria-label="Previous image">
          <ChevronLeft
            className="size-5 transition-transform duration-150 group-hover:-translate-x-1"
            aria-hidden="true"
          />
        </button>

        <div
          ref={stageRef}
          onPointerDown={startTouchGesture}
          onPointerMove={moveTouchGesture}
          onPointerUp={(event) => endTouchGesture(event, true)}
          onPointerCancel={(event) => endTouchGesture(event, false)}
          onDoubleClick={() => {
            if (!window.matchMedia('(pointer: coarse)').matches) toggleGalleryZoom();
          }}
          className={cn(
            'gallery-dialog-stage min-h-0 overflow-auto bg-[#f4f2ed] p-2 md:p-5',
            zoom > GALLERY_ZOOM_MIN + 0.01 ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
          )}>
          <div className="flex h-full min-h-full min-w-full items-center justify-center">
            <img
              key={item.image}
              src={item.image}
              alt={item.title}
              draggable="false"
              className={cn(
                'gallery-dialog-image shrink-0 object-contain',
                zoom === 1 ? 'size-full max-h-full max-w-full' : 'h-auto max-w-none'
              )}
              style={zoom === 1 ? undefined : { width: `${zoom * 100}%`, maxWidth: 'none' }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={showNext}
          className="gallery-direction-control group flex min-h-11 items-center justify-center border-l border-white/20"
          aria-label="Next image">
          <ChevronRight
            className="size-5 transition-transform duration-150 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </button>

        <div
          className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center border border-white/40 bg-[#080808] shadow-[0_0_0_1px_rgba(0,0,0,0.35)] md:hidden"
          role="group"
          aria-label="Image zoom">
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoom <= GALLERY_ZOOM_MIN}
            className="gallery-tool-control flex size-11 items-center justify-center border-r border-white/30 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Zoom out">
            <ZoomOut className="size-4" aria-hidden="true" />
          </button>
          <span className="w-14 text-center font-mono text-xs font-semibold tabular-nums" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoom >= GALLERY_ZOOM_MAX}
            className="gallery-tool-control flex size-11 items-center justify-center border-l border-white/30 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Zoom in">
            <ZoomIn className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div
          className={cn(
            'pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2 whitespace-nowrap border border-white/35 bg-[#080808] px-3 py-2 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.09em] text-white transition-[opacity,transform] duration-300 motion-reduce:transition-none md:hidden',
            showGestureHint ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
          )}
          aria-hidden="true">
          Swipe to browse <span className="px-1.5 text-[#ffd400]">·</span> Pinch to zoom
        </div>
      </div>

      <footer className="gallery-dialog-footer min-w-0 overflow-hidden border-t border-white/25 px-4 py-3 md:px-8 md:py-4">
        <div
          className="gallery-thumbnail-strip flex w-full min-w-0 max-w-full gap-2 overflow-x-auto pb-1"
          role="list"
          aria-label="Gallery thumbnails">
          {gallery.map((thumbnail, thumbnailIndex) => (
            <button
              type="button"
              role="listitem"
              key={thumbnail.image}
              onClick={() => onIndexChange(thumbnailIndex)}
              aria-label={`View ${thumbnail.title}`}
              aria-current={thumbnailIndex === index ? 'true' : undefined}
              className="gallery-thumbnail group relative h-14 w-20 shrink-0 overflow-hidden border border-white/25 bg-white p-1 md:h-16 md:w-24">
              <img
                src={getSmallImageSrc(thumbnail.image)}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-full object-contain opacity-60 transition-opacity duration-150 group-hover:opacity-100"
              />
              <span
                className={cn(
                  'absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 transition-transform duration-150',
                  thumbnailIndex === index && 'scale-x-100'
                )}
                style={{ backgroundColor: SIGNAL_COLORS[thumbnailIndex % SIGNAL_COLORS.length] }}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </footer>
    </div>,
    document.body
  );
};
