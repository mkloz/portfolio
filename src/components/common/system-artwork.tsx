import { useEffect, useRef, useState } from 'react';

import type { SystemEffectVariant } from '@/data/system-effects';
import { cn } from '@/lib/utils';

import { SystemCanvasEffect } from './canvas-effects';

interface Artwork {
  image: string;
  effect: SystemEffectVariant;
  canvasTint: [number, number, number];
  color: string;
}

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
      {active.image === visible && (
        <SystemCanvasEffect
          key={active.image}
          variant={active.effect}
          tint={active.canvasTint}
          color={active.color}
          className={cn('absolute inset-0 size-full', previous && 'slide-settled')}>
          <img {...source(active.image)} alt="" className="size-full object-cover" />
        </SystemCanvasEffect>
      )}
    </>
  );
}
