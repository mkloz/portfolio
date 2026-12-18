import './project.css';

import type { PointerEvent as ReactPointerEvent } from 'react';
import { forwardRef, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { featureLabels, projectDetails, projectNumbers } from '@/data/cinematic/findafew';
import { footer } from '@/data/cinematic/home-copy';
import { advanceCursor, projectPointerTarget } from '@/lib/cinematic/cursor-spring';
import { clamp, segmentProgress, snapProgress } from '@/lib/cinematic/easing';
import type { LogoLayout } from '@/lib/cinematic/logo/plate-layout';
import { drawLogo, type PreparedLogoPlates } from '@/lib/cinematic/logo/plate-renderer';
import { logoHandoff } from '@/lib/cinematic/logo/projection';
import { type createAnimationScheduler, driftDemand, type FrameDemand } from '@/lib/cinematic/scheduler';
import {
  clientToStage,
  createViewport,
  fitProjectStage,
  MAX_CANVAS_DPR,
  projectContentHeight,
  projectScrollProgress,
  projectScrollScreens
} from '@/lib/cinematic/stage';
import { advanceProjectProgress } from '@/lib/cinematic/timeline';
import type { FrameTiming, Point, StageGeometry } from '@/lib/cinematic/types';

import { createDotCursor, DOT_RADIUS, placeDotCursor, stepDotCursor } from './dot-cursor';
import { type FeatureCells, featureGrowth, paintFeatures, resetFeatureCells } from './features';
import { createDigitRolls, DEFAULT_NUMBERS, paintNumbers, S2 } from './numbers';
import { NumbersFigures } from './numbers-figures';
import { FACT_HEIGHT, FACTS_BASE, LAST_FACT, type Letter, measureLetters, paintOpening } from './opening';
import { loadPageFonts, pageStreets, plateCache, type PreparedPage, preparedPage, preparePage } from './prepare';
import { paintStreets, streetsFade } from './streets';

type Scheduler = ReturnType<typeof createAnimationScheduler>;
const project = projectDetails.findafew;
// Pointer follow rates per second.
const TILT_FOLLOW = 5;
const INTRO_MS = 1100;
const BUSY_AFTER_POINTER_MS = 900;

export interface FindafewPageHandle {
  readonly root: () => HTMLDivElement | null;
  /** The page's name, and the element whose glyph box the title flight uses. */
  readonly title: () => { name: HTMLElement; glyphs: HTMLElement } | null;
  /** Where the loader lands on a direct load. */
  readonly markRect: () => DOMRect | null;
  readonly screens: () => number;
  /** The mark's rows fade in from this time. */
  startIntro(at: number): void;
  focusBack(keyboard: boolean): void;
}

interface FindafewPageProps {
  readonly scheduler: () => Scheduler;
  readonly onClose: () => void;
  /** Where the pointer is as the page opens, in client pixels; read once on mount. */
  readonly pointer: () => Point | null;
}

const viewportOf = () => {
  const root = document.documentElement;
  return createViewport(
    root.clientWidth || innerWidth,
    root.clientHeight || innerHeight,
    Math.min(devicePixelRatio || 1, MAX_CANVAS_DPR)
  );
};

const createScene = () => ({
  ready: false,
  geometry: null as StageGeometry | null,
  width: 0,
  height: 0,
  progress: 0,
  shown: 0,
  lastTop: 0,
  pointer: null as Point | null,
  tilt: { x: 0, y: 0 },
  introAt: 0,
  busyUntil: 0,
  plates: null as PreparedLogoPlates | null,
  /** The mark's canvas has been cleared since the mark handed off. */
  markCleared: false,
  streets: pageStreets(),
  features: null as FeatureCells | null,
  letters: [] as Letter[],
  rolls: createDigitRolls(),
  cursor: createDotCursor(),
  screens: 0
});

export const FindafewPage = forwardRef<FindafewPageHandle, FindafewPageProps>(function FindafewPage(
  { scheduler, onClose, pointer },
  ref
) {
  const root = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const streetsCanvas = useRef<HTMLCanvasElement>(null);
  const markCanvas = useRef<HTMLCanvasElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLHeadingElement>(null);
  const glyphs = useRef<HTMLSpanElement>(null);
  const divider = useRef<HTMLDivElement>(null);
  const description = useRef<HTMLParagraphElement>(null);
  const facts = useRef<(HTMLDivElement | null)[]>([]);
  const factsEnd = useRef<HTMLDivElement>(null);
  const links = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLDivElement>(null);
  const figures = useRef<(HTMLDivElement | null)[]>([]);
  const columns = useRef<(HTMLElement | null)[][]>(projectNumbers.map(() => []));
  const rules = useRef<(HTMLDivElement | null)[]>([]);
  const captions = useRef<(HTMLParagraphElement | null)[]>([]);
  const dots = useRef<(HTMLElement | null)[]>([]);
  const dotBox = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [numbers, setNumbers] = useState(() => preparedPage()?.numbers ?? DEFAULT_NUMBERS);
  const numbersRef = useRef(numbers);
  useLayoutEffect(() => {
    numbersRef.current = numbers;
  }, [numbers]);
  const wake = useRef<() => void>(() => undefined);

  // Everything the frame reads, kept out of React state; built once per mount.
  const [scene] = useState(() => ({ current: createScene() }));

  useImperativeHandle(ref, () => ({
    root: () => root.current,
    title: () => (name.current && glyphs.current ? { name: name.current, glyphs: glyphs.current } : null),
    markRect: () => mark.current?.getBoundingClientRect() ?? null,
    screens: () => scene.current.screens,
    startIntro(at) {
      scene.current.introAt = at;
      wake.current();
    },
    focusBack(keyboard) {
      back.current?.focus({ preventScroll: true, focusVisible: keyboard } as FocusOptions);
    }
  }));

  // Read once, on mount: the page keeps the loop and the pointer it opened with.
  const takeLoop = useEffectEvent(() => scheduler());
  const openingPointer = useEffectEvent(() => pointer());

  useLayoutEffect(() => {
    const view = root.current;
    const loop = takeLoop();
    if (!view || !loop) return;
    const state = scene.current;
    const measurer = document.createElement('canvas').getContext('2d');
    const measure = (font: string, text: string) => {
      if (!measurer) return 0;
      measurer.font = font;
      return measurer.measureText(text).width;
    };
    let layout: LogoLayout | null = null;
    const opening = { description, links, facts, factsEnd, name };
    const numberElements = { big, divider, figures, columns, rules, captions };

    const readScroll = () => {
      const top = view.scrollTop;
      state.progress = projectScrollProgress(top, projectContentHeight(state.height), state.height);
      // The header leaves when you scroll down and comes back when you scroll up.
      const dy = top - state.lastTop;
      if (header.current) {
        if (top < 40 || dy < -4) header.current.dataset.up = 'false';
        else if (dy > 4) header.current.dataset.up = 'true';
      }
      state.lastTop = top;
    };

    const size = () => {
      const viewport = viewportOf();
      const width = view.clientWidth || viewport.width;
      const geometry = fitProjectStage(viewport, width);
      const { scale: k, offsetX, offsetY } = geometry;
      const dpr = viewport.dpr;
      state.geometry = geometry;
      state.width = width;
      state.height = viewport.height;
      view.style.setProperty('--pj-u', `${(width / 1440).toFixed(4)}px`);
      if (section.current) section.current.style.height = `${projectContentHeight(viewport.height)}px`;
      const [home, nav] = header.current ? [...header.current.children] : [];
      for (const group of [home, nav]) {
        if (!(group instanceof HTMLElement)) continue;
        group.style.top = `${offsetY + 22 * k}px`;
        group.style.fontSize = `${20 * k}px`;
      }
      if (home instanceof HTMLElement) home.style.left = `${offsetX + 48 * k}px`;
      if (nav instanceof HTMLElement) nav.style.right = `${offsetX + 48 * k}px`;
      if (stage.current) stage.current.style.transform = geometry.transform;
      if (markCanvas.current) {
        markCanvas.current.width = Math.round(1440 * k * dpr);
        markCanvas.current.height = Math.round(900 * k * dpr);
      }
      if (streetsCanvas.current) {
        streetsCanvas.current.width = Math.round(width * dpr);
        streetsCanvas.current.height = Math.round(viewport.height * dpr);
      }
      if (layout) state.plates = plateCache.prepare(layout, geometry);
      readScroll();
      state.shown = state.progress;
      wake.current();
    };

    const build = (page: PreparedPage) => {
      layout = page.layout;
      state.features = page.features;
      resetFeatureCells(page.features);
      setNumbers(page.numbers);
      if (glyphs.current) state.letters = measureLetters(glyphs.current);
      state.ready = true;
      size();
    };

    const paint = ({ now, dt, reducedMotion: rm }: FrameTiming): FrameDemand => {
      const geometry = state.geometry;
      if (!state.ready || !geometry || !state.plates) return;
      const { scale: k, offsetX: ox, offsetY: oy } = geometry;
      const dpr = geometry.viewport.dpr;
      state.shown = advanceProjectProgress(state.shown, state.progress, dt, rm);
      const screens = projectScrollScreens(state.shown);
      state.screens = screens;
      const handoff = logoHandoff(screens, rm);
      const tiltTarget = projectPointerTarget(state.pointer, rm);
      state.tilt = advanceCursor(state.tilt, tiltTarget, dt, TILT_FOLLOW);
      const intro = state.introAt ? clamp((now - state.introAt) / INTRO_MS) : 1;

      // The streets, bending towards the pointer, fading as the hand-off moves on.
      const streets = streetsCanvas.current?.getContext('2d');
      if (streets && streetsCanvas.current) {
        streets.setTransform(1, 0, 0, 1, 0, 0);
        streets.clearRect(0, 0, streetsCanvas.current.width, streetsCanvas.current.height);
        streets.setTransform(k * dpr, 0, 0, k * dpr, dpr * ox, dpr * oy);
        paintStreets(streets, state.streets, rm ? null : state.pointer, streetsFade(handoff, screens));
      }

      // The mark: four plates of interests, tilting with the pointer. Once it has handed off, its canvas is cleared
      // once and left alone, not cleared again with every frame the features drift.
      const markContext = markCanvas.current?.getContext('2d');
      const markGone = handoff >= 1;
      if (markContext && !(markGone && state.markCleared)) {
        drawLogo(
          markContext,
          { screens, intro, reducedMotion: rm, geometry, pointer: { stage: state.pointer, smoothed: state.tilt } },
          state.plates
        );
        state.markCleared = markGone;
      }

      // The right column moves out, the name sinks, and its letters lift under the pointer.
      const lettersMoving = paintOpening(opening, state.letters, handoff, state.pointer, rm);
      // Section 2, first screen: the numbers.
      paintNumbers(numberElements, {
        screens,
        handoff,
        reducedMotion: rm,
        layout: numbersRef.current,
        rolls: state.rolls
      });

      // Section 2, second screen: the features fill the window, edge to edge.
      const fullyIn = snapProgress(segmentProgress(screens, ...S2.in), rm);
      const grow = featureGrowth(segmentProgress(screens, ...S2.grow), featureLabels.length, rm);
      let drifting = false;
      let featuresEasing = false;
      const cells = state.features;
      if (cells && streets && screens >= S2.in[0]) {
        streets.globalAlpha = fullyIn;
        featuresEasing = paintFeatures(streets, cells, {
          now,
          dt,
          reducedMotion: rm,
          scale: k,
          grow,
          pointer: state.pointer && fullyIn >= 1 ? state.pointer : null,
          bounds: { minX: -ox / k, minY: -oy / k, maxX: (state.width - ox) / k, maxY: (state.height - oy) / k }
        });
        streets.globalAlpha = 1;
        drifting = !rm;
      } else if (cells) cells.you = null;

      // The few dots of the cursor.
      const dotsMoving = stepDotCursor(state.cursor, dt, dots.current);

      const settling =
        state.shown !== state.progress ||
        now < state.busyUntil ||
        intro < 1 ||
        Math.abs(tiltTarget.x - state.tilt.x) > 0.002 ||
        Math.abs(tiltTarget.y - state.tilt.y) > 0.002;
      if (settling || lettersMoving || dotsMoving || featuresEasing) return 'active';
      // Left alone, the cells only drift, a fraction of a pixel a frame.
      if (drifting) return driftDemand(now);
    };

    const registration = loop.register(paint, null);
    wake.current = registration.invalidate;
    const onScroll = () => {
      readScroll();
      wake.current();
    };
    view.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', size);
    let live = true;
    // A return visit has everything ready; the first one waits for the fonts it measures with.
    const ready = preparedPage();
    if (ready) build(ready);
    else {
      size();
      void loadPageFonts().then(() => {
        if (live) build(preparePage(measure));
      });
    }
    // The cursor starts where the pointer was when the page opened.
    const start = openingPointer();
    if (start) {
      placeDotCursor(state.cursor, start);
      if (dotBox.current) dotBox.current.style.opacity = '1';
    }
    return () => {
      live = false;
      registration.dispose();
      wake.current = () => undefined;
      view.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', size);
    };
  }, [scene]);

  const onStagePointer = (event: ReactPointerEvent) => {
    const geometry = scene.current.geometry;
    if (!geometry) return;
    scene.current.pointer = clientToStage(geometry, { x: event.clientX, y: event.clientY });
    scene.current.busyUntil = performance.now() + BUSY_AFTER_POINTER_MS;
    wake.current();
  };
  const onStageLeave = () => {
    scene.current.pointer = null;
    scene.current.busyUntil = performance.now() + BUSY_AFTER_POINTER_MS;
    wake.current();
  };
  const onPagePointer = (event: ReactPointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const cursor = scene.current.cursor;
    cursor.at = { x: event.clientX, y: event.clientY };
    cursor.wide = event.target instanceof Element && !!event.target.closest('a,button');
    if (dotBox.current) dotBox.current.style.opacity = '1';
    wake.current();
  };

  return (
    <div
      ref={root}
      className="cin-pj"
      data-experience="cinematic"
      role="dialog"
      aria-modal="true"
      aria-label={project.name}
      onPointerMove={onPagePointer}
      onPointerLeave={() => {
        if (dotBox.current) dotBox.current.style.opacity = '0';
      }}>
      <div className="cin-pj-inner">
        <div ref={header} className="cin-pj-header" data-up="false">
          <button type="button" aria-label="Mykhailo Kloz, back to all projects" onClick={onClose}>
            <RollText text="Mykhailo Kloz" hover />
          </button>
          <nav aria-label={project.name}>
            <button ref={back} type="button" aria-label="All projects" onClick={onClose}>
              <RollText text="All projects" hover />
            </button>
            <a href={project.live} target="_blank" rel="noreferrer" aria-label="Live product ↗">
              <RollText text="Live product ↗" hover />
            </a>
            <a href={`mailto:${footer.email}`} title={footer.email} aria-label="Get in touch ↗">
              <RollText text="Get in touch ↗" hover />
            </a>
          </nav>
        </div>
        <section ref={section} className="cin-pj-section">
          <div className="cin-pj-sticky" onPointerMove={onStagePointer} onPointerLeave={onStageLeave}>
            <canvas ref={streetsCanvas} className="cin-pj-streets" aria-hidden="true" />
            <div ref={stage} className="cin-pj-stage">
              <canvas ref={markCanvas} className="cin-pj-mark-canvas" aria-hidden="true" />
              <div ref={mark} className="cin-pj-mark" aria-hidden="true" />
              <div className="cin-pj-name-window">
                <h1 ref={name} className="cin-pj-name" aria-label={project.name}>
                  <span ref={glyphs} className="cin-pj-letters" aria-hidden="true">
                    {[...project.name.toUpperCase()].map((char, i) => (
                      <span key={i}>{char}</span>
                    ))}
                  </span>
                  <i />
                </h1>
              </div>
              <div ref={divider} className="cin-pj-divider" aria-hidden="true" />
              <p ref={description} className="cin-pj-description">
                {project.desc}
              </p>
              <dl className="cin-pj-facts">
                {project.facts.map(([term, value], i) => (
                  <div
                    key={term}
                    ref={(row) => {
                      facts.current[i] = row;
                    }}
                    style={{ top: FACTS_BASE - (project.facts.length - i) * FACT_HEIGHT }}
                    data-last={i === LAST_FACT || undefined}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div ref={factsEnd} className="cin-pj-facts-end" aria-hidden="true" />
              <div ref={links} className="cin-pj-links">
                <a href={project.live} target="_blank" rel="noreferrer" aria-label="Visit the live product ↗">
                  <RollText text="Visit the live product ↗" hover />
                </a>
                <span>Source code private</span>
              </div>
              <div ref={big} className="cin-pj-big" aria-hidden="true">
                {project.facts[LAST_FACT][1]}
              </div>
              <NumbersFigures
                layout={numbers}
                figuresRef={figures}
                columnsRef={columns}
                rulesRef={rules}
                captionsRef={captions}
              />
              <p className="cin-pj-sr">
                {projectNumbers.map(([value, caption]) => `${value} ${caption}`).join(', ')}. Features:{' '}
                {featureLabels.join(', ')}.
              </p>
            </div>
          </div>
        </section>
      </div>
      <div ref={dotBox} className="cin-pj-cursor" aria-hidden="true">
        {DOT_RADIUS.map((radius, i) => (
          <i
            key={i}
            ref={(element) => {
              dots.current[i] = element;
            }}
            style={{ width: radius * 2, height: radius * 2, margin: -radius }}
          />
        ))}
      </div>
    </div>
  );
});
