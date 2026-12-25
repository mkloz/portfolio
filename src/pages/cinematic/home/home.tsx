import '@/assets/cinematic/fonts/runtime.css';
import './home.css';

import { useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { createCursor } from '@/components/motion/cursor';
import { flyToProject } from '@/components/motion/project-flight';
import { Pile } from '@/components/space/pile';
import { createHomePointer, followHomePointer, type HomePointer, placeHomePointer } from '@/components/space/pointer';
import { airView } from '@/components/space/views';
import { FEATURED_PROJECT } from '@/data/cinematic/featured-project';
import { bridgeLines } from '@/data/cinematic/home-copy';
import { projectSlugs } from '@/data/cinematic/home-reel';
import { getProjectSummaryBySlug } from '@/data/project-summaries';
import { SkipIntroContext } from '@/experience/experience-context';
import type { CinematicProps } from '@/experience/experience-gate';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import {
  HOME_SCROLL_END,
  HOME_SCROLL_UNIT,
  HOME_TIMELINE,
  homeLogicalTime,
  homeSceneToScroll,
  homeScrollToScene,
  homeScrollUnits,
  snapReducedHome
} from '@/lib/cinematic/timeline';
import type { FrameTiming, HomeFrame, Point } from '@/lib/cinematic/types';
import { lastProjectIndex } from '@/lib/last-project';
import { preloadPortfolioRoute } from '@/lib/route-preload';

import { Bridge, type BridgeHandle } from './bridge/bridge';
import { ChapterNav, type ChapterNavHandle } from './chapter-nav';
import { chapterTime, reelRowTime } from './chapters';
import { earliest, focusWhenReady, loaderRect, scaleFrom, viewportGeometry, whenIdle } from './dom';
import { useFilmLoop } from './film-loop';
import { Footer, type FooterHandle, type FooterSection } from './footer/footer';
import { FloatingCards, type FloatingCardsHandle } from './hero/floating-cards';
import { Hero, type HeroHandle, type HeroIntro } from './hero/hero';
import {
  focusedLoaderReelTarget,
  type ReelTarget,
  resolveLoaderDestination,
  restingHomeScroll
} from './loader/destination';
import { Loader, type LoaderHandle } from './loader/loader';
import { restoreHomeScroll } from './loader/scroll-restore';
import { useLoaderHandoff } from './loader/use-loader-handoff';
import { Process, type ProcessHandle } from './process/process';
import { READ_AFTER_BUILD, READ_BEFORE_BUILD, READING_IDS } from './reading-order';
import { Reel, type ReelHandle } from './reel/reel';
import { SceneGuides, type SceneGuidesHandle } from './scene-guides';
import { Skills, type SkillsHandle } from './skills/skills';
import { SkillsSummary } from './skills-summary';
import { SkipLinks, type SkipTarget } from './skip-links';
import { Space, type SpaceHandle } from './space/space';
import { useHomeScroll } from './use-home-scroll';

const { work: PROJECTS_T, skills: SKILLS_T, contact: CONTACT_T } = chapterTime;
// The hero's own intro plays for this long once the loader hands over.
const HERO_INTRO_MS = 1600;
// The pointer inverts what is under it over the hero's name and photo, and from the white drop, through the skills'
// word, to their ribbons breaking, which light up white under it (logical time). Elsewhere the film is dark and the
// pointer is plain white.
const INVERT_HERO = HOME_TIMELINE.photoOut[1];
const INVERT_DROP_TO_RIBBONS = [HOME_TIMELINE.dropGather[0], HOME_TIMELINE.brk[1]] as const;

/** How far the viewer leans with the pointer, in the stage's units: what is far off moves by it. */
const LEANS = [150, 110] as const;

export function CinematicHome({ reducedMotion, returnPosition, onOpenProject, onLeave }: CinematicProps) {
  const [initialPosition] = useState(returnPosition);
  const [initialRow] = useState(() => lastProjectIndex(projectSlugs));
  const lastClient = useRef<Point | null>(null);
  const drawNow = useRef<() => void>(() => undefined);
  const [initialGeometry] = useState(viewportGeometry);
  const skipIntro = useContext(SkipIntroContext);
  const [showLoader, setShowLoader] = useState(
    () =>
      !skipIntro &&
      !reducedMotion &&
      window.location.hash !== '#projects' &&
      !document.documentElement.dataset.projectTransition
  );
  // Without the loader the film comes up from black: back from a project, or over from the simple version.
  const [entrance] = useState(!showLoader);
  const pin = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const guides = useRef<SceneGuidesHandle>(null);
  const space = useRef<SpaceHandle>(null);
  const [pile] = useState(() => new Pile());
  const cards = useRef<FloatingCardsHandle>(null);
  const hero = useRef<HeroHandle>(null);
  const process = useRef<ProcessHandle>(null);
  const reel = useRef<ReelHandle>(null);
  const skills = useRef<SkillsHandle>(null);
  const bridge = useRef<BridgeHandle>(null);
  const chaptersRef = useRef<ChapterNavHandle>(null);
  const footerRef = useRef<FooterHandle>(null);
  const loader = useRef<LoaderHandle>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const geometry = useRef(initialGeometry);
  const pointer = useRef<HomePointer>(createHomePointer());
  const { schedulerRef, wakeRef, reduced, invalidate, getScheduler } = useFilmLoop(reducedMotion);
  const {
    rest: restScroll,
    advance: advanceScroll,
    jump: jumpScroll,
    slip: slipScroll,
    seek
  } = useHomeScroll({ invalidate, draw: () => drawNow.current() });

  const frameAt = (timing: FrameTiming, targetUnits: number, units: number, covered = false): HomeFrame => {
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
      covered
    };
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

  // The reel's pictures as they stand: the loader lands on the one nearest the middle, cropped as the page crops it.
  const reelTargets = (): ReelTarget[] =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="cinematic-reel-image-"]'))
      // Rows waiting off stage are laid out where the focused one is, but hidden: skip them.
      .filter((element) => element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true)
      .map((element) => {
        const index = Number(element.dataset.testid?.split('-').pop());
        return {
          rect: loaderRect(element.getBoundingClientRect(), 0),
          // The row's own picture, as it shows until it is pointed at.
          image: cinematicImages.reel[(index - 1) * 2],
          color: false,
          focus: [0.5, 0] as const
        };
      })
      .filter((target) => Boolean(target.image));

  // Where the loader lands, with the hero painted at the given point of its intro.
  const measureDestination = (heroIntro: HeroIntro) => {
    const units = homeScrollUnits(window.scrollY, 0);
    const frame = frameAt({ now: performance.now(), dt: 0, reducedMotion: reduced.current }, units, units);
    hero.current?.paint(frame, heroIntro);
    const boxes = hero.current?.measure();
    const scale = geometry.current.scale;
    return resolveLoaderDestination({
      scene: frame.T,
      geometry: geometry.current,
      hero: boxes ? { rect: loaderRect(boxes.portrait, 2 * scale), mark: loaderRect(boxes.mark, 0) } : undefined,
      reel: focusedLoaderReelTarget(reelTargets(), innerHeight)
    });
  };
  const handoff = useLoaderHandoff({
    loader,
    showLoader,
    measure: measureDestination,
    invalidate,
    onDone: () => setShowLoader(false)
  });

  // The film's effect mounts once; through these it reaches the latest loop, scroll spring and loader.
  const sharedLoop = useEffectEvent(() => getScheduler());
  const restSpring = useEffectEvent(() => restScroll());
  const advanceSpring = useEffectEvent((dt: number, rm: boolean, scrollY: number) => advanceScroll(dt, rm, scrollY));
  const slipTo = useEffectEvent((outerTime: number) => slipScroll(outerTime));
  const startLoader = useEffectEvent(() => handoff.start());
  const paintLoader = useEffectEvent((now: number, rm: boolean) => handoff.paint(now, rm));
  const introNow = useEffectEvent(() => handoff.heroIntro());
  const remeasureLoader = useEffectEvent(() => handoff.remeasure());

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.experience = 'cinematic';
    const hash = window.location.hash;
    const projects = initialRow > 0 ? reelRowTime(initialRow) : PROJECTS_T;
    const destination =
      hash === '#projects' ? homeSceneToScroll(projects) * HOME_SCROLL_UNIT : hash === '#hero' ? 0 : undefined;
    const releaseScroll = restoreHomeScroll(initialPosition?.top ?? destination, restingHomeScroll);
    restSpring();
    const row = initialPosition?.row ?? (hash === '#projects' && !initialPosition ? initialRow : undefined);
    if (row !== undefined) focusWhenReady(() => reel.current?.link(row));

    const measure = () => {
      geometry.current = viewportGeometry();
      if (pointer.current.on && lastClient.current) {
        placeHomePointer(pointer.current, geometry.current, lastClient.current);
      }
      if (stage.current) {
        const { transform, bleed, grow } = geometry.current;
        stage.current.style.transform = transform;
        stage.current.toggleAttribute('data-wide', bleed > 0);
        stage.current.style.setProperty('--room', bleed.toFixed(1));
        stage.current.style.setProperty('--grow', grow.toFixed(4));
      }
      hero.current?.measure();
      process.current?.measure(geometry.current);
      bridge.current?.measure();
      skills.current?.measure(geometry.current);
      invalidate();
    };
    measure();
    const cancelAssets = startLoader();

    const loop = sharedLoop();
    const finePointer = matchMedia('(pointer: fine)');
    const pointerCursor = createCursor(dot.current, ring.current, {
      inScene: (element) => !!element && !!pin.current?.contains(element),
      pointAt: (element) => reel.current?.pointAt(element),
      outline: () =>
        hero.current?.outline() ??
        process.current?.outline() ??
        bridge.current?.outline() ??
        skills.current?.outline() ??
        null,
      hintAt: (x, y) => process.current?.hint(x, y) ?? null,
      // The hero's floating pictures and the Findafew band open a page; a skill under the pointer grows the drop.
      answers: (x, y, target) =>
        cards.current?.opens(x, y, target) || reel.current?.bandAt(x, y, target)
          ? 'Open'
          : !!skills.current?.hovering(),
      // A floating picture turns and drifts, so its glass is drawn on it (hero/cards-gl.ts).
      gives: (x, y, target) =>
        cards.current?.opens(x, y, target) ? 'glass' : reading && !target?.closest('[data-hover]') && 'reading'
    });
    let reading = false;
    let filmMoving = false;
    const draw = (timing: FrameTiming): FrameDemand => {
      const { now, dt, reducedMotion: rm } = timing;
      // Everything the frame reads from the page comes first: a read after the frame's writes would make the browser
      // work out styles and layout in the middle of the frame, and then again to draw it.
      const scrollY = window.scrollY;
      pointerCursor.scan(scrollY, now, filmMoving);
      const loading = paintLoader(now, rm);
      const { target: targetUnits, units } = advanceSpring(dt, rm, scrollY);
      const covered = introNow().handedAt === Infinity;
      const frame = frameAt(timing, targetUnits, units, covered);
      const pointerMoving = followHomePointer(pointer.current, dt, rm);
      const nameCovered = pointer.current.on && !!cards.current?.covers(pointer.current.stage);
      pile.open(
        airView(
          frame.geometry,
          rm ? 0 : pointer.current.smoothed.x * LEANS[0],
          rm ? 0 : pointer.current.smoothed.y * LEANS[1]
        )
      );
      const heroMoving = hero.current?.paint(frame, introNow(), nameCovered) ?? false;
      const cardsDemand = cards.current?.paint(frame, introNow());
      const reelPaint = reel.current?.paint(frame, pile, finePointer.matches);
      // From the middle of a project's part of the scroll the way to the next one is always the same.
      if (reelPaint?.centre != null) slipTo(reelRowTime(reelPaint.centre));
      guides.current?.paint(frame, hero.current?.cardSnapshot());
      const processDemand = process.current?.paint(frame, pile, reelPaint?.process);
      const bridgeMoving = bridge.current?.paint(frame, reelPaint?.lastColor);
      const skillsDemand = skills.current?.paint(frame);
      const footerMoving = footerRef.current?.paint(frame);
      const menuMoving = chaptersRef.current?.paint(frame);
      const spaceDemand = space.current?.paint(frame);
      reading = frame.t >= HOME_TIMELINE.bridgeTextIn[0] && frame.t < HOME_TIMELINE.bridgeTextOut[1];
      pointerCursor.invert(
        frame.t < INVERT_HERO || (frame.t >= INVERT_DROP_TO_RIBBONS[0] && frame.t < INVERT_DROP_TO_RIBBONS[1])
      );
      const ringMoving = pointerCursor.step(dt, rm);
      bridge.current?.showThrough(pointerCursor.glass(), frame.geometry);

      const started = introNow().startedAt;
      const introPlaying = !rm && started !== null && started >= 0 && now < started + HERO_INTRO_MS;
      const scrolling = units !== targetUnits || filmMoving;
      filmMoving = units !== targetUnits || !!reelPaint?.moving;
      const busy =
        loading ||
        introPlaying ||
        reelPaint?.active ||
        scrolling ||
        pointerMoving ||
        ringMoving ||
        heroMoving ||
        bridgeMoving ||
        menuMoving ||
        footerMoving;
      return earliest(busy ? 'active' : undefined, cardsDemand, processDemand, skillsDemand, spaceDemand);
    };
    drawNow.current = () => {
      draw({ now: performance.now(), dt: 0, reducedMotion: reduced.current });
    };
    const registration = loop.register(draw, null);
    wakeRef.current = registration.invalidate;

    const onPointerMove = (event: PointerEvent) => {
      lastClient.current = { x: event.clientX, y: event.clientY };
      placeHomePointer(pointer.current, geometry.current, { x: event.clientX, y: event.clientY });
      if (event.pointerType === 'mouse' && finePointer.matches) pointerCursor.move(event);
      invalidate();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      pointerCursor.press(reduced.current);
      invalidate();
    };
    const onPointerUp = () => {
      pointerCursor.release();
      invalidate();
    };
    const onPointerLeave = () => {
      pointer.current.on = false;
      pointerCursor.hide();
      invalidate();
    };
    const onVisibility = () => {
      if (document.hidden) onPointerLeave();
      loop.setVisible(!document.hidden);
    };
    window.addEventListener('blur', onPointerLeave);
    window.addEventListener('scroll', invalidate, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    root.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    let live = true;
    void document.fonts?.ready.then(() => {
      if (!live) return;
      measure();
      remeasureLoader();
    });

    return () => {
      live = false;
      wakeRef.current = undefined;
      registration.dispose();
      loop.dispose();
      schedulerRef.current = null;
      cancelAssets?.();
      releaseScroll();
      window.removeEventListener('scroll', invalidate);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      pointerCursor.dispose();
      window.removeEventListener('blur', onPointerLeave);
      root.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      delete root.dataset.experience;
    };
  }, [initialPosition, initialRow, invalidate, pile, reduced, schedulerRef, wakeRef]);

  // What the film would otherwise work out on the first frame of a section (the matching's search, the portrait's
  // letters) is worked out once the hero has played in and the page is idle, so reaching the section drops no frame.
  useEffect(() => {
    if (showLoader) return;
    return whenIdle([() => process.current?.prepare(), () => skills.current?.prepare()], HERO_INTRO_MS);
  }, [showLoader]);

  // The picture that was clicked becomes the way in: it grows over the film, and the project's page is behind it.
  const openProject = (slug: string, row?: number, shown?: HTMLImageElement | null) => {
    const navigate = () => onOpenProject(slug, row);
    const project = getProjectSummaryBySlug(slug);
    if (reducedMotion || !project) {
      navigate();
      return;
    }
    void preloadPortfolioRoute(`/projects/${slug}`);
    void import('@/components/motion/motion-layer');
    // The first row shows the finished build, live, in place of a picture.
    const build = row === FEATURED_PROJECT.reelRow ? stage.current?.querySelector('.proc-pUI') : null;
    const picture = build
      ? { frame: build }
      : shown
        ? { frame: shown, image: shown }
        : reel.current?.picture(row ?? -1);
    void flyToProject({
      project,
      picture,
      name: row === undefined ? null : reel.current?.title(row),
      navigate
    });
  };
  const openFeatured = () => openProject(FEATURED_PROJECT.slug, FEATURED_PROJECT.reelRow);
  const glide: ScrollBehavior = reducedMotion ? 'auto' : 'smooth';

  return (
    <div data-experience="cinematic" className="cin-home" data-entrance={entrance || undefined}>
      {!showLoader && <SkipLinks onSkip={(target) => skipTo[target]()} />}
      {/* Screen readers meet the sections in the film's order; see reading-order.ts. */}
      <div aria-owns={READ_BEFORE_BUILD} />
      <div aria-hidden="true" style={{ height: `calc(${HOME_SCROLL_END * HOME_SCROLL_UNIT}px + 100vh)` }} />
      <div ref={pin} className="cin-home-pin" inert={showLoader}>
        <Space ref={space} pile={pile} invalidate={invalidate} />
        <FloatingCards
          ref={cards}
          invalidate={invalidate}
          onOpenProject={(slug, image) => openProject(slug, undefined, image)}
        />
        <SceneGuides ref={guides} />
        <div ref={stage} className="cin-home-stage" style={{ transform: initialGeometry.transform }}>
          <Process
            ref={process}
            invalidate={invalidate}
            onSelectFindafew={() =>
              reel.current?.current() === FEATURED_PROJECT.reelRow
                ? openFeatured()
                : reel.current?.seek(FEATURED_PROJECT.reelRow)
            }
          />
          <div aria-owns={READ_AFTER_BUILD} />
          <Reel ref={reel} onSeek={(T) => seek(T, glide)} onOpenProject={openProject} invalidate={invalidate} />
          <Hero
            ref={hero}
            onProjects={(keyboard) => (keyboard ? jumpTo(PROJECTS_T, sectionFocus.work) : jumpScroll(PROJECTS_T))}
            covered={(x, y, target) => cards.current?.opens(x, y, target) ?? false}
            onSpelled={() => cards.current?.gather()}
            invalidate={invalidate}
          />
          <Footer
            ref={footerRef}
            onSeek={(T, section) => (section ? jumpTo(T, sectionFocus[section]) : jumpScroll(T))}
            onPortraitLock={(locked) => skills.current?.setPortraitLocked(locked)}
            onLeave={onLeave}
          />
        </div>
        <Bridge ref={bridge} onOpenProject={(slug, image) => openProject(slug, undefined, image)} />
        <p id={READING_IDS.bridge} className="cin-sr">
          {bridgeLines.join(' ')}
        </p>
        <Skills ref={skills} onSeek={(T) => seek(T, 'auto')} invalidate={invalidate} />
        <ChapterNav
          ref={chaptersRef}
          onSeek={(T, smooth) => seek(T, smooth ? 'smooth' : 'auto')}
          invalidate={invalidate}
          onJump={(key, keyboard) =>
            keyboard ? jumpTo(chapterTime[key], sectionFocus[key]) : jumpScroll(chapterTime[key])
          }
        />
        <div className="cin-home-grain" style={{ backgroundImage: `url(${cinematicImages.grain.src})` }} />
      </div>
      <div ref={dot} className="cin-cursor-dot" aria-hidden="true" />
      <div ref={ring} className="cin-cursor-ring" aria-hidden="true" />
      <SkillsSummary />
      {showLoader && (
        <Loader
          ref={loader}
          offerSwitch
          destination={handoff.destination}
          onLand={(landed, now) => handoff.land(landed, now)}
          onOpening={(landed, scale) => scaleFrom(pin.current, landed.rect, scale)}
          onSettle={() => {
            scaleFrom(pin.current, null, 1);
            handoff.settle();
          }}
        />
      )}
    </div>
  );
}
