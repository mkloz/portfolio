import '@/assets/cinematic/fonts/runtime.css';
import './home.css';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { cinematicImages } from '@/assets/cinematic/images';
import { accessibleSkills } from '@/data/cinematic/home-copy';
import { normalizeHomePointer } from '@/lib/cinematic/cursor-spring';
import { clamp } from '@/lib/cinematic/easing';
import { dampingFactor, easeSegment } from '@/lib/cinematic/easing';
import { createAnimationScheduler, type FrameDemand } from '@/lib/cinematic/scheduler';
import { clientToStage, createViewport, fitStage } from '@/lib/cinematic/stage';
import {
  advanceHomeScroll,
  HOME_SCROLL_END,
  HOME_SCROLL_UNIT,
  homeLogicalTime,
  homeSceneToScroll,
  type HomeScrollState,
  homeScrollToScene,
  homeScrollUnits,
  snapReducedHome
} from '@/lib/cinematic/timeline';
import type { FrameTiming, HomeFrame, Point, StageGeometry } from '@/lib/cinematic/types';

import { FindafewPage, type FindafewPageHandle } from '../project/findafew-page';
import { flyTitle, textBox } from '../project/title-flight';
import { Footer, type FooterHandle, type FooterSection } from './footer/footer';
import { Hero, type HeroHandle, type HeroIntro } from './hero/hero';
import { settleLoaderAssets } from './loader/assets';
import { type LoaderDestination, type LoaderRect, resolveLoaderDestination } from './loader/destination';
import { Loader, type LoaderHandle } from './loader/loader';
import { restoreHomeScroll } from './loader/scroll-restore';
import { Process, type ProcessHandle } from './process/process';
import { Reel, type ReelHandle } from './reel/reel';
import { Skills, type SkillsHandle } from './skills/skills';

// Where the nav's "Projects" link lands: the reel, in outer scene time.
const PROJECTS_T = 9.2;
// The spotlight comes up after the hero and fades as the reel arrives (warped time).
const SPOT_IN = [0.5, 1] as const;
const SPOT_OUT = [8.16, 8.66] as const;
// The hero's own intro plays for this long once the loader hands over.
const HERO_INTRO_MS = 1600;
const HERO_INTRO_DELAY_MS = 40;
const POINTER_FOLLOW = 5;
// Closing a project puts the reel on its row first (Findafew is the first row), in outer scene time.
const FINDAFEW_ROW_T = 9.2;
const OPEN_FLIGHT_MS = 1050;
const CLOSE_FLIGHT_MS = 900;
const OPEN_FADE_MS = 600;
const CLOSE_FADE_MS = 450;

type OverlayMode = 'opening' | 'open' | 'closing';
interface Overlay {
  readonly mode: OverlayMode;
  /** Opened from the reel: the row's title flies into the page's name. */
  readonly flight: boolean;
}

/** Fade an element's opacity over `duration`; returns a cancel function. */
const FOCUS_WAIT_MS = 1500;
const SKILLS_T = 13.9;
const CONTACT_T = 15.95;

/** Whether an element can take focus now: not inert, not hidden, laid out. */
const canTakeFocus = (element: HTMLElement) =>
  !element.closest('[inert]') &&
  getComputedStyle(element).visibility !== 'hidden' &&
  element.getClientRects().length > 0;

/**
 * Focus an element as soon as it can take focus. After a jump the film reveals its controls over a few hundred
 * milliseconds, so focusing on the next frame can hit an inert link and leave focus on the page itself.
 */
function focusWhenReady(target: () => HTMLElement | null | undefined) {
  const start = performance.now();
  const attempt = () => {
    const element = target();
    if (element && canTakeFocus(element)) {
      element.focus({ preventScroll: true });
      if (document.activeElement === element) return;
    }
    if (performance.now() - start < FOCUS_WAIT_MS) requestAnimationFrame(attempt);
  };
  requestAnimationFrame(attempt);
}

/** Scale the film or the project page out of the loader's window; `origin` null clears it. */
function scaleFrom(node: HTMLElement | null | undefined, origin: { x: number; y: number } | null, scale: number) {
  if (!node) return;
  node.style.transformOrigin = origin ? `${origin.x.toFixed(1)}px ${origin.y.toFixed(1)}px` : '';
  node.style.transform = scale === 1 ? '' : `scale(${scale})`;
}

/** The opacity an element shows with, its ancestors' included. */
function shownOpacity(element: Element) {
  let value = 1;
  for (let node: Element | null = element; node; node = node.parentElement)
    value *= Number(getComputedStyle(node).opacity);
  return value;
}

function fade(element: HTMLElement, from: number, to: number, duration: number, done: () => void) {
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const progress = clamp((now - start) / duration);
    element.style.opacity = String(from + (to - from) * progress);
    if (progress < 1) frame = requestAnimationFrame(step);
    else done();
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
// The ring trails the pointer; it grows over anything that answers to it.
const RING_FOLLOW = 16;
const HOVER_TARGETS = 'a,button,[data-hover],.tb,.mod,.wimg,.wt,.wt b,.sc,.proc-match,.lay,.proc-rhit';

interface HomePointer {
  stage: Point;
  normalized: Point;
  smoothed: { x: number; y: number };
  on: boolean;
}

/** The visible area without the scrollbar, as the prototype measures it. */
function viewportGeometry(): StageGeometry {
  const root = document.documentElement;
  return fitStage(
    createViewport(root.clientWidth || innerWidth, root.clientHeight || innerHeight, devicePixelRatio || 1)
  );
}

/** 'active' wins; otherwise the earliest deadline; nothing parks the loop. */
function earliest(...demands: FrameDemand[]): FrameDemand {
  let next: number | undefined;
  for (const demand of demands) {
    if (demand === 'active') return 'active';
    if (typeof demand === 'number' && (next === undefined || demand < next)) next = demand;
  }
  return next;
}

const loaderRect = (box: DOMRect, radius: number): LoaderRect => ({
  x: box.x + box.width / 2,
  y: box.y + box.height / 2,
  width: box.width,
  height: box.height,
  radius
});

export function CinematicHome({
  reducedMotion,
  project
}: {
  readonly reducedMotion: boolean;
  /** The open project page's slug, if any. */
  readonly project: string | null;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [overlay, setOverlay] = useState<Overlay | null>(() => (project ? { mode: 'opening', flight: false } : null));
  const overlayRef = useRef(overlay);
  // First of the layout effects: the close flight redraws the film, which reads this, in the same commit.
  useLayoutEffect(() => {
    overlayRef.current = overlay;
  }, [overlay]);
  const page = useRef<FindafewPageHandle>(null);
  const lastClient = useRef<Point | null>(null);
  const keyboardInput = useRef(false);
  const drawNow = useRef<() => void>(() => undefined);
  const [initialGeometry] = useState(viewportGeometry);
  const [showLoader, setShowLoader] = useState(() => !reducedMotion);
  const pin = useRef<HTMLDivElement>(null);
  const skipLinks = useRef<HTMLElement>(null);
  const summary = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const hero = useRef<HeroHandle>(null);
  const process = useRef<ProcessHandle>(null);
  const reel = useRef<ReelHandle>(null);
  const skills = useRef<SkillsHandle>(null);
  const footerRef = useRef<FooterHandle>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const ringAt = useRef({ x: -100, y: -100, toX: -100, toY: -100 });
  const loader = useRef<LoaderHandle>(null);
  const geometry = useRef(initialGeometry);
  const scroll = useRef<HomeScrollState>({ units: homeScrollUnits(window.scrollY, 0), velocity: 0 });
  const pointer = useRef<HomePointer>({
    stage: { x: 720, y: 450 },
    normalized: { x: 0, y: 0 },
    smoothed: { x: 0, y: 0 },
    on: false
  });
  const intro = useRef<HeroIntro>(showLoader ? { startedAt: null, handedAt: Infinity } : { startedAt: -1 });
  const destination = useRef<LoaderDestination | null>(null);
  const progress = useRef({ loaded: 0, total: 1 });
  const wake = useRef<(() => void) | undefined>();
  const scheduler = useRef<ReturnType<typeof createAnimationScheduler> | null>(null);
  // One shared loop. Created on first use, because a project page's effects run before the home's own.
  const getScheduler = () =>
    (scheduler.current ??= createAnimationScheduler(
      {
        now: () => performance.now(),
        requestFrame: (callback) => window.requestAnimationFrame(callback),
        cancelFrame: (handle) => window.cancelAnimationFrame(handle),
        setTimer: (callback, delay) => window.setTimeout(callback, delay),
        clearTimer: (handle) => window.clearTimeout(handle)
      },
      { reducedMotion: reduced.current, visible: !document.hidden }
    ));
  const reduced = useRef(reducedMotion);
  useLayoutEffect(() => {
    reduced.current = reducedMotion;
  }, [reducedMotion]);
  // Stable for children whose effects depend on it.
  const [invalidate] = useState(() => () => wake.current?.());

  const frameAt = (timing: FrameTiming, targetUnits: number, units: number): HomeFrame<null> => {
    const outer = homeScrollToScene(units);
    const T = timing.reducedMotion ? snapReducedHome(outer) : outer;
    return {
      ...timing,
      targetUnits,
      scrollUnits: units,
      T,
      t: homeLogicalTime(T),
      geometry: geometry.current,
      pointer: pointer.current,
      handOff: null
    };
  };

  const seek = (outerTime: number, behavior: ScrollBehavior) => {
    window.scrollTo({ top: homeSceneToScroll(outerTime) * HOME_SCROLL_UNIT, behavior });
    invalidate();
  };

  // From the keyboard: go there at once and put focus inside the section, as the skip links do.
  const jumpTo = (outerTime: number, target: () => HTMLElement | null | undefined) => {
    window.scrollTo({ top: homeSceneToScroll(outerTime) * HOME_SCROLL_UNIT, behavior: 'instant' });
    scroll.current = { units: homeScrollUnits(window.scrollY, 0), velocity: 0 };
    drawNow.current();
    focusWhenReady(target);
  };
  const sectionFocus: Record<FooterSection | 'contact', () => HTMLElement | null | undefined> = {
    top: () => stage.current?.querySelector<HTMLElement>('.cin-hero-nav a'),
    process: () => process.current?.focusTarget(),
    work: () => reel.current?.link(0),
    skills: () => skills.current?.focusTarget(),
    contact: () => footerRef.current?.talkLink()
  };

  // Opened from the film, closing steps back, so Back and Forward keep their meaning; arrived directly, it replaces.
  const closeProject = useRef(() => {});
  useLayoutEffect(() => {
    closeProject.current = () => {
      const state = location.state as { flight?: boolean } | null;
      if (state?.flight) navigate(-1);
      else navigate('/', { replace: true });
    };
  });

  const projectMarkRect = () => {
    const box = overlayRef.current ? page.current?.markRect() : null;
    return box ? loaderRect(box, 0) : undefined;
  };

  const resolveDestination = () => {
    const units = homeScrollUnits(window.scrollY, 0);
    const frame = frameAt({ now: performance.now(), dt: 0, reducedMotion: reduced.current }, units, units);
    hero.current?.paint(frame, intro.current);
    const boxes = hero.current?.measure();
    const scale = geometry.current.scale;
    destination.current = resolveLoaderDestination({
      scene: frame.T,
      geometry: geometry.current,
      hero: boxes ? { rect: loaderRect(boxes.portrait, 2 * scale), mark: loaderRect(boxes.mark, 0) } : undefined,
      projectMark: projectMarkRect()
    });
    return destination.current;
  };

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.experience = 'cinematic';
    const releaseScroll = restoreHomeScroll();
    scroll.current = { units: homeScrollUnits(window.scrollY, 0), velocity: 0 };

    const measure = () => {
      geometry.current = viewportGeometry();
      if (stage.current) stage.current.style.transform = geometry.current.transform;
      hero.current?.measure();
      process.current?.measure(geometry.current);
      skills.current?.measure(geometry.current);
      invalidate();
    };
    measure();
    const cancelAssets = showLoader
      ? settleLoaderAssets(resolveDestination(), (loaded, total) => {
          progress.current = { loaded, total };
          invalidate();
        })
      : undefined;

    const loop = getScheduler();
    const draw = (timing: FrameTiming): FrameDemand => {
      const { now, dt, reducedMotion: rm } = timing;
      const loading =
        loader.current?.paint({
          now,
          width: innerWidth,
          height: innerHeight,
          ...progress.current,
          reducedMotion: rm
        }) ?? false;
      // The home film sits still under an open project page.
      if (overlayRef.current?.mode === 'open') return loading ? 'active' : undefined;
      const targetUnits = homeScrollUnits(window.scrollY, 0);
      scroll.current = advanceHomeScroll(scroll.current, targetUnits, dt, rm);
      const frame = frameAt(timing, targetUnits, scroll.current.units);
      const point = pointer.current;
      const follow = rm ? 1 : dampingFactor(dt, POINTER_FOLLOW);
      point.smoothed.x += (point.normalized.x - point.smoothed.x) * follow;
      point.smoothed.y += (point.normalized.y - point.smoothed.y) * follow;
      if (spot.current) {
        spot.current.style.opacity = (easeSegment(frame.t, SPOT_IN) * (1 - easeSegment(frame.t, SPOT_OUT))).toFixed(3);
      }
      hero.current?.paint(frame, intro.current);
      const reelPaint = reel.current?.paint(frame);
      const processDemand = process.current?.paint(frame, reelPaint?.process);
      const skillsDemand = skills.current?.paint(frame);
      footerRef.current?.paint(frame);
      const at = ringAt.current;
      const ringFollow = rm ? 1 : dampingFactor(dt, RING_FOLLOW);
      at.x += (at.toX - at.x) * ringFollow;
      at.y += (at.toY - at.y) * ringFollow;
      if (ring.current) ring.current.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
      const ringMoving = Math.abs(at.toX - at.x) + Math.abs(at.toY - at.y) > 0.1;

      const started = intro.current.startedAt;
      const introPlaying = !rm && started !== null && started >= 0 && now < started + HERO_INTRO_MS;
      const scrolling = scroll.current.units !== targetUnits;
      const pointerMoving =
        Math.abs(point.smoothed.x - point.normalized.x) + Math.abs(point.smoothed.y - point.normalized.y) > 0.001;
      const busy = loading || introPlaying || reelPaint?.active || scrolling || pointerMoving || ringMoving;
      return earliest(busy ? 'active' : undefined, processDemand, skillsDemand);
    };
    drawNow.current = () => {
      draw({ now: performance.now(), dt: 0, reducedMotion: reduced.current });
    };
    const registration = loop.register(draw, null);
    wake.current = registration.invalidate;

    const onPointerMove = (event: PointerEvent) => {
      lastClient.current = { x: event.clientX, y: event.clientY };
      const point = pointer.current;
      point.stage = clientToStage(geometry.current, { x: event.clientX, y: event.clientY });
      point.normalized = normalizeHomePointer(point.stage);
      point.on = true;
      if (event.pointerType === 'mouse' && matchMedia('(pointer: fine)').matches) {
        const target = event.target instanceof Element ? event.target : null;
        const inPin = !!target && !!pin.current?.contains(target);
        const big =
          !!target?.closest(HOVER_TARGETS) ||
          !!reel.current?.bandAt(event.clientX, event.clientY, event.target) ||
          !!skills.current?.hovering();
        ringAt.current.toX = event.clientX;
        ringAt.current.toY = event.clientY;
        for (const node of [dot.current, ring.current]) if (node) node.style.opacity = inPin ? '1' : '0';
        if (dot.current) dot.current.style.transform = `translate(${event.clientX}px,${event.clientY}px)`;
        ring.current?.classList.toggle('is-big', big);
      }
      invalidate();
    };
    const onPointerLeave = () => {
      pointer.current.on = false;
      for (const node of [dot.current, ring.current]) if (node) node.style.opacity = '0';
      invalidate();
    };
    const onVisibility = () => loop.setVisible(!document.hidden);
    window.addEventListener('scroll', invalidate, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    root.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    let live = true;
    void document.fonts?.ready.then(() => {
      if (!live) return;
      measure();
      if (destination.current) resolveDestination();
    });

    return () => {
      live = false;
      wake.current = undefined;
      registration.dispose();
      loop.dispose();
      scheduler.current = null;
      cancelAssets?.();
      releaseScroll();
      window.removeEventListener('scroll', invalidate);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      delete root.dataset.experience;
      delete root.dataset.projectOpen;
    };
    // Mount once; the loader and the reduced-motion preference are read through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While the loader plays or a project page is open, nothing behind them takes focus or clicks, and the page
  // itself waits for the loader.
  useLayoutEffect(() => {
    const covered = showLoader || !!overlay;
    if (pin.current) pin.current.inert = covered;
    if (skipLinks.current) skipLinks.current.inert = covered;
    if (summary.current) summary.current.inert = !!overlay;
    const pageRoot = page.current?.root();
    if (pageRoot) pageRoot.inert = showLoader;
  }, [showLoader, overlay]);

  // The route decides whether a project page is open; opening and closing animate between them.
  // Adjusted during render, so the page mounts in the same commit as the route change.
  const [routedProject, setRoutedProject] = useState(project);
  if (project !== routedProject) {
    setRoutedProject(project);
    if (project && (!overlay || overlay.mode === 'closing')) {
      const state = location.state as { flight?: boolean } | null;
      setOverlay({ mode: 'opening', flight: !!state?.flight });
    } else if (!project && overlay && overlay.mode !== 'closing') setOverlay({ ...overlay, mode: 'closing' });
  }

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (overlay && overlay.mode !== 'closing') root.dataset.projectOpen = '';
    else delete root.dataset.projectOpen;
  }, [overlay]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      keyboardInput.current = true;
      if (event.key === 'Escape' && overlayRef.current?.mode === 'open' && !showLoader) closeProject.current();
    };
    const onPointer = () => {
      keyboardInput.current = false;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [navigate, showLoader]);

  useLayoutEffect(() => {
    if (!overlay || overlay.mode === 'open') return;
    const pageRoot = page.current?.root();
    const title = page.current?.title();
    const reelTitle = reel.current?.title(0) ?? null;
    if (!pageRoot) return;
    const keyboard = keyboardInput.current;
    let cancel = () => {};

    if (overlay.mode === 'opening') {
      const opened = () => {
        setOverlay({ mode: 'open', flight: false });
        requestAnimationFrame(() => page.current?.focusBack(keyboard));
      };
      for (const node of [dot.current, ring.current]) if (node) node.style.opacity = '0';
      const source = reelTitle ? textBox(reelTitle) : null;
      const onScreen =
        !!source &&
        !!reelTitle &&
        source.width > 4 &&
        source.top + source.height > 0 &&
        source.top < innerHeight &&
        shownOpacity(reelTitle) > 0.5;
      if (reduced.current || !overlay.flight) {
        pageRoot.style.opacity = '1';
        opened();
      } else if (!onScreen || !source || !title || !reelTitle) {
        page.current?.startIntro(performance.now());
        pageRoot.style.opacity = '0';
        cancel = fade(pageRoot, 0, 1, OPEN_FADE_MS, opened);
      } else {
        const fromColor = getComputedStyle(reelTitle).color;
        pageRoot.style.opacity = '0';
        title.name.style.visibility = 'hidden';
        reelTitle.style.visibility = 'hidden';
        page.current?.startIntro(performance.now() + OPEN_FLIGHT_MS * 0.42);
        cancel = flyTitle(
          title.name,
          title.glyphs,
          source,
          textBox(title.glyphs),
          OPEN_FLIGHT_MS,
          ({ progress, clone, square }) => {
            pageRoot.style.opacity = String(clamp((progress - 0.12) / 0.5));
            clone.style.color = progress < 0.5 ? fromColor : '#fff';
            if (square) square.style.opacity = String(clamp((progress - 0.6) / 0.4));
          },
          (clone) => {
            title.name.style.visibility = '';
            reelTitle.style.visibility = '';
            clone.remove();
            opened();
          }
        );
      }
      return () => cancel();
    }

    // Closing: put the reel on Findafew's row at once, so the title knows where to go back to.
    const nameShown = !!title && (page.current?.screens() ?? 1) < 0.32 && !reduced.current;
    const from = nameShown && title ? textBox(title.glyphs) : null;
    delete document.documentElement.dataset.projectOpen;
    window.scrollTo({ top: homeSceneToScroll(FINDAFEW_ROW_T) * HOME_SCROLL_UNIT, behavior: 'instant' });
    scroll.current = { units: homeScrollUnits(window.scrollY, 0), velocity: 0 };
    drawNow.current();
    const finished = () => {
      if (reelTitle) reelTitle.style.visibility = '';
      setOverlay(null);
      focusWhenReady(() => reel.current?.link(0));
      invalidate();
    };
    const target = reelTitle ? textBox(reelTitle) : null;
    if (reduced.current) finished();
    else if (!from || !title || !reelTitle || !target || target.width < 4) {
      cancel = fade(pageRoot, 1, 0, CLOSE_FADE_MS, finished);
    } else {
      const toColor = getComputedStyle(reelTitle).color;
      reelTitle.style.visibility = 'hidden';
      title.name.style.visibility = 'hidden';
      cancel = flyTitle(
        title.name,
        title.glyphs,
        from,
        target,
        CLOSE_FLIGHT_MS,
        ({ progress, clone, square }) => {
          pageRoot.style.opacity = String(1 - clamp(progress / 0.5));
          clone.style.color = progress < 0.55 ? '#fff' : toColor;
          if (square) square.style.opacity = String(1 - clamp(progress / 0.35));
        },
        (clone) => {
          clone.remove();
          finished();
        }
      );
    }
    return () => cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlay?.mode]);

  useEffect(() => {
    scheduler.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  return (
    <div data-experience="cinematic" className="cin-home">
      <nav ref={skipLinks} className="cin-skip" aria-label="Skip links">
        <button type="button" onClick={() => jumpTo(FINDAFEW_ROW_T, sectionFocus.work)}>
          Skip to the projects
        </button>
        <button type="button" onClick={() => jumpTo(SKILLS_T, sectionFocus.skills)}>
          Skip to the skills
        </button>
        <button type="button" onClick={() => jumpTo(CONTACT_T, sectionFocus.contact)}>
          Skip to contact
        </button>
      </nav>
      <div aria-hidden="true" style={{ height: `calc(${HOME_SCROLL_END * HOME_SCROLL_UNIT}px + 100vh)` }} />
      <div ref={pin} className="cin-home-pin">
        <div ref={stage} className="cin-home-stage" style={{ transform: initialGeometry.transform }}>
          <div ref={spot} className="cin-home-spot" />
          <Process
            ref={process}
            onSeek={(T, { behavior }) => seek(T, behavior)}
            invalidate={invalidate}
            onSelectFindafew={() => navigate('/projects/findafew', { state: { flight: true } })}
          />
          <Reel
            ref={reel}
            onSeek={(T) => seek(T, reducedMotion ? 'auto' : 'smooth')}
            onOpenFindafew={() => navigate('/projects/findafew', { state: { flight: true } })}
            invalidate={invalidate}
          />
          <Hero
            ref={hero}
            onProjects={(keyboard) =>
              keyboard ? jumpTo(PROJECTS_T, sectionFocus.work) : seek(PROJECTS_T, reducedMotion ? 'auto' : 'smooth')
            }
          />
          <Footer
            ref={footerRef}
            onSeek={(T, section) =>
              section ? jumpTo(T, sectionFocus[section]) : seek(T, reducedMotion ? 'auto' : 'smooth')
            }
            onPortraitLock={(locked) => skills.current?.setPortraitLocked(locked)}
          />
        </div>
        <Skills ref={skills} onSeek={(T) => seek(T, 'auto')} invalidate={invalidate} />
        <div className="cin-home-grain" style={{ backgroundImage: `url(${cinematicImages.grain.src})` }} />
      </div>
      <div ref={dot} className="cin-cursor-dot" aria-hidden="true" />
      <div ref={ring} className="cin-cursor-ring" aria-hidden="true" />
      <section ref={summary} className="cin-sr" aria-label="Skills">
        <h2>Skills</h2>
        {accessibleSkills.map(({ name, items }) => (
          <div key={name}>
            <h3>{name}</h3>
            <ul>
              {items.map((entry) => (
                <li key={entry}>{entry}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {overlay && (
        <FindafewPage
          ref={page}
          scheduler={getScheduler}
          pointer={() => lastClient.current}
          onClose={() => closeProject.current()}
        />
      )}
      {showLoader && (
        <Loader
          ref={loader}
          destination={() => destination.current ?? resolveDestination()}
          onLand={(landed, now) => {
            intro.current = {
              startedAt: landed.kind === 'hero' ? now + HERO_INTRO_DELAY_MS : -1,
              handedAt: now
            };
            if (landed.kind === 'footer') skills.current?.holdPortrait(now);
          }}
          onOpening={(landed, scale) =>
            scaleFrom(overlayRef.current ? page.current?.root() : pin.current, landed.rect, scale)
          }
          onSettle={() => {
            for (const node of [pin.current, page.current?.root()]) scaleFrom(node, null, 1);
            if (intro.current.startedAt === null) intro.current = { startedAt: -1 };
            setShowLoader(false);
            invalidate();
          }}
        />
      )}
    </div>
  );
}
