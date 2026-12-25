import { type PointerEvent, useEffect, useId, useRef } from 'react';

import { ProjectArrow } from '@/components/icons/project-arrow';
import { reelHeading } from '@/data/cinematic/home-copy';
import { projectSummaries } from '@/data/project-summaries';
import { useGoToSection } from '@/hooks/use-go-to-section';
import { isKeyboardClick } from '@/lib/plain-click';

import { createDial, TICKS } from './dial';

const years = projectSummaries.map(({ year }) => year);
const period = `${Math.min(...years)} \u2014 ${Math.max(...years)}`;

/** The seal beside the name. It leads to the projects, and it is also a dial: flick it round and it runs on. */
export const WorkStamp = () => {
  const goToSection = useGoToSection();
  const ringId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const faceRef = useRef<HTMLSpanElement>(null);
  const dialRef = useRef<ReturnType<typeof createDial> | null>(null);

  useEffect(() => {
    if (!buttonRef.current || !faceRef.current) return;
    const dial = createDial(faceRef.current, buttonRef.current);
    dialRef.current = dial;
    return () => {
      dial.destroy();
      dialRef.current = null;
    };
  }, []);

  const release = (event: PointerEvent) => dialRef.current?.release(event.nativeEvent);

  return (
    <button
      ref={buttonRef}
      type="button"
      className="work-stamp"
      aria-label={`Projects, ${reelHeading[0]} ${period}`}
      onPointerDown={(event) => dialRef.current?.press(event.nativeEvent)}
      onPointerMove={(event) => dialRef.current?.move(event.nativeEvent)}
      onPointerUp={release}
      onPointerCancel={release}
      onClick={(event) => {
        // The click that ends a turn is not one; from the keyboard, it always is.
        if (isKeyboardClick(event) || !dialRef.current?.wasTurned()) goToSection('projects');
      }}>
      <span ref={faceRef} className="relative block size-full">
        <svg viewBox="0 0 160 160" className="size-full" fill="currentColor" aria-hidden="true">
          <defs>
            <path id={ringId} d="M18 80a62 62 0 1 1 124 0a62 62 0 1 1-124 0" />
          </defs>
          <circle
            className="work-stamp-ticks"
            cx="80"
            cy="80"
            r="52.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            pathLength={TICKS * 10}
            strokeDasharray="1 9"
            strokeDashoffset="0.5"
          />
          <g className="work-stamp-ring">
            <text fontSize="17" fontWeight="700" className="font-mono" textAnchor="middle">
              <textPath href={`#${ringId}`} startOffset="25%" textLength="161">
                {reelHeading[0].toUpperCase()}
              </textPath>{' '}
              <textPath href={`#${ringId}`} startOffset="75%" textLength="146">
                {period}
              </textPath>
            </text>
            {[12, 148].map((x) => (
              <path
                key={x}
                transform={`translate(${x} 80)`}
                d="M-7 0H7 M0-7V7 M-5-5L5 5 M-5 5L5-5"
                stroke="currentColor"
                strokeWidth="1.4"
              />
            ))}
          </g>
        </svg>
        <ProjectArrow className="absolute inset-[20%] size-3/5" />
      </span>
    </button>
  );
};
