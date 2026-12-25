import './photo-viewer.css';

import { useEffect, useEffectEvent, useRef } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { reducedMotion } from '@/lib/media';

const { src, width, height } = cinematicImages.heroPortrait;
const [GROWS_MS, SHRINKS_MS] = [620, 420];
/** A turn of the wheel this far puts it back, as going on with the page would. */
const SCROLLED_AWAY = 30;

interface PhotoViewerProps {
  /** The small photo on the page: it grows from there, and goes back there. It shows the middle of the photo. */
  readonly from: () => DOMRect | undefined;
  /** The dialog is over the page, or has gone: what draws the pointer moves along. */
  readonly onStand: (host: HTMLElement | null) => void;
  readonly onClose: () => void;
}

/** The photo by the name, large. A click anywhere, Escape or the wheel puts it back. */
export function PhotoViewer({ from, onStand, onClose }: PhotoViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const closing = useRef(false);

  /** The photo as it lies in its place on the page: that small, and cut to the part of it that is seen there. */
  const small = () => {
    const place = from();
    const large = image.current?.getBoundingClientRect();
    if (!place?.width || !large?.width) return null;
    const scale = place.height / large.height;
    const cut = Math.max(0, (100 * (1 - place.width / (large.width * scale))) / 2);
    const x = place.x + place.width / 2 - large.x - large.width / 2;
    const y = place.y + place.height / 2 - large.y - large.height / 2;
    return {
      transform: `translate(${x}px,${y}px) scale(${scale})`,
      clipPath: `inset(0 ${cut}% round ${2 / scale}px)`
    };
  };

  const open = useEffectEvent((element: HTMLDialogElement) => {
    element.showModal();
    onStand(element);
    if (reducedMotion()) return;
    const away = small();
    const timing = { duration: GROWS_MS, easing: 'cubic-bezier(.22,1,.36,1)' };
    if (away) image.current?.animate([{ ...away, offset: 0 }], timing);
    element.animate([{ backgroundColor: 'rgb(0 0 0 / 0)', offset: 0 }], timing);
  });
  const stand = useEffectEvent(onStand);
  useEffect(() => {
    const element = dialog.current;
    if (element) open(element);
    return () => stand(null);
  }, []);

  const dismiss = () => {
    const element = dialog.current;
    if (closing.current || !element) return;
    closing.current = true;
    // Closed before it goes, so that focus is back on the small photo.
    const close = () => {
      element.close();
      onClose();
    };
    const away = reducedMotion() ? null : small();
    if (!away || !image.current) return close();
    const timing: KeyframeAnimationOptions = {
      duration: SHRINKS_MS,
      easing: 'cubic-bezier(.5,0,.2,1)',
      fill: 'forwards'
    };
    element.animate([{ backgroundColor: 'rgb(0 0 0 / 0)', offset: 1 }], timing);
    image.current.animate([{ ...away, offset: 1 }], timing).onfinish = close;
  };

  return (
    <dialog
      ref={dialog}
      className="cin-photo-viewer"
      aria-label="Photo"
      onWheel={(event) => {
        if (Math.abs(event.deltaY) >= SCROLLED_AWAY) dismiss();
      }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}>
      <button type="button" aria-label="Close the photo" data-cursor="Close" data-glass="none" onClick={dismiss}>
        <img
          ref={image}
          src={src}
          width={width}
          height={height}
          alt="Me on the big Manchester letters, in a Santa hat"
          draggable="false"
        />
      </button>
    </dialog>
  );
}
