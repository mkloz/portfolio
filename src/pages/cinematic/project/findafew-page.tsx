import './project.css';

import type { PointerEvent as ReactPointerEvent } from 'react';
import { forwardRef, Fragment, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { featureLabels, interestWords, projectDetails, projectNumbers } from '@/data/cinematic/findafew';
import { footer } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { advanceCursor, projectPointerTarget } from '@/lib/cinematic/cursor-spring';
import { clamp, easeInOutCubic, lerp, segmentProgress, snapProgress } from '@/lib/cinematic/easing';
import { type LogoLayout, prepareLogoLayout } from '@/lib/cinematic/logo/plate-layout';
import { createLogoPlateCache, drawLogo, type PreparedLogoPlates } from '@/lib/cinematic/logo/plate-renderer';
import { logoHandoff } from '@/lib/cinematic/logo/projection';
import {
  createDigitRoll,
  type DigitRoll,
  digitStripOffset,
  ODOMETER_DIGITS,
  projectOdometerProgress
} from '@/lib/cinematic/odometer';
import type { createAnimationScheduler, FrameDemand } from '@/lib/cinematic/scheduler';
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

import {
  buildFeatureCells,
  FEATURE_MEASURE_FONT,
  type FeatureCells,
  paintFeatures,
  resetFeatureCells
} from './features';
import { buildStreets, paintStreets, streetsFade } from './streets';

type Scheduler = ReturnType<typeof createAnimationScheduler>;
const project = projectDetails.findafew;
// The last fact, Tests, is the figure that grows into the numbers.
const lastFact = project.facts.length - 1;
const DISPLAY = "'Cinematic Anton', sans-serif";
const TEXT = "'Cinematic DM Sans', sans-serif";

// Stage layout of the opening (the prototype's PJM).
const FACTS_BASE = 800;
const FACT_HEIGHT = 58;
const NAME_BASE = 840;
const BIG_TOP = 648;
const FIGURE_SIZE = 172;
// Section 2, in screens of scroll: the Tests figure flies into the numbers, they roll, leave, then the features grow.
const S2 = { fly: [0.6, 1.45], out: [2.05, 2.42], in: [2.38, 2.6], grow: [2.5, 4.0] } as const;
const NUMBERS_BASE = 484;
const NUMBERS_SCALE = 150 / 172;
const NUMBERS_LEFT = 72;
const NUMBERS_WIDTH = 1296;
// Pointer follow rates per second.
const TILT_FOLLOW = 5;
const INTRO_MS = 1100;
const BUSY_AFTER_POINTER_MS = 900;
// The few dots of the cursor: their follow rates, offsets from the pointer and radii.
const DOT_RATE = [30, 16, 11, 8];
const DOT_OFFSET = [
  [0, 0],
  [11, -7],
  [6, 10],
  [-9, 8]
] as const;
const DOT_RADIUS = [3.4, 2.2, 2.6, 1.8];
const DOT_SPREAD_OVER_LINKS = 1.9;

interface NumbersLayout {
  readonly x: readonly number[];
  readonly width: readonly number[];
  readonly digitWidth: readonly (readonly number[])[];
}
const DEFAULT_NUMBERS: NumbersLayout = {
  x: [72, 404, 736, 1068],
  width: [300, 300, 300, 300],
  digitWidth: projectNumbers.map(([value]) => [...value].map(() => 0))
};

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

interface PreparedPage {
  readonly layout: LogoLayout;
  readonly features: FeatureCells;
  readonly numbers: NumbersLayout;
}

// What the page draws depends only on its fonts and the stage size, so it is worked out on the first
// visit and kept: opening the page again goes straight to the first frame.
let streets: ReturnType<typeof buildStreets> | undefined;
let prepared: PreparedPage | undefined;
const plateCache = createLogoPlateCache((width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  return { image: canvas, context };
});

/** Lay out the logo words, the feature cells and the number columns from the loaded fonts. */
function preparePage(measure: (font: string, text: string) => number): PreparedPage {
  // The numbers: each column as wide as its figure or caption, the same space between them.
  const figureFont = `400 ${FIGURE_SIZE}px ${DISPLAY}`;
  const captionWidth = projectNumbers.map(([, caption]) => measure(`400 19px ${TEXT}`, caption));
  const width = projectNumbers.map(([value], i) =>
    Math.ceil(Math.max(measure(figureFont, value) * NUMBERS_SCALE, captionWidth[i]))
  );
  const gap = (NUMBERS_WIDTH - width.reduce((a, b) => a + b, 0)) / (projectNumbers.length - 1);
  let x = NUMBERS_LEFT;
  const xs = width.map((w) => {
    const at = Math.round(x);
    x += w + gap;
    return at;
  });
  return {
    layout: prepareLogoLayout(interestWords, measure),
    features: buildFeatureCells(featureLabels, (text) => measure(FEATURE_MEASURE_FONT, text)),
    numbers: {
      x: xs,
      width,
      digitWidth: projectNumbers.map(([value]) => [...value].map((char) => measure(figureFont, char)))
    }
  };
}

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
  proximity: 0,
  plates: null as PreparedLogoPlates | null,
  streets: (streets ??= buildStreets()),
  features: null as FeatureCells | null,
  letters: [] as { element: HTMLElement; center: number; lift: number }[],
  rolls: projectNumbers.map(([value], figure) =>
    [...value].flatMap((char, index) => (/\d/.test(char) ? [createDigitRoll(Number(char), index, figure)] : []))
  ) as DigitRoll[][],
  cursor: {
    at: null as Point | null,
    wide: false,
    dots: DOT_RATE.map(() => ({ x: -50, y: -50 }))
  },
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
  const [numbers, setNumbers] = useState(() => prepared?.numbers ?? DEFAULT_NUMBERS);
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

  useLayoutEffect(() => {
    const view = root.current;
    const loop = scheduler();
    if (!view || !loop) return;
    const state = scene.current;
    const measurer = document.createElement('canvas').getContext('2d');
    const measure = (font: string, text: string) => {
      if (!measurer) return 0;
      measurer.font = font;
      return measurer.measureText(text).width;
    };
    let layout: LogoLayout | null = null;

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
      if (glyphs.current) {
        state.letters = [...glyphs.current.children].map((element) => {
          const letter = element as HTMLElement;
          return { element: letter, center: 40 + letter.offsetLeft + letter.offsetWidth / 2, lift: 0 };
        });
      }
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

      // The mark: four plates of interests, tilting with the pointer, "you" at the node.
      const markContext = markCanvas.current?.getContext('2d');
      let proximityMoving = false;
      if (markContext) {
        const proximity = drawLogo(
          markContext,
          { screens, intro, reducedMotion: rm, geometry, pointer: { stage: state.pointer, smoothed: state.tilt } },
          state.plates,
          state.proximity
        );
        state.proximity = proximity.value;
        proximityMoving = proximity.moving;
      }

      // The right column moves out in place; the name sinks.
      const out = easeInOutCubic(segmentProgress(handoff, 0, 0.22));
      for (const element of [description.current, links.current]) {
        if (!element) continue;
        element.style.transform = `translateX(${(out * 70).toFixed(1)}px)`;
        element.style.opacity = String(1 - out);
        element.style.visibility = out >= 1 ? 'hidden' : 'visible';
      }
      facts.current.forEach((row, i) => {
        if (!row) return;
        if (i === lastFact) {
          const term = row.querySelector('dt');
          const value = row.querySelector('dd');
          if (term) term.style.opacity = String(1 - segmentProgress(handoff, 0.2, 0.32));
          if (value) value.style.opacity = String(1 - segmentProgress(handoff, 0.3, 0.36));
          row.style.borderTopColor = `rgba(255,255,255,${(0.14 * (1 - segmentProgress(handoff, 0.2, 0.4))).toFixed(3)})`;
          return;
        }
        const leave = easeInOutCubic(segmentProgress(handoff, 0.03 + i * 0.05, 0.24 + i * 0.05));
        row.style.transform = `translateX(${(leave * 70).toFixed(1)}px)`;
        row.style.opacity = String(1 - leave);
      });
      if (factsEnd.current) factsEnd.current.style.opacity = String(1 - segmentProgress(handoff, 0.2, 0.4));
      if (name.current) {
        name.current.style.transform = `translateY(${(easeInOutCubic(segmentProgress(handoff, 0, 0.5)) * 310).toFixed(1)}px)`;
      }
      // The name's letters lift under the pointer.
      let lettersMoving = false;
      const lifter = state.pointer && handoff < 0.04 && !rm ? state.pointer : null;
      for (const letter of state.letters) {
        let target = 0;
        if (lifter) {
          const dx = lifter.x - letter.center;
          const dy = lifter.y - (NAME_BASE - 95);
          target = Math.exp((-dx * dx) / (2 * 64 * 64)) * Math.exp((-dy * dy) / (2 * 170 * 170)) * 16;
        }
        letter.lift += (target - letter.lift) * 0.18;
        if (Math.abs(target - letter.lift) > 0.05) lettersMoving = true;
        letter.element.style.transform = letter.lift > 0.02 ? `translateY(${(-letter.lift).toFixed(2)}px)` : 'none';
      }

      // Section 2, first screen: the numbers.
      const snap = (value: number) => snapProgress(value, rm);
      const fly = easeInOutCubic(snap(segmentProgress(screens, ...S2.fly)));
      const leave = easeInOutCubic(snap(segmentProgress(screens, ...S2.out)));
      const fullyIn = snap(segmentProgress(screens, ...S2.in));
      // Reduced motion still grows the features with the scroll, a whole cell at a time.
      const growing = segmentProgress(screens, ...S2.grow);
      const steps = featureLabels.length - 1;
      const grow = rm ? Math.floor(growing * steps) / steps : growing;
      const lift = leave * 220;
      const layout2 = numbersRef.current;
      if (big.current) {
        const from = [96, FACTS_BASE - 12 - (BIG_TOP + FIGURE_SIZE * 0.8), 22 / FIGURE_SIZE];
        const to = [layout2.x[0] - 1004, NUMBERS_BASE - (BIG_TOP + FIGURE_SIZE * 0.8), NUMBERS_SCALE];
        const scale = Math.exp(lerp(Math.log(from[2]), Math.log(to[2]), fly));
        big.current.style.transform = `translate(${lerp(from[0], to[0], fly).toFixed(1)}px,${(lerp(from[1], to[1], fly) - lift).toFixed(1)}px) scale(${scale.toFixed(4)})`;
        // Reduced motion: the figure takes the fact's place the moment the fact hides, so they never overlap.
        const shown = rm ? handoff : segmentProgress(screens, 0.6, 0.66);
        big.current.style.opacity = String(shown * (1 - leave));
      }
      if (divider.current) divider.current.style.opacity = String(1 - segmentProgress(screens, 0.6, 1.0));
      projectNumbers.forEach((_, i) => {
        const figure = figures.current[i];
        if (figure) {
          const roll = projectOdometerProgress(screens, i, rm);
          figure.style.opacity = String(Math.min(1, roll * 3) * (1 - leave));
          figure.style.transform = `translateY(${-lift}px) scale(${NUMBERS_SCALE})`;
          columns.current[i].forEach((column, c) => {
            const digit = state.rolls[i][c];
            if (column && digit) column.style.transform = `translateY(${digitStripOffset(digit, roll).toFixed(3)}em)`;
          });
        }
        const rule = rules.current[i];
        if (rule) {
          const e = easeInOutCubic(segmentProgress(screens, 1.15 + i * 0.05, 1.45 + i * 0.05));
          rule.style.opacity = String(e * (1 - leave));
          rule.style.transform = `translateY(${-lift}px) scaleX(${e.toFixed(3)})`;
        }
        const caption = captions.current[i];
        if (caption) {
          caption.style.opacity = String(segmentProgress(screens, 1.25 + i * 0.05, 1.5 + i * 0.05) * (1 - leave));
          caption.style.transform = `translateY(${-lift}px)`;
        }
      });

      // Section 2, second screen: the features fill the window, edge to edge.
      let drifting = false;
      const cells = state.features;
      if (cells && streets && screens >= S2.in[0]) {
        streets.globalAlpha = fullyIn;
        paintFeatures(streets, cells, {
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
      let dotsMoving = false;
      const cursor = state.cursor;
      if (cursor.at) {
        const at = cursor.at;
        cursor.dots.forEach((dot, i) => {
          const spread = cursor.wide ? DOT_SPREAD_OVER_LINKS : 1;
          const target = { x: at.x + DOT_OFFSET[i][0] * spread, y: at.y + DOT_OFFSET[i][1] * spread };
          const next = advanceCursor(dot, target, dt, DOT_RATE[i]);
          dot.x = next.x;
          dot.y = next.y;
          if (Math.abs(target.x - dot.x) + Math.abs(target.y - dot.y) > 0.3) dotsMoving = true;
          const element = dots.current[i];
          if (element) element.style.transform = `translate(${dot.x.toFixed(1)}px,${dot.y.toFixed(1)}px)`;
        });
      }

      const settling =
        state.shown !== state.progress ||
        now < state.busyUntil ||
        intro < 1 ||
        Math.abs(tiltTarget.x - state.tilt.x) > 0.002 ||
        Math.abs(tiltTarget.y - state.tilt.y) > 0.002;
      if (settling || proximityMoving || lettersMoving || dotsMoving || drifting) return 'active';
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
    if (prepared) build(prepared);
    else {
      size();
      void Promise.all([document.fonts?.load(`500 12px ${TEXT}`), document.fonts?.load(`400 40px ${DISPLAY}`)])
        .catch(() => undefined)
        .then(() => {
          if (live) build((prepared ??= preparePage(measure)));
        });
    }
    // The cursor starts where the pointer was when the page opened.
    const start = pointer();
    if (start) {
      state.cursor.at = start;
      for (const dot of state.cursor.dots) Object.assign(dot, start);
      if (dotBox.current) dotBox.current.style.opacity = '1';
    }
    return () => {
      live = false;
      registration.dispose();
      wake.current = () => undefined;
      view.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', size);
    };
    // Mount once; props are read through refs and stable callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
            <span>Mykhailo Kloz</span>
          </button>
          <nav aria-label={project.name}>
            <button ref={back} type="button" onClick={onClose}>
              <span>All projects</span>
            </button>
            <a href={project.live} target="_blank" rel="noreferrer">
              <span>Live product</span> ↗
            </a>
            <a href={`mailto:${footer.email}`} title={footer.email}>
              <span>Get in touch</span> ↗
            </a>
            <ExperienceSwitch className="cin-switch" />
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
                    data-last={i === lastFact || undefined}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div ref={factsEnd} className="cin-pj-facts-end" aria-hidden="true" />
              <div ref={links} className="cin-pj-links">
                <a href={project.live} target="_blank" rel="noreferrer">
                  Visit the live product ↗
                </a>
                <span>Source code private</span>
              </div>
              <div ref={big} className="cin-pj-big" aria-hidden="true">
                {project.facts[lastFact][1]}
              </div>
              {projectNumbers.map(([value, caption], i) => (
                <Fragment key={value}>
                  {i > 0 && (
                    <div
                      ref={(element) => {
                        figures.current[i] = element;
                      }}
                      className="cin-pj-figure"
                      aria-hidden="true"
                      style={{ left: numbers.x[i], top: NUMBERS_BASE - FIGURE_SIZE * 0.8 }}>
                      {[...value].map((char, c) => {
                        if (!/\d/.test(char)) return <span key={c}>{char}</span>;
                        const column = [...value].slice(0, c).filter((d) => /\d/.test(d)).length;
                        return (
                          <span
                            key={c}
                            className="cin-pj-digit"
                            style={{ width: numbers.digitWidth[i][c] || undefined }}>
                            <i
                              ref={(element) => {
                                columns.current[i][column] = element;
                              }}>
                              {ODOMETER_DIGITS.join('\n')}
                            </i>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <div
                    ref={(element) => {
                      rules.current[i] = element;
                    }}
                    className="cin-pj-rule"
                    style={{ left: numbers.x[i], top: NUMBERS_BASE + 19, width: numbers.width[i] }}
                  />
                  <p
                    ref={(element) => {
                      captions.current[i] = element;
                    }}
                    className="cin-pj-caption"
                    aria-hidden="true"
                    style={{ left: numbers.x[i], top: NUMBERS_BASE + 35 }}>
                    {caption}
                  </p>
                </Fragment>
              ))}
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
