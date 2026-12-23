import { useEffect, useRef, useState } from 'react';

import type { SystemEffectVariant } from '@/data/system-effects';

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
  const [visible, setVisible] = useState<string | null>(null);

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
      if (!cancelled) setVisible(active.image);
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
      {/* Fetch the initial picture early and warm the others as the panel approaches. */}
      {items.map(({ image }, index) => (
        <img
          key={image}
          ref={image === active.image ? selectedRef : null}
          {...source(image)}
          alt=""
          loading={index === 0 ? 'eager' : 'lazy'}
          fetchPriority="low"
          decoding="async"
          className="absolute inset-0 size-full object-cover grayscale"
          style={{ opacity: image === (visible ?? items[0]?.image) ? 1 : 0 }}
        />
      ))}
      {active.image === visible && (
        <SystemCanvasEffect
          key={active.image}
          variant={active.effect}
          tint={active.canvasTint}
          color={active.color}
          className="absolute inset-0 size-full">
          <img {...source(active.image)} alt="" className="size-full object-cover grayscale" />
        </SystemCanvasEffect>
      )}
    </>
  );
}
