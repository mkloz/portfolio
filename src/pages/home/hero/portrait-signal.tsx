import { type MouseEvent as ReactMouseEvent, type PointerEvent, useEffect, useRef } from 'react';

import { createPortrait, type PortraitController } from './portrait-engine';

/** A finger that stays this long is a press and pushes; one that moves on sooner is a swipe and slices. */
const TOUCH_HOLD_MS = 160;

export const PortraitSignal = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<PortraitController | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const activeKeyRef = useRef<string | null>(null);
  const touchRef = useRef<{ x: number; y: number; timer: number } | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const portrait = createPortrait(canvasRef.current, () => {
      activePointerRef.current = null;
      activeKeyRef.current = null;
    });
    controllerRef.current = portrait;

    return () => {
      portrait?.dispose();
      window.clearTimeout(touchRef.current?.timer);
      controllerRef.current = null;
    };
  }, []);

  const localPoint = (event: PointerEvent<HTMLButtonElement> | ReactMouseEvent<HTMLButtonElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.detail === 0 && event.clientX === 0 && event.clientY === 0) {
      return { x: bounds.width / 2, y: bounds.height / 2 };
    }
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };

  /** Ends the wait that tells a finger's swipe from its press, and returns where the finger came down. */
  const settleTouch = () => {
    const touch = touchRef.current;
    if (touch) window.clearTimeout(touch.timer);
    touchRef.current = null;
    return touch;
  };

  const movePortrait = (event: PointerEvent<HTMLButtonElement>) => {
    if (activePointerRef.current !== null && activePointerRef.current !== event.pointerId) return;
    if (event.pointerType === 'touch' && activePointerRef.current === null) return;
    const point = localPoint(event);
    const touch = touchRef.current;
    if (touch) {
      // Still deciding: a finger that sets off is swiping, so it slices instead of pushing.
      if (Math.hypot(point.x - touch.x, point.y - touch.y) < 10) return;
      settleTouch();
    }
    controllerRef.current?.move(point.x, point.y);
  };

  const snapPortrait = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (event.detail !== 0) return;
    const point = localPoint(event);
    controllerRef.current?.snap(point.x, point.y);
  };

  return (
    <figure className="isolate mx-auto w-full max-w-[22rem] md:max-w-[42rem] lg:mx-0">
      <div className="portrait-frame">
        <button
          type="button"
          data-secret="combo"
          aria-label="Portrait of Mykhailo Kloz. Swipe across it to slice it; press and hold to push the particles aside."
          onPointerMove={movePortrait}
          onPointerLeave={() => controllerRef.current?.leave()}
          onPointerDown={(event) => {
            event.stopPropagation();
            if (
              !event.isPrimary ||
              event.button !== 0 ||
              activePointerRef.current !== null ||
              activeKeyRef.current !== null
            )
              return;
            activePointerRef.current = event.pointerId;
            event.currentTarget.setPointerCapture(event.pointerId);
            const point = localPoint(event);
            if (event.pointerType !== 'touch') {
              controllerRef.current?.press(point.x, point.y);
              return;
            }
            // A finger that stays is a press; one that moves on at once is a swipe. Wait a moment to tell.
            settleTouch();
            controllerRef.current?.aim(point.x, point.y);
            touchRef.current = {
              ...point,
              timer: window.setTimeout(() => {
                if (settleTouch()) controllerRef.current?.press(point.x, point.y);
              }, TOUCH_HOLD_MS)
            };
          }}
          onPointerUp={(event) => {
            if (activePointerRef.current !== event.pointerId) return;
            activePointerRef.current = null;
            // A tap too short to tell pushes briefly where it landed, as a click does.
            const tap = settleTouch();
            if (tap) controllerRef.current?.snap(tap.x, tap.y);
            else controllerRef.current?.release();
            const bounds = event.currentTarget.getBoundingClientRect();
            if (
              event.pointerType === 'touch' ||
              event.clientX < bounds.left ||
              event.clientX > bounds.right ||
              event.clientY < bounds.top ||
              event.clientY > bounds.bottom
            )
              controllerRef.current?.leave();
          }}
          onPointerCancel={() => {
            settleTouch();
            controllerRef.current?.cancel();
          }}
          onLostPointerCapture={() => {
            settleTouch();
            if (activePointerRef.current !== null) controllerRef.current?.cancel();
          }}
          onBlur={() => {
            settleTouch();
            controllerRef.current?.cancel();
          }}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            if (event.repeat || activeKeyRef.current !== null || activePointerRef.current !== null) return;
            activeKeyRef.current = event.key;
            const bounds = event.currentTarget.getBoundingClientRect();
            controllerRef.current?.press(bounds.width / 2, bounds.height / 2);
          }}
          onKeyUp={(event) => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            if (activeKeyRef.current !== event.key) return;
            activeKeyRef.current = null;
            controllerRef.current?.release();
            controllerRef.current?.leave();
          }}
          onClick={snapPortrait}
          data-cursor="Snap"
          data-signal
          className="relative block aspect-[5/4] w-full touch-pan-y select-none overflow-hidden bg-black text-left">
          <span
            className="absolute inset-0 flex items-center justify-center font-display text-[clamp(4rem,16vw,9rem)] text-white/[0.05] before:content-['MK']"
            aria-hidden="true"
          />
          <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden="true" />
        </button>
      </div>
    </figure>
  );
};
