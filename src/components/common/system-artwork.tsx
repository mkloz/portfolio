import { type PointerEvent, useEffect, useRef, useState } from 'react';

import type { SystemEffect } from '@/data/system-effects';
import { useMedia } from '@/hooks/use-media';
import { cn } from '@/lib/utils';

interface Artwork {
  image: string;
  effect: SystemEffect;
}

/** Where a pattern answers the pointer. Elsewhere the picture is all there is. */
const POINTED = '(min-width: 64rem) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

const followPointer = ({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>) => {
  const { left, top } = currentTarget.getBoundingClientRect();
  currentTarget.style.setProperty('--effect-x', `${clientX - left}px`);
  currentTarget.style.setProperty('--effect-y', `${clientY - top}px`);
};

function source(image: string) {
  const small = image.replace(/(?:-960)?\.webp$/, '-640.webp');
  const width = image.endsWith('-960.webp') ? 960 : 1200;
  return {
    sizes: '(max-width: 1023px) 100vw, 67vw',
    srcSet: `${small} 640w, ${image} ${width}w`,
    src: image
  };
}

export function SystemArtwork({ items, active }: { items: readonly Artwork[]; active: Artwork }) {
  const selectedRef = useRef<HTMLImageElement>(null);
  const pointed = useMedia(POINTED);
  // A mouse opens a tab in passing, so its picture is there already. A finger waits for one picture, not for five.
  const [warm] = useState(() => window.matchMedia('(hover: hover)').matches);
  // The slide in the projector, and the one it took the place of.
  const [{ visible, previous }, setSlide] = useState<{ visible: string | null; previous: string | null }>({
    visible: null,
    previous: null
  });

  useEffect(() => {
    const image = selectedRef.current;
    if (!image) return;

    // A slow or failed request must never clear the current artwork or win a later switch.
    let cancelled = false;
    const reveal = async () => {
      try {
        await image.decode();
      } catch {
        if (!image.naturalWidth) return;
      }
      if (cancelled) return;
      setSlide((slide) =>
        slide.visible === active.image ? slide : { visible: active.image, previous: slide.visible }
      );
    };
    if (image.complete && image.naturalWidth) void reveal();
    image.addEventListener('load', reveal);
    return () => {
      cancelled = true;
      image.removeEventListener('load', reveal);
    };
  }, [active.image]);

  return (
    <>
      {items.map(({ image }, index) => {
        const shown = image === (visible ?? items[0]?.image);
        if (!warm && !shown && image !== active.image && image !== previous) return null;
        return (
          <img
            key={image}
            ref={image === active.image ? selectedRef : null}
            {...source(image)}
            alt=""
            loading={warm && index === 0 ? 'eager' : 'lazy'}
            fetchPriority="low"
            decoding="async"
            className={cn(
              'absolute inset-0 size-full object-cover',
              previous && image === visible && 'slide-in',
              image === previous && 'slide-out'
            )}
            style={{ opacity: shown ? 1 : 0 }}
          />
        );
      })}
      {pointed && active.image === visible && (
        <div
          key={active.image}
          data-canvas-fallback={active.effect}
          className={cn('canvas-system-fallback absolute inset-0 size-full', previous && 'slide-settled')}
          onPointerEnter={followPointer}
          onPointerMove={followPointer}>
          <img {...source(active.image)} alt="" className="size-full object-cover" />
          <span className="canvas-system-fallback-field" aria-hidden="true" />
        </div>
      )}
    </>
  );
}
