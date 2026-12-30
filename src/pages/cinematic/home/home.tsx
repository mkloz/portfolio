import '@/assets/cinematic/fonts/runtime.css';
import './home.css';

import { startTransition, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

import { type CinematicImageAsset, cinematicImages } from '@/assets/cinematic/images';
import { createCursor } from '@/components/motion/cursor';
import { onLookAgain } from '@/components/motion/look-again';
import { flyToProject } from '@/components/motion/project-flight';
import { Pile } from '@/components/space/pile';
import { createHomePointer, followHomePointer, type HomePointer, placeHomePointer } from '@/components/space/pointer';
import { airView } from '@/components/space/views';
import { bridgeLines } from '@/data/cinematic/home-copy';
import { projectRows, projectSlugs } from '@/data/cinematic/home-reel';
import { getProjectSummaryBySlug } from '@/data/project-summaries';
import { SkipIntroContext } from '@/experience/experience-context';
import type { CinematicProps } from '@/experience/experience-gate';
import { clamp, easeInOutCubic, easeOutCubic, lerp } from '@/lib/cinematic/easing';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import { partsAt, restAt, timeAt, unitsAt } from '@/lib/cinematic/score';
import { HOME_SCROLL_END, HOME_SCROLL_UNIT, HOME_TIMELINE, homeScrollUnits } from '@/lib/cinematic/timeline';
import type { FrameTiming, HomeFrame, Point } from '@/lib/cinematic/types';
import { lastProjectIndex } from '@/lib/last-project';
import { savesData } from '@/lib/media';
import { preloadPortfolioRoute } from '@/lib/route-preload';
import { findSecret } from '@/lib/secrets';

import { Bridge, type BridgeHandle } from './bridge/bridge';
import { ChapterNav, type ChapterNavHandle } from './chapter-nav';
import { type Chapter, chapterTime, LAYERS_T } from './chapters';
import { earliest, focusWhenReady, loaderRect, viewportGeometry, whenIdle } from './dom';
import { useFilmLoop } from './film-loop';
import { Footer, type FooterHandle } from './footer/footer';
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
import { pictureFile } from './pictures/picture-stage';
import { Process, type ProcessHandle } from './process/process';
import { READ_AFTER_BUILD, READ_BEFORE_BUILD, READING_IDS } from './reading-order';
import { reelTimeAt } from './reel/detent';
import { Reel, type ReelHandle } from './reel/reel';
import { Skills, type SkillsHandle } from './skills/skills';
import { SkillsSummary } from './skills-summary';
import { SkipLinks } from './skip-links';
import { Space, type SpaceHandle } from './space/space';
import { useHomeScroll } from './use-home-scroll';

/** The sections that an address can open the film at. */
const OPENS_AT: Readonly<Record<string, number>> = { '#projects': chapterTime.work, '#contact': chapterTime.contact };
// The hero's own intro plays for this long once the loader hands over.
const HERO_INTRO_MS = 1600;
// The pointer inverts what is under it over the hero's name and photo, and from the white drop, through the skills'
// word, to their ribbons breaking, which light up white under it. Elsewhere the film is dark and the
// pointer is plain white.
const INVERT_HERO = HOME_TIMELINE.nameUp[1];
const INVERT_DROP_TO_RIBBONS = [HOME_TIMELINE.dropGather[0], HOME_TIMELINE.brk[1]] as const;

/** Pressed, the portrait at the end goes back to when its letters were in the air, and comes together again: how long it
 * takes each way, in ms. */
const PIECES_T = HOME_TIMELINE.gather[0] + 0.33;
const [BURSTS_MS, GATHERS_MS] = [520, 1500];
/** How far it is on its way there, so long after the press; 0 once it is whole again. */
const burstAt = (since: number) =>
  since < BURSTS_MS
    ? Math.max(easeOutCubic(since / BURSTS_MS), 0.001)
    : 1 - easeInOutCubic(clamp((since - BURSTS_MS) / GATHERS_MS));

/** A project's picture as the loader takes it. */
const rowImage = (row: number): CinematicImageAsset => ({
  src: pictureFile(projectRows[row].picture, true),
  width: 960,
  height: 566,
  role: 'reel-project',
  loading: 'lazy'
});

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
      !(window.location.hash in OPENS_AT) &&
      !document.documentElement.dataset.projectTransition
  );
  // Without the loader the film comes up from black: back from a project, or over from the simple version.
  const [entrance] = useState(!showLoader);
  const pin = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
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
  /** Moves what draws the pointer into a dialog, which is over all the rest, and back out of it. */
  const standPointer = useRef<((host: HTMLElement | null) => void) | null>(null);
  const geometry = useRef(initialGeometry);
  /** When the portrait at the end was pressed, while it is in pieces. */
  const burst = useRef<number | null>(null);
  const pointer = useRef<HomePointer>(createHomePointer());
  const { schedulerRef, wakeRef, reduced, invalidate, getScheduler } = useFilmLoop(reducedMotion);
  const {
    rest: restScroll,
    advance: advanceScroll,
    jump: jumpScroll,
    slip: slipScroll,
    seek
  } = useHomeScroll({ invalidate, draw: () => drawNow.current() });

  const frameAt = (timing: FrameTiming, target: number, units: number, covered = false): HomeFrame => {
    const [targetUnits, scrollUnits] = timing.reducedMotion ? [restAt(target), restAt(units)] : [target, units];
    return {
      ...timing,
      targetUnits,
      scrollUnits,
      t: timeAt(scrollUnits),
      geometry: geometry.current,
      pointer: pointer.current,
      covered
    };
  };

  // From the keyboard: go there at once and put focus inside the section, as the skip links do.
  const sectionFocus: Record<Chapter, () => HTMLElement | null | undefined> = {
    top: () => stage.current?.querySelector<HTMLElement>('.cin-hero-nav a'),
    process: () => process.current?.focusTarget(),
    work: () => reel.current?.link(0),
    skills: () => skills.current?.focusTarget(),
    contact: () => footerRef.current?.talkLink()
  };
  const jumpTo = (time: number, target: () => HTMLElement | null | undefined) => {
    jumpScroll(time);
    focusWhenReady(target);
  };
  /** A link of the film's own to one of its sections. */
  const goTo = (chapter: Chapter, keyboard: boolean) =>
    keyboard ? jumpTo(chapterTime[chapter], sectionFocus[chapter]) : jumpScroll(chapterTime[chapter]);

  // The reel's pictures as they stand: the loader lands on the one nearest the middle, cropped as the page crops it.
  const reelTargets = (): ReelTarget[] =>
    (reel.current?.pictures() ?? [])
      // Rows waiting off stage are laid out where the focused one is, but hidden: skip them.
      .filter(({ element }) => element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true)
      .map(({ index, element }) => ({
        rect: loaderRect(element.getBoundingClientRect(), 0),
        image: rowImage(index),
        focus: [0.5, 0]
      }));

  // Where the loader lands, with the hero painted at the given point of its intro.
  const measureDestination = (heroIntro: HeroIntro) => {
    const units = homeScrollUnits(window.scrollY, 0);
    const frame = frameAt({ now: performance.now(), dt: 0, reducedMotion: reduced.current }, units, units);
    hero.current?.paint(frame, heroIntro);
    const boxes = hero.current?.measure();
    const scale = geometry.current.scale;
    return resolveLoaderDestination({
      t: frame.t,
      geometry: geometry.current,
      hero: boxes ? { rect: loaderRect(boxes.portrait, 2 * scale), mark: loaderRect(boxes.mark, 0) } : undefined,
      reel: focusedLoaderReelTarget(reelTargets(), innerHeight)
    });
  };
  const handoff = useLoaderHandoff({
    loader,
    showLoader,
    measure: measureDestination,
    takeRow: (row, now) => cards.current?.open(row, now) ?? false,
    invalidate,
    // The strips' pictures come next: a visitor who scrolls at once is there in a few seconds.
    onLoaded: () => {
      if (!savesData()) bridge.current?.prepare(geometry.current);
    },
    // The whole film renders again for it while the hero plays in, so it is done in slices.
    onDone: () => startTransition(() => setShowLoader(false))
  });

  // The film's effect mounts once; through these it reaches the latest loop, scroll spring and loader.
  const sharedLoop = useEffectEvent(() => getScheduler());
  const restSpring = useEffectEvent(() => restScroll());
  const advanceSpring = useEffectEvent((dt: number, rm: boolean, scrollY: number) => advanceScroll(dt, rm, scrollY));
  const slipTo = useEffectEvent((time: number) => slipScroll(time));
  const startLoader = useEffectEvent(() => handoff.start());
  const paintLoader = useEffectEvent((now: number, rm: boolean) => handoff.paint(now, rm));
  const introNow = useEffectEvent(() => handoff.heroIntro());
  const remeasureLoader = useEffectEvent(() => handoff.remeasure());

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.experience = 'cinematic';
    const hash = window.location.hash;
    const opensAt = hash === '#projects' && initialRow > 0 ? reelTimeAt(initialRow) : OPENS_AT[hash];
    const destination = opensAt ? unitsAt(opensAt) * HOME_SCROLL_UNIT : hash === '#hero' ? 0 : undefined;
    const releaseScroll = restoreHomeScroll(initialPosition?.top ?? destination, restingHomeScroll);
    restSpring();
    const row = initialPosition?.row ?? (hash === '#projects' && !initialPosition ? initialRow : undefined);
    if (row !== undefined) focusWhenReady(() => reel.current?.link(row));

    const measure = (faces = false) => {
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
      process.current?.measure(geometry.current, faces);
      bridge.current?.measure();
      skills.current?.measure(geometry.current);
      invalidate();
    };
    measure();
    const cancelAssets = startLoader();

    const loop = sharedLoop();
    const finePointer = matchMedia('(pointer: fine)');
    const pointerCursor = createCursor(dot.current, ring.current, {
      inScene: (element) => !!element && (!!pin.current?.contains(element) || !!element.closest('.finds')),
      pointAt: (element) => reel.current?.pointAt(element),
      outline: () =>
        hero.current?.outline() ??
        process.current?.outline() ??
        bridge.current?.outline() ??
        skills.current?.outline() ??
        null,
      hintAt: (x, y) => process.current?.hint(x, y) ?? null,
      // The hero's floating pictures open a page; a skill under the pointer grows the drop.
      answers: (x, y, target) =>
        cards.current?.opens(x, y, target) ? 'Open' : (process.current?.says() ?? !!skills.current?.hovering()),
      // A floating picture turns and drifts, so its glass is drawn on it (hero/cards-gl.ts).
      gives: (x, y, target) =>
        cards.current?.opens(x, y, target) ? 'glass' : reading && !target?.closest('[data-hover]') && 'reading'
    });
    const pointerHome = dot.current?.parentElement;
    standPointer.current = (host) => {
      const to = host ?? pointerHome;
      if (to) pointerCursor.stand(to);
      invalidate();
    };
    let reading = false;
    const drawnPicture = (picture: string) => cards.current?.draws(picture) ?? false;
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
      const parts = partsAt(frame.scrollUnits);
      /** The frame as a part sees it, at the time it plays. */
      const at = (t: number): HomeFrame => ({ ...frame, t });
      const heroMoving = hero.current?.paint(at(parts.hero), introNow(), nameCovered) ?? false;
      const reelPaint = reel.current?.paint(at(parts.reel), pile, finePointer.matches, drawnPicture);
      const bridgeMoving = bridge.current?.paint(at(parts.bridge), parts);
      const cardsDemand = cards.current?.paint(at(parts.hero), introNow(), {
        flight: parts.cards,
        list: parts.cards > 0 ? (reelPaint?.list ?? null) : null
      });
      const processDemand = process.current?.paint(at(parts.app), pile, {
        parts,
        stack: at(parts.stack),
        from: bridge.current?.leaving(),
        word: bridge.current?.word() ?? null
      });
      const pieces = burstAt(burst.current === null ? Infinity : now - burst.current);
      if (!pieces || parts.skills < HOME_TIMELINE.toPhoto[1]) burst.current = null;
      const skillsDemand = skills.current?.paint(at(lerp(parts.skills, PIECES_T, burst.current === null ? 0 : pieces)));
      footerRef.current?.paint(at(parts.skills));
      chaptersRef.current?.paint(frame, process.current?.playing() ?? null);
      const spaceDemand = space.current?.paint(frame, reelPaint?.ahead ?? 0);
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
        bridgeMoving;
      // From the middle of a project's part of the scroll the way to the next one is always the same. Last, as the browser
      // lays the page out to scroll it.
      if (reelPaint?.centre != null) slipTo(reelTimeAt(reelPaint.centre));
      return earliest(
        busy || burst.current !== null ? 'active' : undefined,
        cardsDemand,
        processDemand,
        skillsDemand,
        spaceDemand
      );
    };
    drawNow.current = () => {
      draw({ now: performance.now(), dt: 0, reducedMotion: reduced.current });
    };
    const registration = loop.register(draw);
    wakeRef.current = registration.invalidate;
    const forgetLooks = onLookAgain(registration.invalidate);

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
    const listening = new AbortController();
    const listens = { passive: true, signal: listening.signal };
    window.addEventListener('blur', onPointerLeave, listens);
    window.addEventListener('scroll', invalidate, listens);
    window.addEventListener('resize', () => measure(), listens);
    window.addEventListener('pointermove', onPointerMove, listens);
    window.addEventListener('pointerdown', onPointerDown, listens);
    window.addEventListener('pointerup', onPointerUp, listens);
    window.addEventListener('pointercancel', onPointerUp, listens);
    root.addEventListener('pointerleave', onPointerLeave, listens);
    document.addEventListener('visibilitychange', onVisibility, listens);
    let live = true;
    void document.fonts?.ready.then(() => {
      if (!live) return;
      measure(true);
      remeasureLoader();
    });

    return () => {
      live = false;
      wakeRef.current = undefined;
      standPointer.current = null;
      forgetLooks();
      registration.dispose();
      loop.dispose();
      schedulerRef.current = null;
      cancelAssets?.();
      releaseScroll();
      listening.abort();
      pointerCursor.dispose();
      delete root.dataset.experience;
    };
  }, [initialPosition, initialRow, invalidate, pile, reduced, schedulerRef, wakeRef]);

  // What the film would otherwise work out on the first frame of a section (the matching's search, the reel's wave, the
  // portrait's letters) is worked out once the hero has played in and the page is idle, so reaching the section drops
  // no frame.
  useEffect(() => {
    if (showLoader) return;
    const early = !savesData();
    // Where no loader has seen to it.
    if (early) bridge.current?.prepare(geometry.current);
    return whenIdle(
      [
        ...(process.current?.prepare() ?? []),
        ...(early ? [() => space.current?.fetch()] : []),
        () => skills.current?.prepare(),
        ...(footerRef.current?.prepare() ?? [])
      ],
      HERO_INTRO_MS,
      { calm: true }
    );
  }, [showLoader]);

  // The picture that was clicked becomes the way in: it grows over the film, and the project's page is behind it.
  const openProject = (slug: string, row?: number, shown?: HTMLImageElement | null, from?: Element | null) => {
    const navigate = () => onOpenProject(slug, row);
    const project = getProjectSummaryBySlug(slug);
    if (reducedMotion || !project) {
      navigate();
      return;
    }
    void preloadPortfolioRoute(`/projects/${slug}`);
    void import('@/components/motion/motion-layer');
    const picture = from ? { frame: from } : shown ? { frame: shown, image: shown } : reel.current?.picture(row ?? -1);
    void flyToProject({
      project,
      picture,
      name: row === undefined ? null : reel.current?.title(row),
      navigate
    });
  };
  const glide: ScrollBehavior = reducedMotion ? 'auto' : 'smooth';

  return (
    <div data-experience="cinematic" className="cin-home" data-entrance={entrance || undefined}>
      {!showLoader && <SkipLinks onSkip={(chapter) => goTo(chapter, true)} />}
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
        <div ref={stage} className="cin-home-stage" style={{ transform: initialGeometry.transform }}>
          <Process
            ref={process}
            invalidate={invalidate}
            onLayers={() => seek(LAYERS_T, glide)}
            onSelectFindafew={() => openProject('findafew', undefined, null, stage.current?.querySelector('.proc-pUI'))}
          />
          <div aria-owns={READ_AFTER_BUILD} />
          <Reel ref={reel} onSeek={(t) => seek(t, glide)} onOpenProject={openProject} invalidate={invalidate} />
          <Hero
            ref={hero}
            onJump={goTo}
            covered={(x, y, target) => cards.current?.opens(x, y, target) ?? false}
            onSpelled={() => cards.current?.gather()}
            onStand={(host) => standPointer.current?.(host)}
            invalidate={invalidate}
          />
          <Footer
            ref={footerRef}
            onSeek={(t, section) => (section ? jumpTo(t, sectionFocus[section]) : jumpScroll(t))}
            onPlay={(layer) => {
              jumpScroll(LAYERS_T);
              process.current?.play(layer, true);
            }}
            onPortraitLock={(locked) => skills.current?.setPortraitLocked(locked)}
            onPortraitBurst={() => {
              if (reduced.current || burst.current !== null) return;
              burst.current = performance.now();
              findSecret('face');
              invalidate();
            }}
            onLeave={onLeave}
          />
        </div>
        <Bridge
          ref={bridge}
          onOpenProject={(slug, image) => openProject(slug, undefined, image)}
          invalidate={invalidate}
        />
        <p id={READING_IDS.bridge} className="cin-sr">
          {bridgeLines.join(' ')}
        </p>
        <Skills ref={skills} onSeek={(t) => seek(t, 'auto')} invalidate={invalidate} />
        <ChapterNav
          ref={chaptersRef}
          onPlay={(layer) => {
            seek(LAYERS_T, glide);
            process.current?.play(layer);
          }}
          onJump={goTo}
        />
      </div>
      <div className="cin-home-film" aria-hidden="true">
        <div className="cin-home-grain" style={{ backgroundImage: `url(${cinematicImages.grain.src})` }} />
      </div>
      <div ref={dot} className="cin-cursor-dot" aria-hidden="true" />
      <div ref={ring} className="cin-cursor-ring" aria-hidden="true" />
      <SkillsSummary />
      {showLoader && (
        <Loader
          ref={loader}
          destination={handoff.destination}
          onOpen={(row, now) => handoff.open(row, now)}
          onLand={(landed, now) => handoff.land(landed, now)}
          onSettle={() => handoff.settle()}
        />
      )}
    </div>
  );
}
