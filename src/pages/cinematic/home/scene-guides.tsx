import { forwardRef, useImperativeHandle, useRef } from 'react';

import { easeSegment, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { attribute, opacity, style } from './frame-dom';
import type { HeroHandle } from './hero/hero';
import { WINDOW_LEFT, WINDOW_WIDTH } from './process/geometry';

export interface SceneGuidesHandle {
  paint(frame: HomeFrame, card?: ReturnType<HeroHandle['cardSnapshot']>): void;
}

// Fine marks that ride the photo card from the hero into the diagram. They can run beyond the cropped stage on wide
// displays; the pin still clips them to the viewport.
export const SceneGuides = forwardRef<SceneGuidesHandle>(function SceneGuides(_, ref) {
  const root = useRef<HTMLDivElement>(null);
  const guides = useRef<SVGSVGElement>(null);
  const ticks = useRef<SVGGElement>(null);
  const corners = useRef<(SVGGElement | null)[]>([]);

  useImperativeHandle(
    ref,
    () => ({
      paint({ t, geometry }, card) {
        if (!root.current || !guides.current || !ticks.current) return;
        style(root.current, 'transform', geometry.transform);
        const open = smoothstep(segmentProgress(t, ...K.morph));
        // The marks appear as the scroll starts, find the portrait, then ride its top corners into the diagram.
        const marks = smoothstep(segmentProgress(t, 0.04, 0.24)) * (1 - easeSegment(t, [K.tables[0], 1.38]));
        opacity(guides.current, marks);
        if (marks && card) {
          const lock = smoothstep(segmentProgress(t, 0, 0.33));
          const top = lerp(530, card.y, lock);
          const inset = (card.x - WINDOW_LEFT) * lock;
          style(guides.current, 'transform', `translateY(${top.toFixed(1)}px)`);
          attribute(ticks.current, 'opacity', (1 - lock * (1 - open)).toFixed(3));
          corners.current.forEach((node, i) => {
            if (node && i !== 1)
              attribute(node, 'transform', `translate(${(i === 0 ? inset : WINDOW_WIDTH - inset).toFixed(1)} 0)`);
          });
        }
      }
    }),
    []
  );

  return (
    <div className="cin-guides" ref={root} aria-hidden="true">
      <svg ref={guides} width="1440" height="360" fill="none" stroke="white">
        <defs>
          <linearGradient id="cin-guide-falloff" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="white" stopOpacity="0" />
            <stop offset=".5" stopColor="white" stopOpacity=".12" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g transform={`translate(${WINDOW_LEFT + 0.5} 180.5)`}>
          <g ref={ticks}>
            <path d={`M-96 0h${WINDOW_WIDTH + 192}`} strokeOpacity=".065" />
            <path d={`M0 0h${WINDOW_WIDTH}`} strokeOpacity=".17" strokeWidth="5" strokeDasharray="1 51" />
          </g>
          {[0, WINDOW_WIDTH / 2, WINDOW_WIDTH].map((x, i) => (
            <g
              key={x}
              ref={(node) => {
                corners.current[i] = node;
              }}
              transform={`translate(${x} 0)`}>
              <path d="M-.5 -180h1v360h-1z" fill="url(#cin-guide-falloff)" stroke="none" />
              <path d="M-7 0H7M0 -7V7" strokeOpacity=".42" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
});
