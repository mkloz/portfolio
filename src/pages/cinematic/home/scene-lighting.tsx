import { forwardRef, useImperativeHandle, useRef } from 'react';

import { easeSegment, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { attribute, opacity, style } from './frame-dom';
import type { HeroHandle } from './hero/hero';
import { WINDOW_LEFT, WINDOW_WIDTH } from './process/geometry';

export interface SceneLightingHandle {
  paint(frame: HomeFrame<unknown>, card?: ReturnType<HeroHandle['cardSnapshot']>): void;
}

// Light can spill beyond the cropped stage on wide displays. The pin still clips it to the viewport.
export const SceneLighting = forwardRef<SceneLightingHandle>(function SceneLighting(_, ref) {
  const root = useRef<HTMLDivElement>(null);
  const daylight = useRef<HTMLDivElement>(null);
  const guides = useRef<SVGSVGElement>(null);
  const ticks = useRef<SVGGElement>(null);
  const corners = useRef<(SVGGElement | null)[]>([]);
  const build = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    paint({ t, geometry, pointer, reducedMotion }, card) {
      if (!root.current || !daylight.current || !guides.current || !ticks.current || !build.current) return;
      style(root.current, 'transform', geometry.transform);
      const open = smoothstep(segmentProgress(t, ...K.morph));
      opacity(daylight.current, 1 - open);
      if (open < 1) {
        const drift = reducedMotion ? 0 : 1 - open;
        const x = 16 * pointer.smoothed.x * drift;
        const y = 10 * pointer.smoothed.y * drift - 68 * open;
        style(daylight.current, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`);
      }

      // The outside marks find the portrait, then ride its top corners into the diagram.
      const marks = 1 - easeSegment(t, [K.tables[0], 1.38]);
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

      const toReel = easeSegment(t, K.toRow);
      opacity(build.current, open * (1 - toReel));
      if (card && open > 0 && toReel < 1) {
        style(build.current, 'transform', `translateY(${(card.y + card.height / 2 - 450).toFixed(1)}px)`);
      }
    }
  }));

  return (
    <div className="cin-lighting" ref={root} aria-hidden="true">
      <div className="cin-daylight" ref={daylight} />
      <svg ref={guides} width="1440" height="360" className="cin-guides" fill="none" stroke="white">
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
      <div className="cin-build-light" ref={build} />
    </div>
  );
});
