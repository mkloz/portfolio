import { createGlass } from '@/components/glass/glass';
import { createLineRim } from '@/components/glass/line-rim';
import { smoothLine, traceOutline } from '@/components/glass/outline';
import type { Point } from '@/lib/cinematic/types';

import { traceInk } from './letter-ink';

// The MK that drifts about while nobody is there (idle.ts): where it stands on the page, and the same in glass.

/** How dark the page gets, and how much lighter it is again in the glass: a little under what it was. */
export const DIM = 0.64;
const LIT = 0.96 / (1 - DIM);
/** The mark is drawn at this share of the window's width, within these sizes, and stretched as the film's is. */
const MARK_SHARE = 0.25;
const MARK_LEAST = 200;
const MARK_MOST = 480;
const STRETCH = 1.32;
const FACE = "400 100px 'Cinematic Archivo Black', 'Cinematic Anton', sans-serif";
/** The glass is this far out from the letters, and this round in their corners, as shares of its height; and it has
 * more points than the pointer's, as it keeps its shape. */
const ROOM = 0.02;
const FILL = 0.035;
const LINE_POINTS = 420;
/** The letters stand this much closer than the type has them, in its hundredths, so that one glass goes round both. */
const CLOSER = 9;
const HOMES = '.cin-foot-mark span, .cin-hero-mark span';

export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

/** The ink of a mark on the page, where one is in sight. */
export function findHome(): { element: HTMLElement; box: Box } | null {
  for (const element of document.querySelectorAll<HTMLElement>(HOMES)) {
    if (!element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
    const ink = traceInk(element, element.textContent ?? '');
    const rect = element.getBoundingClientRect();
    if (!ink || rect.bottom < 0 || rect.top > innerHeight) continue;
    const across = rect.width / ink.width;
    const down = rect.height / ink.height;
    return {
      element,
      box: {
        x: rect.left + ink.left * across,
        y: rect.top + ink.upper * down,
        width: (ink.right - ink.left) * across,
        height: (ink.lower - ink.upper) * down
      }
    };
  }
  return null;
}

/** The mark in letters and, over them, in glass. */
export function makeMark(mark: HTMLElement) {
  const [letters, pane] = Array.from(mark.children) as [HTMLElement, HTMLElement];
  const glass = createGlass(pane);
  const rim = createLineRim(pane);
  const bends = pane.style.getPropertyValue('backdrop-filter');
  pane.style.setProperty('backdrop-filter', `${bends} brightness(${LIT.toFixed(2)})`.trim());
  rim?.show(true);
  return {
    letters,
    pane,
    /** To the window; returns the size it then has, glass and all. */
    fit() {
      const wide = Math.min(MARK_MOST, Math.max(MARK_LEAST, innerWidth * MARK_SHARE));
      const context = document.createElement('canvas').getContext('2d');
      if (!context) return null;
      context.font = FACE;
      context.fontKerning = 'none';
      const ink = context.measureText('MK');
      const second = context.measureText('M').width - CLOSER;
      const across = wide / (ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight - CLOSER);
      const down = across / STRETCH;
      const high = (ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent) * down;
      const draw = (on: CanvasRenderingContext2D) => {
        on.font = FACE;
        on.fontKerning = 'none';
        on.scale(across, down);
        on.fillText('M', ink.actualBoundingBoxLeft, ink.actualBoundingBoxAscent);
        on.fillText('K', ink.actualBoundingBoxLeft + second, ink.actualBoundingBoxAscent);
      };
      const line = traceOutline(`MK ${wide.toFixed(0)}`, [wide, high], high * ROOM, high * FILL, draw, {
        count: LINE_POINTS
      });
      if (!line) return null;
      const size = { width: line.width, height: line.height };
      const path = smoothLine(line.points, size.width / 2, size.height / 2);
      const depth = size.height * 0.2;
      pane.style.clipPath = `path("${path}")`;
      rim?.draw(path);
      glass?.outline(line, { depth, bend: depth * 0.62, soft: 0.3 });
      glass?.fit(Math.ceil(size.width), Math.ceil(size.height));
      const sheet = document.createElement('canvas');
      const density = Math.min(2, devicePixelRatio);
      sheet.width = Math.ceil(size.width * density);
      sheet.height = Math.ceil(size.height * density);
      const paper = sheet.getContext('2d');
      if (paper) {
        paper.setTransform(density, 0, 0, density, -line.left * density, -line.top * density);
        paper.fillStyle = '#fff';
        draw(paper);
      }
      letters.replaceChildren(sheet);
      mark.style.width = `${size.width}px`;
      mark.style.height = `${size.height}px`;
      return size;
    },
    dispose: () => glass?.dispose()
  };
}
