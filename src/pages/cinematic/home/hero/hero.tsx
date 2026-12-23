import './hero.css';

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { RollText } from '@/components/motion/roll-text';
import { hero } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeSegment,
  lerp,
  segmentProgress,
  smoothstep
} from '@/lib/cinematic/easing';
import { HOME_TIMELINE } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { style } from '../frame-dom';
import { WINDOW_HEIGHT, WINDOW_LEFT, WINDOW_TOP, WINDOW_WIDTH } from '../process/geometry';
import { READING_IDS } from '../reading-order';

export interface HeroIntro {
  /** null holds the intro, while a negative time shows it settled. */
  readonly startedAt: number | null;
  /** The loader hands off the real mark and portrait together, ahead of the lettering. */
  readonly handedAt?: number;
}

export interface HeroHandle {
  /** Returns whether the card's light is still changing and needs another frame. */
  paint(frame: HomeFrame<unknown>, intro: HeroIntro): boolean;
  /** Read only after the scene commits, including after the display font loads. */
  measure(): { portrait: DOMRect; mark: DOMRect } | null;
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
const LETTER_LEFT = 24;
/** The name's width at its base size; it widens with the window, as in hero.css. */
const NAME_WIDTH = 1392;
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

function letterPositions(letters: readonly HTMLElement[]) {
  return letters.map((letter) => LETTER_LEFT + letter.offsetLeft + letter.offsetWidth / 2);
}

export const Hero = forwardRef<HeroHandle, { onProjects: (keyboard: boolean) => void }>(function Hero(
  { onProjects },
  ref
) {
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const elements = useRef<HeroElements | null>(null);
  const letterCenters = useRef<number[]>([]);
  const snapshot = useRef({ ...CARD_START, opacity: 1 });
  const layered = useRef(false);
  const light = useRef({ value: 0, at: 0 });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const name = el.querySelector<HTMLElement>('.cin-hero-name');
    const photo = el.querySelector<HTMLElement>('.cin-hero-photo');
    const figure = el.querySelector<HTMLImageElement>('.cin-hero-figure');
    const shade = el.querySelector<HTMLElement>('.cin-hero-shade');
    const photoClip = el.querySelector<HTMLElement>('.cin-hero-photo-clip');
    const grid = el.querySelector<HTMLElement>('.cin-hero-grid');
    if (!name || !photo || !figure || !shade || !photoClip || !grid) return;
    const letters = Array.from(name.querySelectorAll<HTMLElement>('.cin-hero-letter'));
    const copy = name.querySelector<HTMLElement>('.selection-copy');
    const bits = Array.from(el.querySelectorAll<HTMLElement>('[data-hero-bit]'));
    const edges = Array.from(el.querySelectorAll<HTMLElement>('.cin-hero-edge'));
    elements.current = { name, letters, copy, bits, photo, figure, shade, photoClip, grid, edges };
    letterCenters.current = letterPositions(letters);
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
        if (!elements.current || !card.current || !mark.current) return null;
        letterCenters.current = letterPositions(elements.current.letters);
        return { portrait: card.current.getBoundingClientRect(), mark: mark.current.getBoundingClientRect() };
      },
      cardSnapshot() {
        return snapshot.current;
      },
      paint(frame, intro) {
        const nodes = elements.current;
        const portrait = card.current;
        if (!nodes || !portrait) return false;
        const { t, now, pointer, reducedMotion, geometry } = frame;
        const nameScale = 1 + (2 * geometry.bleed) / NAME_WIDTH;
        const enter = (delay: number, duration: number) => {
          if (reducedMotion || (intro.startedAt !== null && intro.startedAt < 0)) return 1;
          if (intro.startedAt === null) return 0;
          return easeOutCubic(clamp((now - intro.startedAt - delay) / duration));
        };
        const up = segmentProgress(t, ...HOME_TIMELINE.nameUp);
        const hover = !reducedMotion && pointer.on ? 1 - segmentProgress(t, 0, 0.12) : 0;
        nodes.letters.forEach((letter, i) => {
          const center = 720 + ((letterCenters.current[i] ?? 720) - 720) * nameScale;
          const dx = (pointer.stage.x - center) / 150;
          const lift = hover * -8 * Math.exp(-(dx ** 2)) * (pointer.stage.y < 360 ? 1 : 0.45);
          style(
            letter,
            'transform',
            `translateY(${(-112 * easeInOutCubic(clamp(up * 2.2 - i * 0.07)) + lift + (1 - enter(i * 42, 820)) * 112).toFixed(2)}%)`
          );
        });
        style(nodes.name, 'opacity', up < 1 ? '1' : '0');
        if (nodes.copy) {
          const atRest = up <= 0 && enter((nodes.letters.length - 1) * 42, 820) >= 1;
          style(nodes.copy, 'visibility', atRest ? 'visible' : 'hidden');
        }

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
        const near = Math.hypot(pointer.stage.x - CARD_CENTER.x, pointer.stage.y - CARD_CENTER.y);
        const wanted =
          layered.current && !reducedMotion && pointer.on && photoShown > 0
            ? hover * enter(600, 900) * (1 - smoothstep(clamp((near - LIGHT_NEAR) / (LIGHT_FAR - LIGHT_NEAR))))
            : 0;
        const lit = light.current;
        const seconds = lit.at ? Math.min(0.05, Math.max(0, (now - lit.at) / 1000)) : 0;
        lit.at = now;
        lit.value += (wanted - lit.value) * (1 - Math.exp(-seconds * LIGHT_RATE));
        if (Math.abs(wanted - lit.value) < 0.002) lit.value = wanted;
        style(nodes.shade, 'opacity', (lit.value * SHADE).toFixed(3));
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
        return lit.value !== wanted;
      }
    }),
    []
  );

  return (
    <section id={READING_IDS.hero} className="cin-hero" ref={root} aria-label="Introduction">
      <h1 className="cin-hero-name" aria-label={hero.name}>
        {hero.name
          .toUpperCase()
          .split('')
          .map((letter, i) => (
            <span className="cin-hero-letter" data-piece={letter} aria-hidden="true" key={i} />
          ))}
        <span className="selection-copy" aria-hidden="true">
          {hero.name.toUpperCase()}
        </span>
      </h1>
      <div className="cin-hero-meta" data-hero-bit>
        <div className="cin-hero-role">{hero.role}</div>
        <nav className="cin-hero-nav" aria-label="Primary navigation">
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
