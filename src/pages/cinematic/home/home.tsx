import '@/assets/cinematic/fonts/runtime.css';
import './home.css';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { cinematicImages } from '@/assets/cinematic/images';
import { FEATURED_PROJECT } from '@/data/cinematic/featured-project';
import { accessibleSkills } from '@/data/cinematic/home-copy';
import { normalizeHomePointer } from '@/lib/cinematic/cursor-spring';
import { dampingFactor, easeSegment } from '@/lib/cinematic/easing';
import { createAnimationScheduler, type FrameDemand } from '@/lib/cinematic/scheduler';
import { clientToStage } from '@/lib/cinematic/stage';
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
import type { FrameTiming, HomeFrame, Point } from '@/lib/cinematic/types';

import { FindafewPage, type FindafewPageHandle } from '../project/findafew-page';
import { createHomeCursor, type HomeCursor } from './cursor';
import { earliest, focusWhenReady, loaderRect, scaleFrom, viewportGeometry } from './dom';
import { Footer, type FooterHandle, type FooterSection } from './footer/footer';
import { Hero, type HeroHandle, type HeroIntro } from './hero/hero';
import { settleLoaderAssets } from './loader/assets';
import { type LoaderDestination, resolveLoaderDestination } from './loader/destination';
import { Loader, type LoaderHandle } from './loader/loader';
import { restoreHomeScroll } from './loader/scroll-restore';
import { Process, type ProcessHandle } from './process/process';
import { Reel, type ReelHandle } from './reel/reel';
import { Skills, type SkillsHandle } from './skills/skills';
import { SkipLinks, type SkipTarget } from './skip-links';
import { useProjectOverlay } from './use-project-overlay';

// Scene times the menus and skip links jump to, in outer scene time.
const PROJECTS_T = 9.2;
const SKILLS_T = 13.9;
const CONTACT_T = 15.95;
// The spotlight comes up after the hero and fades as the reel arrives (warped time).
const SPOT_IN = [0.5, 1] as const;
const SPOT_OUT = [8.16, 8.66] as const;
// The hero's own intro plays for this long once the loader hands over.
const HERO_INTRO_MS = 1600;
const HERO_INTRO_DELAY_MS = 40;
const POINTER_FOLLOW = 5;

interface HomePointer {
  stage: Point;
  normalized: Point;
  smoothed: { x: number; y: number };
  on: boolean;
}

export function CinematicHome({
  reducedMotion,
  project
}: {
  readonly reducedMotion: boolean;
  /** The open project page's slug, if any. */
  readonly project: string | null;
}) {
  const navigate = useNavigate();
  const page = useRef<FindafewPageHandle>(null);
  const lastClient = useRef<Point | null>(null);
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
  // Made with the film's loop; the project page hides it as it opens.
  const cursor = useRef<HomeCursor | null>(null);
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

  // Put the film on a scene at once, drawn, with the scroll spring at rest.
  const jumpScroll = (outerTime: number) => {
    window.scrollTo({ top: homeSceneToScroll(outerTime) * HOME_SCROLL_UNIT, behavior: 'instant' });
    scroll.current = { units: homeScrollUnits(window.scrollY, 0), velocity: 0 };
    drawNow.current();
  };

  // Called before the film's own effects, so its layout effects run first, as the close flight needs.
  const { overlay, overlayRef, close } = useProjectOverlay({
    project,
    page,
    reel,
    reducedMotion: reduced,
    loading: showLoader,
    onOpening: () => cursor.current?.hide(),
    showRow: () => jumpScroll(FEATURED_PROJECT.rowSceneTime),
    onClosed: invalidate
  });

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
  const sectionFocus: Record<FooterSection | 'contact', () => HTMLElement | null | undefined> = {
    top: () => stage.current?.querySelector<HTMLElement>('.cin-hero-nav a'),
    process: () => process.current?.focusTarget(),
    work: () => reel.current?.link(0),
    skills: () => skills.current?.focusTarget(),
    contact: () => footerRef.current?.talkLink()
  };
  const jumpTo = (outerTime: number, target: () => HTMLElement | null | undefined) => {
    jumpScroll(outerTime);
    focusWhenReady(target);
  };
  const skipTo: Record<SkipTarget, () => void> = {
    projects: () => jumpTo(PROJECTS_T, sectionFocus.work),
    skills: () => jumpTo(SKILLS_T, sectionFocus.skills),
    contact: () => jumpTo(CONTACT_T, sectionFocus.contact)
  };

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
    const pointerCursor = (cursor.current = createHomeCursor(dot.current, ring.current));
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
      const ringMoving = pointerCursor.step(dt, rm);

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
        pointerCursor.move(
          event,
          !!target && !!pin.current?.contains(target),
          () => !!reel.current?.bandAt(event.clientX, event.clientY, event.target) || !!skills.current?.hovering()
        );
      }
      invalidate();
    };
    const onPointerLeave = () => {
      pointer.current.on = false;
      pointerCursor.hide();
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

  useEffect(() => {
    scheduler.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  const openFeatured = () => navigate(`/projects/${FEATURED_PROJECT.slug}`, { state: { flight: true } });
  const glide: ScrollBehavior = reducedMotion ? 'auto' : 'smooth';

  return (
    <div data-experience="cinematic" className="cin-home">
      <SkipLinks ref={skipLinks} onSkip={(target) => skipTo[target]()} />
      <div aria-hidden="true" style={{ height: `calc(${HOME_SCROLL_END * HOME_SCROLL_UNIT}px + 100vh)` }} />
      <div ref={pin} className="cin-home-pin">
        <div ref={stage} className="cin-home-stage" style={{ transform: initialGeometry.transform }}>
          <div ref={spot} className="cin-home-spot" />
          <Process
            ref={process}
            onSeek={(T, { behavior }) => seek(T, behavior)}
            invalidate={invalidate}
            onSelectFindafew={openFeatured}
          />
          <Reel ref={reel} onSeek={(T) => seek(T, glide)} onOpenFindafew={openFeatured} invalidate={invalidate} />
          <Hero
            ref={hero}
            onProjects={(keyboard) => (keyboard ? jumpTo(PROJECTS_T, sectionFocus.work) : seek(PROJECTS_T, glide))}
          />
          <Footer
            ref={footerRef}
            onSeek={(T, section) => (section ? jumpTo(T, sectionFocus[section]) : seek(T, glide))}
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
          onClose={() => close.current()}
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
