import './hero.css';

import { forwardRef, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { type GlassBox, outlineShape } from '@/components/glass/glass-box';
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
  segmentProgress,
  smoothstep
} from '@/lib/cinematic/easing';
import { HOME_TIMELINE } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';
import { learnHint } from '@/lib/hints';
import { letterTyped } from '@/lib/letter-typed';
import { reducedMotion } from '@/lib/media';
import { isKeyboardClick, isPlainClick } from '@/lib/plain-click';
import { findSecret, foundSecrets } from '@/lib/secrets';

import type { Chapter } from '../chapters';
import { opacity, setInert, style } from '../frame-dom';
import { READING_IDS } from '../reading-order';
import type { LetterHome, LooseLetters } from './loose-letters';
import { CAPITAL_AT, NAME_BOX, NAME_SIZE, type NameLetter } from './name-box';
import { createNameKeys, PAUSE_MS } from './name-keys';
import { PhotoViewer } from './photo-viewer';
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
}

interface HeroElements {
  readonly name: HTMLElement;
  readonly letters: readonly HTMLElement[];
  /** The name whole and unseen over its letters, for selecting; it shows only while the letters are at rest. */
  readonly copy: HTMLElement | null;
  readonly bits: readonly HTMLElement[];
  readonly figure: HTMLImageElement;
  readonly shade: HTMLElement;
}

const NAME = hero.name.toUpperCase();
/** The room between a letter and the glass round it. */
const LETTER_ROOM = 8;
/** The same for letters that are typed. */
const RUN_ROOM = 10;
const NAME_FACE = "'Cinematic Anton'";
/** How far a pressed letter goes down. */
const KEY_DIP = 11;
/** How quickly the letters let the pointer go when a card comes between, and take it up again, per second. */
const COVER_RATE = 12;
/** The keys play up to this time, while the name is still whole. */
const KEYS_UNTIL = 0.12;
/** Seconds the name stands still before a hand runs along its letters and the last one comes loose, and the time from
 * one letter to the next. */
const NOD_AFTER = 2;
const NOD_MS = 65;
/** The last name, which is a find once it is off the wall whole. */
const LAST_NAME = { from: NAME.indexOf(' ') + 1, to: NAME.length } as const;
// Where the figure sits in the photo, in the photo's pixels.
const FIGURE = { x: 492, y: 252 };
/** The card's centre at rest, and how near the pointer must come for the wall to fall into shadow. */
const CARD_CENTER = { x: 720, y: 805 };
const LIGHT_NEAR = 130;
const LIGHT_FAR = 330;
/** How dark the wall goes, and how quickly the light follows, per second. */
const SHADE = 0.62;
const LIGHT_RATE = 5;

function nameLetters(letters: readonly HTMLElement[]): NameLetter[] {
  return letters.map((letter, i) => ({ letter: NAME[i], left: letter.offsetLeft, width: letter.offsetWidth }));
}

interface HeroProps {
  /** Goes to a section; `keyboard` when the link was pressed from there, so focus can follow into it. */
  onJump: (chapter: Chapter, keyboard: boolean) => void;
  /** Whether something lies over the letters at a point of the window. */
  covered: (x: number, y: number, target: Element | null) => boolean;
  /** The first or the last name was spelled on the letters. */
  onSpelled: () => void;
  /** A dialog is over the page, or none is any more: what draws the pointer goes there. */
  onStand: (host: HTMLElement | null) => void;
  invalidate: () => void;
}

export const Hero = forwardRef<HeroHandle, HeroProps>(function Hero(
  { onJump, covered: coveredAt, onSpelled, onStand, invalidate },
  ref
) {
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLButtonElement>(null);
  const [viewing, setViewing] = useState(false);
  const mark = useRef<HTMLSpanElement>(null);
  const elements = useRef<HeroElements | null>(null);
  const layered = useRef(false);
  /** How far the wall behind him has fallen into shadow. */
  const light = useRef(0);
  const [keys] = useState(() => createNameKeys(NAME));
  /** Whether the letters are in place and answer as keys. */
  const playable = useRef(false);
  /** The name has gone, nothing here moves any more, and all of it is written as it then is. */
  const gone = useRef(false);
  /** The same list until the name is laid out differently. */
  const places = useRef<readonly NameLetter[]>([]);
  const outline = useRef<ReturnType<HeroHandle['outline']>>(null);
  const typedGlass = useRef<TypedGlass | null>(null);
  /** Those that were knocked off the wall, and when each came up in its place again, having fallen out. */
  const loose = useRef<LooseLetters | null>(null);
  const risen = useRef<number[]>([]);
  /** How far each letter is off its line, in hundredths of the type. */
  const shifts = useRef<number[]>([]);
  /** Where a letter of the name stands in the window. */
  const homeOf = useRef<(index: number) => LetterHome | null>(() => null);
  /** How much the letters answer the pointer: less as a card comes between. */
  const uncovered = useRef(1);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const heading = el.querySelector<HTMLElement>('.cin-hero-name');
    const figure = el.querySelector<HTMLImageElement>('.cin-hero-figure');
    const shade = el.querySelector<HTMLElement>('.cin-hero-shade');
    if (!heading || !figure || !shade) return;
    const letters = Array.from(heading.querySelectorAll<HTMLElement>('.cin-hero-letter'));
    const copy = heading.querySelector<HTMLElement>('.selection-copy');
    const bits = Array.from(el.querySelectorAll<HTMLElement>('[data-hero-bit]'));
    elements.current = { name: heading, letters, copy, bits, figure, shade };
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
        loose.current?.clear();
        if (!root.current || !elements.current || !card.current || !mark.current) return null;
        places.current = nameLetters(elements.current.letters);
        gone.current = false;
        return { portrait: card.current.getBoundingClientRect(), mark: mark.current.getBoundingClientRect() };
      },
      outline: () => outline.current,
      paint(frame, intro, covered = false) {
        const nodes = elements.current;
        const portrait = card.current;
        if (!nodes || !portrait) return false;
        const { t, now, pointer, reducedMotion, geometry } = frame;
        const over = t > HOME_TIMELINE.nameUp[1];
        if (over) loose.current?.clear();
        if (over && gone.current) return false;
        const played = playable.current;
        const nameScale = 1 + (2 * geometry.bleed) / NAME_BOX.width;
        const enter = (delay: number, duration: number) => {
          if (reducedMotion || (intro.startedAt !== null && intro.startedAt < 0)) return 1;
          if (intro.startedAt === null) return 0;
          return easeOutCubic(clamp((now - intro.startedAt - delay) / duration));
        };
        const up = segmentProgress(t, ...HOME_TIMELINE.nameUp);
        homeOf.current = (index) => {
          const { letter, left, width } = places.current[index];
          const { scale, clientRect } = geometry;
          const size = NAME_SIZE * nameScale * scale;
          return {
            letter,
            left: clientRect.left + (720 + (NAME_BOX.left + left - 720) * nameScale) * scale,
            // Where it is drawn now: it may have risen to the pointer.
            top: clientRect.top + NAME_BOX.top * scale + (CAPITAL_AT + (shifts.current[index] ?? 0) / 100) * size,
            width: width * nameScale * scale,
            height: CAPITAL * size,
            size
          };
        };
        const { width: windowWidth, height: windowHeight } = geometry.viewport;
        const falling =
          loose.current?.step({ now, dt: frame.dt, width: windowWidth, height: windowHeight, open: up > 0 }) ?? false;
        let rising = false;
        const hover = !reducedMotion && pointer.on ? 1 - segmentProgress(t, 0, 0.12) : 0;
        const keysMoving = keys.step(now, frame.dt, reducedMotion);
        let glassMoving = false;
        const free = covered ? 0 : 1;
        uncovered.current += (free - uncovered.current) * dampingFactor(frame.dt, COVER_RATE);
        if (Math.abs(free - uncovered.current) < 0.004) uncovered.current = free;
        outline.current = null;
        const run = played ? keys.run(now) : null;
        const answers = played && !run && !reducedMotion && pointer.on && uncovered.current > 0.5;
        nodes.letters.forEach((letter, i) => {
          const place = places.current[i];
          const center = 720 + (NAME_BOX.left + place.left + place.width / 2 - 720) * nameScale;
          const dx = (pointer.stage.x - center) / 150;
          const lift = hover * uncovered.current * -8 * Math.exp(-(dx ** 2)) * (pointer.stage.y < 360 ? 1 : 0.45);
          const dip = (keys.down(i) * KEY_DIP * 100) / NAME_SIZE;
          const again = risen.current[i] ? easeOutCubic(clamp((now - risen.current[i]) / 620)) : 1;
          if (again < 1) rising = true;
          const shift =
            -112 * easeInOutCubic(clamp(up * 2.2 - i * 0.07)) + lift + dip + (1 - enter(i * 42, 820) * again) * 112;
          shifts.current[i] = shift;
          style(letter, 'transform', `translateY(${shift.toFixed(2)}%)`);
          const out = loose.current?.out(i) ?? false;
          style(letter, 'visibility', out ? 'hidden' : 'inherit');
          if (out) return;
          const wide = (place.width / 2) * nameScale + LETTER_ROOM;
          if (!answers || !place.letter.trim() || Math.abs(pointer.stage.x - center) > wide) return;
          const top = NAME_BOX.top + (CAPITAL_AT + shift / 100) * NAME_SIZE * nameScale - LETTER_ROOM;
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
            const top = clientRect.top + (NAME_BOX.top + CAPITAL_AT * NAME_SIZE * nameScale) * scale;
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
          const shown = bio * progress;
          // Hidden outright at the end too: a transparent layer that stops changing can stay drawn in Safari.
          opacity(bit, shown);
          style(bit, 'transform', `translate(${px.toFixed(2)}px,${py.toFixed(2)}px)`);
          if (index === 0) {
            setInert(bit, shown <= 0.002);
          }
        });

        const entry = intro.handedAt === undefined ? enter(560, 900) : 1;
        style(
          portrait,
          'transform',
          `translateY(${((1 - entry) * 34).toFixed(1)}px) scale(${(0.9 + 0.1 * entry).toFixed(3)})`
        );
        const shown = bio * (intro.handedAt === undefined ? entry : handed);
        opacity(portrait, shown);
        setInert(portrait, shown <= 0.5);
        // Near the pointer the wall behind him falls into shadow while he stays lit, as if a stage light found him;
        // away from it, the room comes back. It answers how near the pointer is, not where it moves.
        const fromCard = Math.hypot(pointer.stage.x - CARD_CENTER.x, pointer.stage.y - CARD_CENTER.y);
        const wanted =
          layered.current && !reducedMotion && pointer.on && shown > 0
            ? hover * enter(600, 900) * (1 - smoothstep(clamp((fromCard - LIGHT_NEAR) / (LIGHT_FAR - LIGHT_NEAR))))
            : 0;
        light.current += (wanted - light.current) * dampingFactor(frame.dt, LIGHT_RATE);
        if (Math.abs(wanted - light.current) < 0.002) light.current = wanted;
        style(nodes.shade, 'opacity', (light.current * SHADE).toFixed(3));
        const moving =
          light.current !== wanted || uncovered.current !== free || keysMoving || glassMoving || falling || rising;
        gone.current = over && !moving && !played;
        return moving;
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
    let forgets = 0;
    const play = (index: number) => {
      if (keys.press(index, performance.now(), true)) {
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
      play(index);
      if (keys.learned()) learnHint('name');
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const index = typing.get(event.code);
      if (index === undefined) return;
      typing.delete(event.code);
      letGo(index);
    };
    /** The letter of the name a press falls on. */
    const letterUnder = (event: PointerEvent) => {
      const heading = elements.current?.name;
      const target = event.target as Element;
      if (!playable.current || reducedMotion() || !heading?.contains(target)) return -1;
      if (isCovered(event.clientX, event.clientY, target)) return -1;
      const box = heading.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * NAME_BOX.width;
      const index = places.current.findIndex(({ left, width }) => x >= left && x < left + width);
      return index < 0 || NAME[index] === ' ' || loose.current?.out(index) ? -1 : index;
    };
    const onBlur = () => {
      typing.clear();
      letGo();
    };
    // What the letters fall by comes after the film, which starts without it.
    let live = true;
    const layer = document.createElement('div');
    layer.className = 'cin-loose-letters';
    layer.setAttribute('aria-hidden', 'true');
    // Over the whole window, and not only the stage.
    root.current?.closest('.cin-home-pin')?.append(layer);
    void import('./loose-letters').then(
      ({ createLooseLetters }) => {
        if (!live) return;
        loose.current = createLooseLetters({
          layer,
          home: (index) => homeOf.current(index) as LetterHome,
          under: letterUnder,
          onOff(off) {
            learnHint('drop');
            const last = Array.from({ length: LAST_NAME.to - LAST_NAME.from }, (_, i) => LAST_NAME.from + i);
            if (last.every(off)) findSecret('drop');
          },
          onBack(index, fell) {
            if (fell) risen.current[index] = performance.now();
          },
          invalidate
        });
      },
      () => undefined
    );
    // Left alone for a moment, the letters go down one after another as if someone ran a hand along them, and the last
    // one comes loose; again whenever the visitor is back at them, until the last name has been off the wall.
    let resting = 0;
    let nods: number[] = [];
    const watch = window.setInterval(() => {
      resting = playable.current && loose.current && !document.hidden ? resting + 1 : 0;
      if (resting !== NOD_AFTER || reducedMotion() || foundSecrets().includes('drop')) return;
      const nod = (i: number) => {
        if (!playable.current) return;
        keys.nod(i, performance.now());
        if (i === NAME.length - 1) loose.current?.hang(i);
        invalidate();
      };
      // eslint-disable-next-line @eslint-react/web-api-no-leaked-timeout -- the cleanup clears every one in the list
      nods = Array.from(NAME, (_, i) => window.setTimeout(() => nod(i), i * NOD_MS));
    }, 1000);
    const listening = new AbortController();
    const listens = { passive: true, signal: listening.signal };
    window.addEventListener('keydown', onKeyDown, listens);
    window.addEventListener('keyup', onKeyUp, listens);
    window.addEventListener('blur', onBlur, listens);
    return () => {
      window.clearInterval(watch);
      window.clearTimeout(forgets);
      live = false;
      loose.current?.dispose();
      loose.current = null;
      layer.remove();
      typedGlass.current?.dispose();
      typedGlass.current = null;
      nods.forEach(window.clearTimeout);
      listening.abort();
    };
  }, [invalidate, keys]);

  return (
    <section id={READING_IDS.hero} className="cin-hero" ref={root} aria-label="Introduction">
      <h1
        className="cin-hero-name"
        translate="no"
        aria-label={hero.name}
        data-hover
        data-hint="Knock it off"
        data-hint-key="drop"
        data-secret="drop name">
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
                href={href}
                target={opensNewTab ? '_blank' : undefined}
                rel={opensNewTab ? 'noopener' : undefined}
                onClick={
                  scene
                    ? (event) => {
                        if (!isPlainClick(event)) return;
                        event.preventDefault();
                        onJump(scene, isKeyboardClick(event));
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
      <div className="cin-hero-mark" data-hero-bit aria-hidden="true" translate="no">
        <span ref={mark}>MK</span>
      </div>
      <button
        type="button"
        className="cin-hero-card"
        ref={card}
        aria-label="See the photo large"
        aria-haspopup="dialog"
        data-cursor="Open"
        data-open={viewing || undefined}
        onClick={() => setViewing(true)}>
        <span className="cin-hero-photo">
          <img
            src={cinematicImages.heroPortrait.src}
            width={cinematicImages.heroPortrait.width}
            height={cinematicImages.heroPortrait.height}
            alt=""
          />
          <span className="cin-hero-shade" />
          <img
            className="cin-hero-figure"
            src={cinematicImages.heroFigure.src}
            width={cinematicImages.heroFigure.width}
            height={cinematicImages.heroFigure.height}
            style={{ left: FIGURE.x, top: FIGURE.y }}
            decoding="async"
            alt=""
          />
        </span>
      </button>
      {viewing && (
        <PhotoViewer
          from={() => card.current?.getBoundingClientRect()}
          onStand={onStand}
          onClose={() => setViewing(false)}
        />
      )}
    </section>
  );
});
