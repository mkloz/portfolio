import './hero.css';

import { forwardRef, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { type GlassBox, outlineShape } from '@/components/motion/cursor';
import { CAPITAL, outlineLetter, outlineRun } from '@/components/motion/letter-outline';
import { RollText } from '@/components/motion/roll-text';
import { RainButton } from '@/components/secrets/rain-button';
import { footer, hero } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import {
  clamp,
  dampingFactor,
  easeInOutCubic,
  easeOutCubic,
  easeSegment,
  lerp,
  segmentProgress,
  smoothstep
} from '@/lib/cinematic/easing';
import { HOME_TIMELINE } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';
import { hintWanted, learnHint } from '@/lib/hints';
import { findSecret } from '@/lib/secrets';

import { style } from '../frame-dom';
import { WINDOW_HEIGHT, WINDOW_LEFT, WINDOW_TOP, WINDOW_WIDTH } from '../process/geometry';
import { READING_IDS } from '../reading-order';
import { NAME_BOX, NAME_SIZE, type NameLetter } from './name-box';
import { createNameKeys, letterTyped, PAUSE_MS } from './name-keys';
import { createTypedGlass, type TypedGlass } from './typed-glass';

export interface HeroIntro {
  /** null holds the intro, while a negative time shows it settled. */
  readonly startedAt: number | null;
  /** The loader hands off the real mark and portrait together, ahead of the lettering. */
  readonly handedAt?: number;
}

export interface HeroHandle {
  /** `covered` while a card lies between the pointer and the letters. Returns whether anything here is still moving and
   * needs another frame. */
  paint(frame: HomeFrame, intro: HeroIntro, covered?: boolean): boolean;
  /** Read only after the scene commits, including after the display font loads. */
  measure(): { portrait: DOMRect; mark: DOMRect } | null;
  /** The letter of the name under the pointer, for its glass. */
  outline(): GlassBox | null;
  /** Unprojected stage coordinates of the portrait window for adjacent scene rendering. */
  cardSnapshot(): { x: number; y: number; width: number; height: number; opacity: number };
}

interface HeroElements {
  readonly name: HTMLElement;
  readonly letters: readonly HTMLElement[];
  /** The name whole and unseen over its letters, for selecting; it shows only while the letters are at rest. */
  readonly copy: HTMLElement | null;
  readonly bits: readonly HTMLElement[];
  readonly photo: HTMLElement;
  readonly figure: HTMLImageElement;
  readonly shade: HTMLElement;
  readonly photoClip: HTMLElement;
  readonly grid: HTMLElement;
  readonly edges: readonly HTMLElement[];
}

const CARD_START = { x: 672, y: 758, width: 96, height: 118 };
/** The build's window, which the card opens into, as large as the stage draws it. */
const cardEnd = (grow: number) => ({
  x: 720 - (720 - WINDOW_LEFT) * grow,
  y: 450 - (450 - WINDOW_TOP) * grow,
  width: WINDOW_WIDTH * grow,
  height: WINDOW_HEIGHT * grow
});
const NAME = hero.name.toUpperCase();
/** Where a capital of the name begins in its line, as a share of the size of the type, and the room between it and the
 * glass round it. */
const LETTER_TOP = 0.063;
const LETTER_ROOM = 8;
/** The same for letters that are typed. */
const RUN_ROOM = 10;
const NAME_FACE = "'Cinematic Anton'";
/** How far a pressed letter goes down. */
const KEY_DIP = 11;
/** How quickly the letters let the pointer go when a card comes between, and take it up again, per second. */
const COVER_RATE = 12;
/** The keys play up to this logical time, while the name is still whole. */
const KEYS_UNTIL = 0.12;
/** A press that moves this far is a selection, and lets the letter go. */
const PRESS_SLIP = 6;
/** Seconds the name stands still before its letters show that they are keys, and the time from one to the next. */
const NOD_AFTER = 3;
const NOD_MS = 65;
const WINDOW_EDGES = ['top', 'bottom', 'left', 'right'] as const;
// Where the figure sits in the photo, in the photo's pixels.
const FIGURE = { x: 492, y: 252 };
/** Where the photo sits in the card when the card crops it top to bottom: 0 keeps the top, 1 the foot. */
const PHOTO_ANCHOR_Y = 0.9;
/** The card's centre at rest, and how near the pointer must come for the wall to fall into shadow. */
const CARD_CENTER = { x: 720, y: 817 };
const LIGHT_NEAR = 130;
const LIGHT_FAR = 330;
/** How dark the wall goes, and how quickly the light follows, per second. */
const SHADE = 0.62;
const LIGHT_RATE = 5;

// Match the browser's layout precision before snapping the untransformed image paint box.
const layoutCoordinate = (value: number) => Math.floor(value * 64) / 64;

function nameLetters(letters: readonly HTMLElement[]): NameLetter[] {
  return letters.map((letter, i) => ({ letter: NAME[i], left: letter.offsetLeft, width: letter.offsetWidth }));
}

interface HeroProps {
  onProjects: (keyboard: boolean) => void;
  /** Whether something lies over the letters at a point of the window. */
  covered: (x: number, y: number, target: Element | null) => boolean;
  /** The first or the last name was spelled on the letters. */
  onSpelled: () => void;
  invalidate: () => void;
}

export const Hero = forwardRef<HeroHandle, HeroProps>(function Hero(
  { onProjects, covered: coveredAt, onSpelled, invalidate },
  ref
) {
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const elements = useRef<HeroElements | null>(null);
  const snapshot = useRef({ ...CARD_START, opacity: 1 });
  const layered = useRef(false);
  const light = useRef({ value: 0, at: 0 });
  const [keys] = useState(() => createNameKeys(NAME));
  /** Whether the letters are in place and answer as keys. */
  const playable = useRef(false);
  /** The same list until the name is laid out differently. */
  const places = useRef<readonly NameLetter[]>([]);
  const outline = useRef<ReturnType<HeroHandle['outline']>>(null);
  const typedGlass = useRef<TypedGlass | null>(null);
  /** How much the letters answer the pointer: less as a card comes between. */
  const uncovered = useRef(1);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const heading = el.querySelector<HTMLElement>('.cin-hero-name');
    const photo = el.querySelector<HTMLElement>('.cin-hero-photo');
    const figure = el.querySelector<HTMLImageElement>('.cin-hero-figure');
    const shade = el.querySelector<HTMLElement>('.cin-hero-shade');
    const photoClip = el.querySelector<HTMLElement>('.cin-hero-photo-clip');
    const grid = el.querySelector<HTMLElement>('.cin-hero-grid');
    if (!heading || !photo || !figure || !shade || !photoClip || !grid) return;
    const letters = Array.from(heading.querySelectorAll<HTMLElement>('.cin-hero-letter'));
    const copy = heading.querySelector<HTMLElement>('.selection-copy');
    const bits = Array.from(el.querySelectorAll<HTMLElement>('[data-hero-bit]'));
    const edges = Array.from(el.querySelectorAll<HTMLElement>('.cin-hero-edge'));
    elements.current = { name: heading, letters, copy, bits, photo, figure, shade, photoClip, grid, edges };
    places.current = nameLetters(letters);
    // The figure lies exactly over the photo; the wall can only darken once it has arrived.
    let live = true;
    figure.decode().then(
      () => {
        if (!live) return;
        layered.current = true;
        card.current?.classList.add('is-layered');
      },
      () => undefined
    );
    return () => {
      live = false;
      elements.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      measure() {
        if (!root.current || !elements.current || !card.current || !mark.current) return null;
        places.current = nameLetters(elements.current.letters);
        return { portrait: card.current.getBoundingClientRect(), mark: mark.current.getBoundingClientRect() };
      },
      outline: () => outline.current,
      cardSnapshot() {
        return snapshot.current;
      },
      paint(frame, intro, covered = false) {
        const nodes = elements.current;
        const portrait = card.current;
        if (!nodes || !portrait) return false;
        const { t, now, pointer, reducedMotion, geometry } = frame;
        const nameScale = 1 + (2 * geometry.bleed) / NAME_BOX.width;
        const enter = (delay: number, duration: number) => {
          if (reducedMotion || (intro.startedAt !== null && intro.startedAt < 0)) return 1;
          if (intro.startedAt === null) return 0;
          return easeOutCubic(clamp((now - intro.startedAt - delay) / duration));
        };
        const up = segmentProgress(t, ...HOME_TIMELINE.nameUp);
        const hover = !reducedMotion && pointer.on ? 1 - segmentProgress(t, 0, 0.12) : 0;
        const keysMoving = keys.step(now, frame.dt, reducedMotion);
        let glassMoving = false;
        const free = covered ? 0 : 1;
        uncovered.current += (free - uncovered.current) * dampingFactor(frame.dt, COVER_RATE);
        if (Math.abs(free - uncovered.current) < 0.004) uncovered.current = free;
        outline.current = null;
        const run = playable.current ? keys.run(now) : null;
        const answers = playable.current && !run && !reducedMotion && pointer.on && uncovered.current > 0.5;
        nodes.letters.forEach((letter, i) => {
          const place = places.current[i];
          const center = 720 + (NAME_BOX.left + place.left + place.width / 2 - 720) * nameScale;
          const dx = (pointer.stage.x - center) / 150;
          const lift = hover * uncovered.current * -8 * Math.exp(-(dx ** 2)) * (pointer.stage.y < 360 ? 1 : 0.45);
          const dip = (keys.down(i) * KEY_DIP * 100) / NAME_SIZE;
          const shift = -112 * easeInOutCubic(clamp(up * 2.2 - i * 0.07)) + lift + dip + (1 - enter(i * 42, 820)) * 112;
          style(letter, 'transform', `translateY(${shift.toFixed(2)}%)`);
          const wide = (place.width / 2) * nameScale + LETTER_ROOM;
          if (!answers || !place.letter.trim() || Math.abs(pointer.stage.x - center) > wide) return;
          const top = NAME_BOX.top + (LETTER_TOP + shift / 100) * NAME_SIZE * nameScale - LETTER_ROOM;
          const height = CAPITAL * NAME_SIZE * nameScale + 2 * LETTER_ROOM;
          if (pointer.stage.y < top || pointer.stage.y > top + height) return;
          const { scale, clientRect } = geometry;
          const [across, high] = [place.width * nameScale * scale, CAPITAL * NAME_SIZE * nameScale * scale];
          const line = outlineLetter(place.letter, NAME_FACE, across, high, LETTER_ROOM);
          if (!line) return;
          const [x, y] = [center - wide + LETTER_ROOM, top + LETTER_ROOM];
          const at = [clientRect.left + x * scale, clientRect.top + y * scale] as const;
          outline.current = outlineShape(line, ...at, 'panel', LETTER_ROOM);
        });
        if (run) typedGlass.current ??= createTypedGlass();
        if (typedGlass.current) {
          const { scale, clientRect } = geometry;
          const across = (at: number) => clientRect.left + (720 + (NAME_BOX.left + at - 720) * nameScale) * scale;
          const wide = nameScale * scale;
          const typed = run ? places.current.slice(run.from, run.to + 1).filter(({ letter }) => letter !== ' ') : [];
          const line =
            typed.length > 0 &&
            outlineRun(
              typed.map(({ letter, left }) => [letter, (left - typed[0].left) * wide]),
              NAME_FACE,
              CAPITAL * NAME_SIZE * wide,
              RUN_ROOM * scale
            );
          if (line) {
            const top = clientRect.top + (NAME_BOX.top + LETTER_TOP * NAME_SIZE * nameScale) * scale;
            typedGlass.current.close(line, {
              x: across(typed[0].left) + line.left + line.width / 2,
              y: top + line.top + line.height / 2
            });
          } else typedGlass.current.close(null);
          if (typedGlass.current.step(frame.dt, reducedMotion)) glassMoving = true;
        }
        style(nodes.name, 'opacity', up < 1 ? '1' : '0');
        const atRest = up <= 0 && enter((nodes.letters.length - 1) * 42, 820) >= 1;
        if (nodes.copy) style(nodes.copy, 'visibility', atRest ? 'visible' : 'hidden');
        playable.current = atRest && t < KEYS_UNTIL && intro.startedAt !== null;
        style(nodes.name, 'pointerEvents', playable.current ? 'auto' : 'none');

        const bio = 1 - easeSegment(t, HOME_TIMELINE.bioOut);
        const handed = intro.handedAt === undefined || now >= intro.handedAt || reducedMotion ? 1 : 0;
        nodes.bits.forEach((bit, index) => {
          const isMark = index === 1;
          const own = isMark && intro.handedAt !== undefined;
          const progress = own ? handed : enter(420 + index * 110, 760);
          const px = isMark ? -pointer.smoothed.x * 9 * hover : 0;
          const py = -16 * (1 - bio) + (isMark ? -pointer.smoothed.y * 5 * hover : 0) + (own ? 0 : (1 - progress) * 22);
          const opacity = Math.round(bio * progress * 1000) / 1000;
          style(bit, 'opacity', String(opacity));
          style(bit, 'transform', `translate(${px.toFixed(2)}px,${py.toFixed(2)}px)`);
          if (index === 0) {
            const inert = opacity <= 0.002;
            if (bit.inert !== inert) bit.inert = inert;
          }
        });

        const morph = smoothstep(segmentProgress(t, ...HOME_TIMELINE.morph));
        // Match the source layout's tenth-pixel card rounding before applying the intro. The card stays still under
        // the pointer; only the name and the mark answer it.
        const end = cardEnd(geometry.grow);
        const width = Number(lerp(CARD_START.width, end.width, morph).toFixed(1));
        const height = Number(lerp(CARD_START.height, end.height, morph).toFixed(1));
        const x = Number(lerp(CARD_START.x, end.x, morph).toFixed(1));
        const y = Number(lerp(CARD_START.y, end.y, morph).toFixed(1));
        const entry = intro.handedAt === undefined ? enter(560, 900) : 1;
        const opacity =
          (1 - smoothstep(segmentProgress(t, ...HOME_TIMELINE.portraitOut))) *
          (intro.handedAt === undefined ? entry : handed);
        snapshot.current = { x, y, width, height, opacity };
        style(
          portrait,
          'transform',
          `translate(${x + width / 2}px,${y + height / 2 + Number(((1 - entry) * 34).toFixed(1))}px) scale(${(0.9 + 0.1 * entry).toFixed(3)}) translate(${-width / 2}px,${-height / 2}px) scale(${width / CARD_START.width},${height / CARD_START.height})`
        );
        style(portrait, 'opacity', String(Math.round(opacity * 1000) / 1000));

        // Fit the intrinsic photo inside the border, then snap its painted box the
        // way the prototype's object-fit image does before the stage is scaled.
        const snap = morph > 0;
        const clipX = (snap ? layoutCoordinate(x) : x) + 1;
        const clipY = (snap ? layoutCoordinate(y) : y) + 1;
        const iw = (snap ? layoutCoordinate(width) : width) - 2;
        const ih = (snap ? layoutCoordinate(height) : height) - 2;
        const asset = cinematicImages.heroPortrait;
        const cover = Math.max(iw / asset.width, ih / asset.height);
        const paintedX = clipX + (iw - asset.width * cover) / 2;
        // Anchored low: he sits near the photo's foot, so the open card trims the sky, not his feet.
        const paintedY = clipY + (ih - asset.height * cover) * PHOTO_ANCHOR_Y;
        const left = snap ? Math.round(paintedX) : paintedX;
        const top = snap ? Math.round(paintedY) : paintedY;
        const right = snap ? Math.round(paintedX + asset.width * cover) : paintedX + asset.width * cover;
        const bottom = snap ? Math.round(paintedY + asset.height * cover) : paintedY + asset.height * cover;
        style(
          nodes.photoClip,
          'transform',
          `translate(${((clipX - x) * CARD_START.width) / width}px,${((clipY - y) * CARD_START.height) / height}px) scale(${iw / width},${ih / height})`
        );
        const px = ((left - clipX) * CARD_START.width) / iw;
        const py = ((top - clipY) * CARD_START.height) / ih;
        const sx = ((right - left) * CARD_START.width) / (asset.width * iw);
        const sy = ((bottom - top) * CARD_START.height) / (asset.height * ih);
        style(nodes.photo, 'transform', `translate(${px}px,${py}px) scale(${sx},${sy})`);
        const photoShown = Math.round((1 - easeSegment(t, HOME_TIMELINE.photoOut)) * 1000) / 1000;
        style(nodes.photo, 'opacity', String(photoShown));
        // Near the pointer the wall behind him falls into shadow while he stays lit, as if a stage light found him;
        // away from it, the room comes back. It answers how near the pointer is, not where it moves.
        const fromCard = Math.hypot(pointer.stage.x - CARD_CENTER.x, pointer.stage.y - CARD_CENTER.y);
        const wanted =
          layered.current && !reducedMotion && pointer.on && photoShown > 0
            ? hover * enter(600, 900) * (1 - smoothstep(clamp((fromCard - LIGHT_NEAR) / (LIGHT_FAR - LIGHT_NEAR))))
            : 0;
        const shade = light.current;
        const seconds = shade.at ? Math.min(0.05, Math.max(0, (now - shade.at) / 1000)) : 0;
        shade.at = now;
        shade.value += (wanted - shade.value) * (1 - Math.exp(-seconds * LIGHT_RATE));
        if (Math.abs(wanted - shade.value) < 0.002) shade.value = wanted;
        style(nodes.shade, 'opacity', (shade.value * SHADE).toFixed(3));
        const edgeOpacity = (0.11 * segmentProgress(t, 0.5, 0.9)).toFixed(3);
        nodes.edges.forEach((edge, i) => {
          style(edge, 'opacity', edgeOpacity);
          if (edgeOpacity !== '0.000') {
            style(
              edge,
              'transform',
              i < 2 ? `scaleY(${CARD_START.height / height})` : `scaleX(${CARD_START.width / width})`
            );
          }
        });
        // Counter-scale the grid so its 24px pitch remains steady while the window grows.
        style(nodes.grid, 'transform', `scale(${CARD_START.width / width},${CARD_START.height / height})`);
        return shade.value !== wanted || uncovered.current !== free || keysMoving || glassMoving;
      }
    }),
    [keys]
  );

  const spelled = useEffectEvent(onSpelled);
  const isCovered = useEffectEvent(coveredAt);
  // The letters answer the keyboard anywhere on the hero, and the mouse where they are. Nothing is prevented: every key
  // still does what it does for the browser, and the name can still be selected.
  useEffect(() => {
    const typing = new Map<string, number>();
    let pressed: { index: number; x: number; y: number } | null = null;
    let forgets = 0;
    const play = (index: number, onKeyboard = false) => {
      if (keys.press(index, performance.now(), onKeyboard)) {
        spelled();
        findSecret('name');
      }
      invalidate();
      // What was typed is let go after a pause, which takes a frame.
      window.clearTimeout(forgets);
      forgets = window.setTimeout(invalidate, PAUSE_MS + 20);
    };
    const letGo = (index?: number) => {
      keys.release(index);
      invalidate();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const letter = playable.current ? letterTyped(event) : null;
      if (!letter) return;
      const index = keys.find(letter, performance.now());
      if (index < 0) return invalidate();
      typing.set(event.code, index);
      play(index, true);
      if (keys.learned()) learnHint('name');
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const index = typing.get(event.code);
      if (index === undefined) return;
      typing.delete(event.code);
      letGo(index);
    };
    const onPointerDown = (event: PointerEvent) => {
      const heading = elements.current?.name;
      const target = event.target as Element;
      if (event.button !== 0 || !playable.current || !heading?.contains(target)) return;
      if (isCovered(event.clientX, event.clientY, target)) return;
      const box = heading.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * NAME_BOX.width;
      const index = places.current.findIndex(({ left, width }) => x >= left && x < left + width);
      if (index < 0 || NAME[index] === ' ') return;
      pressed = { index, x: event.clientX, y: event.clientY };
      play(index);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > PRESS_SLIP) onPointerUp();
    };
    const onPointerUp = () => {
      if (pressed) letGo(pressed.index);
      pressed = null;
    };
    const onBlur = () => {
      typing.clear();
      pressed = null;
      letGo();
    };
    // Left alone for a moment, the letters go down one after another, once, as if someone ran a hand along them.
    let resting = 0;
    let nods: number[] = [];
    const watch = window.setInterval(() => {
      resting = playable.current && !document.hidden ? resting + 1 : 0;
      if (resting < NOD_AFTER) return;
      window.clearInterval(watch);
      if (!hintWanted('name') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      nods = Array.from(NAME, (_, i) =>
        window.setTimeout(() => {
          if (!playable.current) return;
          keys.nod(i, performance.now());
          invalidate();
        }, i * NOD_MS)
      );
    }, 1000);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('blur', onBlur);
    return () => {
      window.clearInterval(watch);
      window.clearTimeout(forgets);
      typedGlass.current?.dispose();
      typedGlass.current = null;
      nods.forEach(window.clearTimeout);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [invalidate, keys]);

  return (
    <section id={READING_IDS.hero} className="cin-hero" ref={root} aria-label="Introduction">
      <h1
        className="cin-hero-name"
        aria-label={hero.name}
        data-hover
        data-hint="Type my name"
        data-hint-key="name"
        data-secret="name">
        {Array.from(NAME, (letter, i) => (
          <span className="cin-hero-letter" data-piece={letter} aria-hidden="true" key={i} />
        ))}
        <span className="selection-copy" aria-hidden="true">
          {NAME}
        </span>
      </h1>
      <div className="cin-hero-meta" data-hero-bit>
        <div className="cin-hero-role">
          {hero.role.replace(footer.location, '')}
          <RainButton city={footer.location} />
        </div>
        <nav className="cin-hero-nav" aria-label="Primary navigation" data-links>
          {hero.navigation.map(([label, href, scene]) => {
            const opensNewTab = label === 'GitHub';
            return (
              <a
                key={label}
                aria-label={label + ' ↗'}
                href={scene ? '#projects' : href}
                target={opensNewTab ? '_blank' : undefined}
                rel={opensNewTab ? 'noopener' : undefined}
                onClick={
                  scene
                    ? (event) => {
                        if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                        event.preventDefault();
                        onProjects(event.detail === 0);
                      }
                    : undefined
                }>
                <RollText text={label + ' ↗'} hover />
              </a>
            );
          })}
          <ExperienceSwitch className="cin-switch" />
        </nav>
      </div>
      <div className="cin-hero-mark" data-hero-bit aria-hidden="true">
        <span ref={mark}>MK</span>
      </div>
      <div className="cin-hero-side cin-hero-left" data-hero-bit>
        <span>{hero.introduction[0]}</span>
        <b>{hero.introduction[1]}</b>
      </div>
      <div className="cin-hero-side cin-hero-right" data-hero-bit>
        <span>{hero.introduction[2]}</span>
        <b>{hero.introduction[3]}</b>
      </div>
      <div className="cin-hero-card" ref={card} aria-hidden="true">
        <div className="cin-hero-grid" />
        <div className="cin-hero-photo-clip">
          <div className="cin-hero-photo">
            <img
              className="cin-hero-flat"
              src={cinematicImages.heroPortrait.src}
              width={cinematicImages.heroPortrait.width}
              height={cinematicImages.heroPortrait.height}
              alt=""
            />
            <div className="cin-hero-shade" />
            <img
              className="cin-hero-figure"
              src={cinematicImages.heroFigure.src}
              width={cinematicImages.heroFigure.width}
              height={cinematicImages.heroFigure.height}
              style={{ left: FIGURE.x, top: FIGURE.y }}
              decoding="async"
              alt=""
            />
          </div>
        </div>
        {WINDOW_EDGES.map((edge) => (
          <div key={edge} className="cin-hero-edge" data-edge={edge} />
        ))}
      </div>
    </section>
  );
});
