import './skills.css';

import type { KeyboardEvent } from 'react';
import { forwardRef, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { type GlassBox, outlineShape } from '@/components/glass/glass-box';
import { traceAhead, traceOutline, within } from '@/components/glass/outline';
import { lookAgain } from '@/components/motion/look-again';
import { skillGroups } from '@/data/cinematic/home-skills';
import { dampingFactor, segmentProgress } from '@/lib/cinematic/easing';
import { driftDemand, type FrameDemand } from '@/lib/cinematic/scheduler';
import { MAX_CANVAS_DPR } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point, StageGeometry } from '@/lib/cinematic/types';
import { findSecret, foundSecrets } from '@/lib/secrets';

import { chapterTime } from '../chapters';
import { whenIdle } from '../dom';
import { setInert, style } from '../frame-dom';
import { READING_IDS } from '../reading-order';
import { ATLAS_FONT_SIZE, createGlyphAtlas, type GlyphAtlas, releaseGlyphAtlas, SKILLS_FONT } from './glyph-atlas';
import { createInk, type Ink } from './ink-gl';
import {
  buildPortraitCache,
  createGatherCache,
  FIRST_LANDS,
  GATHER_COMPLETE,
  type GatherCache,
  makeSilhouette,
  paintFlight,
  paintPortrait,
  photoFormed,
  type PortraitReveal,
  rasterOf,
  rasterSize,
  rehearsePortrait,
  releaseGatherCache,
  releasePortraitCache,
  updatePortraitReveal
} from './portrait-art';
import {
  type Blast,
  BLAST_MS,
  blastFrom,
  DAWNS,
  holeAt,
  isGone,
  paintBlast,
  swellAt,
  type Word,
  wordsOf
} from './portrait-blast';
import { createPortraitLetters, type PortraitLetters, portraitPhoto } from './portrait-letters';
import { type CanvasFit, CLEAR, paintRibbons } from './ribbon-art';
import {
  closeRibbonMenu,
  createRibbonMenu,
  menuHasMotion,
  openRibbonMenu,
  pressRibbon,
  resetRibbonMenu,
  ribbonAtCenter,
  ribbonControlsActive,
  type Sheet,
  sheetShown,
  sheetTop,
  sheetUnrolled,
  spreadRibbon,
  updateRibbonMenu
} from './ribbon-menu';
import {
  createRibbons,
  pathSample,
  poseRibbon,
  restAt,
  RIBBON_WIDTH,
  ribbonForGroup,
  ribbonYAtX,
  samplePath,
  wordAt
} from './ribbon-paths';
import { GIVE } from './ribbon-string';
import { SkillBand, type SkillBandHandle } from './skill-band';

// Until the display face loads, the atlas is drawn in the prototype's fallback.
const FALLBACK_FONT = "400 96px Impact, 'Arial Narrow', sans-serif";
/** How often to ask whether the shaders are ready, and how many times what was lost is made again. */
const ASK_MS = 60;
const RENEWS = 2;
/** A window that has not changed for this long has the size it was dragged to. */
const RESIZED_MS = 300;
// The ribbons light up at the menu's rate.
const LIGHT_FOLLOW = 22;
// Text drifts along each ribbon, except the one under the pointer.
const TEXT_DRIFT = 14;
// A pointer across a ribbon too quick to catch it throws it at this share of its own speed; a list that closes throws
// its ribbon at this speed, in stage units a second, once it is this far shut.
const THROWN = 0.3;
const SNAP = 420;
const SNAPS_AT = 0.3;
/** All of them struck within this long, in ms, is a strum, which each answers with a swing of its own. */
const STRUM_MS = 900;
const RINGS = 760;
/** A struck ribbon lights up and goes out again, this quickly, per second. */
const STRUCK_FADES = 2.2;
/** Left alone for so long, in ms, a hand goes over the ribbons once, here on the stage, if the visitor has not strummed
 * them yet: from one to the next in this time, at this speed. */
const SHOWS_AFTER = 2600;
const SHOWS_X = 900;
const SHOWS_NEXT = 95;
const SHOWS_SPEED = 420;

// Round a word the glass keeps this much room at its ends, where the type is at its own size. It is as high as the
// ribbon, a little less, but always with this much room above and below the letters, in the window's pixels: there it
// bends what is under it, and the letters stay sharp.
const GLASS_ROOM = 11;
const GLASS_INSET = 2;
const GLASS_CLEAR = 13;
/** A capital's height in the ribbon's type, at its own size. */
const CAPITAL = 20.6;

type PortraitCache = NonNullable<ReturnType<typeof buildPortraitCache>>;

export interface SkillsHandle {
  measure(geometry: StageGeometry): void;
  paint(frame: HomeFrame): FrameDemand;
  /** The skill under the pointer, or the group's name, as it stands on its ribbon: the pointer's glass goes round it. */
  outline(): GlassBox | null;
  /** A ribbon is under the pointer, and a click opens its list. */
  hovering(): boolean;
  /** Blows the letters off the portrait, from where the pointer is; false while they still are. Until they are back the
   * pointer has no glass on what was pressed, which would bend his face. */
  blow(pressed: HTMLElement): boolean;
  /** The footer's toggle brings the letters back over the photo and keeps them. */
  setPortraitLocked(locked: boolean): void;
  /** The first keyboard stop of the section. */
  focusTarget(): HTMLElement | null;
  /** Have the browser make the shaders ready, which it does by itself. */
  open(): void;
  /** From now on have the letters' atlas, the landed portrait and its outline ready before they are due: they are made
   * while the page is idle, and again when the photo or the face comes or the window changes. */
  prepare(): void;
}

interface SkillsProps {
  readonly onSeek: (time: number) => void;
  readonly invalidate: () => void;
}

function createScene() {
  const ribbons = createRibbons();
  const reveal: PortraitReveal = { amount: 0, x: 720, y: 600, pointerAmount: 0, locked: false };
  const fit: CanvasFit = { scale: 1, x: 0, y: 0 };
  return {
    ribbons,
    /** Set once its face is there to be measured. */
    portrait: null as PortraitLetters | null,
    menu: createRibbonMenu(ribbons.length),
    /** How far below each ribbon's own place the pointer is, where it caught the one it holds, and how far each list
     * was open: all as of the last frame. */
    fingers: ribbons.map(() => ({ below: Number.NaN, caught: null as number | null, open: 0, struck: -Infinity })),
    lastPointer: { x: Number.NaN, y: Number.NaN },
    /** Since when nobody has touched the ribbons, how often a hand went over them, and which it has yet to strike. */
    alone: { since: 0, shown: false, next: [] as number[], at: 0 },
    reveal,
    atlas: null as GlyphAtlas | null,
    atlasFont: '',
    cache: null as PortraitCache | null,
    cacheKey: '',
    gather: null as GatherCache | null,
    /** The portrait went off. */
    blast: null as Blast | null,
    presses: 0,
    pressed: null as HTMLElement | null,
    words: null as { readonly of: PortraitLetters; readonly list: readonly Word[] } | null,
    gatherKey: '',
    image: null as HTMLImageElement | null,
    silhouette: null as HTMLCanvasElement | null,
    /** Set once the page wants it ready ahead of time: puts off what is still to be made. */
    ahead: null as (() => void) | null,
    fit,
    /** The stage in the window, for the glass. */
    window: { scale: 1, x: 0, y: 0 },
    /** What prints the ribbons and the letters in the air, whose letters it has, and how often it was made again. */
    ink: null as Ink | null,
    inked: null as GlyphAtlas | null,
    renews: 0,
    /** The window in the canvas's own pixels. */
    size: [0, 0],
    /** What both canvases were last drawn from; while it stays the same they are left as they are. */
    still: '',
    t: 0,
    /** Where the pointer is on the stage, while it is there. */
    pointer: null as Point | null
  };
}
type Scene = ReturnType<typeof createScene>;

/** The glass round the figure in the footer: this far out from it, and its inner corners filled this far, on the stage. */
const FIGURE_ROOM = 6;
const FIGURE_FILL = 7;
/** The photo fades out at the bottom of the window. The glass does not end there: the figure goes on this far below. */
const FIGURE_BELOW = 60;
const FIGURE_CELLS = 110_000;
function figureOrder(silhouette: HTMLCanvasElement, scale: number): Parameters<typeof traceOutline> {
  const [width, height, below] = [portraitPhoto.width, portraitPhoto.height, FIGURE_BELOW].map((side) => side * scale);
  return [
    `figure ${width.toFixed(0)}`,
    [width, height + below],
    FIGURE_ROOM * scale,
    FIGURE_FILL * scale,
    (context) => {
      // One over another, until even the faint rows count.
      for (let i = 0; i < 4; i++) context.drawImage(silhouette, 0, 0, width, height);
      const row = Math.round(silhouette.height * 0.96);
      for (let i = 0; i < 8; i++)
        context.drawImage(silhouette, 0, row, silhouette.width, 1, 0, height * 0.96, width, height * 0.04 + below);
    },
    { cells: FIGURE_CELLS }
  ];
}
/** The footer's portrait, once it is the photo and the pointer is on it or just beside it. */
function figureUnder({ silhouette, t, pointer, blast, window: { scale, x, y } }: Scene): GlassBox | null {
  // It would bend the words that fly past its edge.
  if (!silhouette || !pointer || blast || t < K.toPhoto[1]) return null;
  const line = traceOutline(...figureOrder(silhouette, scale));
  if (!line) return null;
  const at = [x + portraitPhoto.x * scale, y + portraitPhoto.y * scale] as const;
  const box = outlineShape(line, ...at, 'panel', FIGURE_ROOM * scale);
  return within(line, x + pointer.x * scale - box.x, y + pointer.y * scale - box.y) ? box : null;
}

function releaseScene(scene: Scene) {
  if (scene.atlas) releaseGlyphAtlas(scene.atlas);
  if (scene.cache) releasePortraitCache(scene.cache);
  if (scene.gather) releaseGatherCache(scene.gather);
  scene.atlas = null;
  scene.cache = null;
  scene.cacheKey = '';
  scene.gather = null;
  scene.gatherKey = '';
  scene.ink?.dispose();
  scene.ink = scene.inked = null;
}

/** The part of the list that its sheet has opened, in the list's own pixels: the text shows no further than that. */
function openedPart(sheet: Sheet, top: number) {
  if (sheet.open.value === 1) return 'none';
  const middle = sheet.center - top;
  const edge: string[] = [];
  const back: string[] = [];
  for (let x = -480; x <= 1920; x += 160) {
    const half = (sheet.height / 2) * sheetUnrolled(sheet, x);
    edge.push(`${x}px ${(middle - half).toFixed(1)}px`);
    back.unshift(`${x}px ${(middle + half).toFixed(1)}px`);
  }
  return `polygon(${[...edge, ...back].join()})`;
}

export const Skills = forwardRef<SkillsHandle, SkillsProps>(function Skills({ onSeek, invalidate }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const groups = useRef<HTMLDivElement>(null);
  const groupButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const bands = useRef<(SkillBandHandle | null)[]>([]);
  const sceneRef = useRef<Scene | null>(null);
  if (!sceneRef.current) sceneRef.current = createScene();
  const scene = sceneRef.current;
  const [missing, setMissing] = useState(false);
  // Without it the simple version takes the film's place, as it does without the space (space.tsx).
  if (missing) throw new Error('The film needs WebGL 2.');

  const bandFor = (ribbon: number) => bands.current[scene.ribbons[ribbon].group];
  const fontReady = () => document.fonts?.check(SKILLS_FONT) ?? false;

  function ensureAtlas() {
    // Asked in every frame, the browser would read the font's name and bring its styles up to date each time.
    if (scene.atlas && scene.atlasFont === SKILLS_FONT) return scene.atlas;
    const font = fontReady() ? SKILLS_FONT : FALLBACK_FONT;
    if (scene.atlas && scene.atlasFont === font) return scene.atlas;
    if (scene.atlas) releaseGlyphAtlas(scene.atlas);
    const atlas = createGlyphAtlas(font, scene.ribbons);
    scene.atlas = atlas;
    scene.atlasFont = font;
    scene.portrait =
      atlas &&
      createPortraitLetters(scene.ribbons, {
        capital: atlas.capital,
        advance: (char) => (atlas.glyphs.get(char)?.advance ?? 0) / ATLAS_FONT_SIZE
      });
    return atlas;
  }

  function wordsIn(portrait: PortraitLetters) {
    if (scene.words?.of !== portrait) scene.words = { of: portrait, list: wordsOf(portrait) };
    return scene.words.list;
  }

  function openInk() {
    if (scene.ink || !paper.current) return;
    scene.ink = createInk(CLEAR, () => {
      scene.ink?.dispose();
      scene.ink = scene.inked = null;
      scene.still = '';
      if (scene.renews++ < RENEWS) invalidate();
      else setMissing(true);
    });
    if (scene.ink) paper.current.append(scene.ink.canvas);
    else setMissing(true);
  }

  /** What prints the ribbons, once its shaders are ready. */
  function ensureInk(atlas: GlyphAtlas) {
    openInk();
    const { ink } = scene;
    try {
      if (!ink?.ready()) return null;
    } catch {
      setMissing(true);
      return null;
    }
    if (scene.inked !== atlas) {
      scene.inked = atlas;
      ink.setLetters(atlas.white);
    }
    return ink;
  }

  function ensureCache(atlas: GlyphAtlas) {
    const { fit, portrait, image, silhouette } = scene;
    const key = `${fit.scale}|${fit.x}|${fit.y}|${scene.atlasFont}|${!!silhouette}`;
    if (scene.cache && scene.cacheKey === key) return scene.cache;
    if (scene.cache) releasePortraitCache(scene.cache);
    scene.cache = portrait && buildPortraitCache(portrait, atlas, fit, image, silhouette);
    scene.cacheKey = key;
    return scene.cache;
  }

  /** The canvas the gathering portrait's landed letters are drawn onto; it holds the letters of one atlas at one size. */
  function ensureGather() {
    const { fit } = scene;
    const key = scene.cacheKey;
    if (scene.gather && scene.gatherKey === key) return scene.gather;
    if (scene.gather) releaseGatherCache(scene.gather);
    scene.gather = createGatherCache(fit);
    scene.gatherKey = key;
    return scene.gather;
  }

  /** Everything the portrait takes, a piece for each idle moment. */
  function makeReady(delay = 0) {
    scene.ahead?.();
    const portrait = () => (fontReady() && scene.silhouette && scene.atlas ? ensureCache(scene.atlas) : null);
    scene.ahead = whenIdle(
      [
        // Made in the fallback face, it would be made again once the display face loads.
        () => void (fontReady() && ensureAtlas()),
        () => void (fontReady() && scene.atlas && ensureInk(scene.atlas)),
        () => void portrait(),
        () => {
          const cache = portrait();
          if (cache) rehearsePortrait(cache, ensureGather(), scene.fit);
        },
        () => {
          // Its first drawing takes the graphics card longest.
          const ink = scene.t < K.thIn[0] && scene.atlas && ensureInk(scene.atlas);
          if (!ink) return;
          ink.begin(scene.size[0], scene.size[1], scene.fit);
          ink.letter(0, 0, 0, 1, 0, 1, 1, 0);
          ink.end();
        },
        () => (scene.silhouette ? traceAhead(...figureOrder(scene.silhouette, scene.window.scale)) : undefined)
      ],
      delay,
      { calm: true }
    );
  }

  function closeKeyboard() {
    if (!scene.menu.keyboard) return;
    closeRibbonMenu(scene.menu);
    invalidate();
  }

  function openFromKeyboard(group: number) {
    const ribbon = ribbonForGroup(group);
    const band = bands.current[group];
    if (ribbon < 0 || !band) return;
    // Focused out of view, a group brings the film to where the skills rest.
    if (!(scene.t > K.thIn[1] && scene.t < K.fall[0] - 0.1)) onSeek(chapterTime.skills);
    openRibbonMenu(
      scene.menu,
      ribbon,
      ribbonAtCenter(scene.ribbons[ribbon]),
      band.getBaseHeight(),
      scene.t,
      performance.now(),
      'keyboard'
    );
    invalidate();
  }

  function onGroupKey(event: KeyboardEvent, group: number) {
    if (!['Enter', ' ', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    bands.current[group]?.focusFirst();
  }

  function onBandKey(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !scene.menu.keyboard || scene.menu.open < 0) return;
    groupButtons.current[scene.ribbons[scene.menu.open].group]?.focus();
  }

  // Keyboard mode ends once focus leaves both the group buttons and the open list.
  function onFocusOut() {
    window.setTimeout(() => {
      const active = document.activeElement;
      if (!scene.menu.keyboard) return;
      if (groups.current?.contains(active) || layer.current?.contains(active)) return;
      closeKeyboard();
    }, 0);
  }

  // A click opens the list of the ribbon under it at once. The ribbons are drawn, so the press lands on the stage.
  const press = useEffectEvent((event: PointerEvent) => {
    if (event.button !== 0 || !(event.target instanceof Element) || event.target.closest('a,button,[role=group]'))
      return;
    const { menu, lastPointer } = scene;
    if (menu.hover < 0) return;
    pressRibbon(
      menu,
      { t: scene.t, now: performance.now(), ...lastPointer },
      bandFor(menu.hover)?.getBaseHeight() ?? 120
    );
    invalidate();
  });
  useLayoutEffect(() => {
    const onPress = (event: PointerEvent) => press(event);
    window.addEventListener('pointerdown', onPress);
    return () => window.removeEventListener('pointerdown', onPress);
  }, []);

  const readyAgain = useEffectEvent(() => {
    if (scene.ahead) makeReady();
  });
  useLayoutEffect(() => {
    let live = true;
    const image = new Image();
    image.decoding = 'async';
    // It shows only at the end of the film, so the loader's own pictures go first.
    image.fetchPriority = 'low';
    image.src = cinematicImages.footerPortrait.src;
    image
      .decode()
      .then(() => {
        if (!live) return;
        scene.image = image;
        scene.silhouette = makeSilhouette(image);
        readyAgain();
        invalidate();
      })
      .catch(() => undefined);
    document.fonts
      ?.load(SKILLS_FONT, 'SKILLS')
      .then(() => {
        if (!live || scene.atlasFont === SKILLS_FONT) return;
        readyAgain();
        invalidate();
      })
      .catch(() => undefined);
    return () => {
      live = false;
      scene.ahead?.();
      scene.ahead = null;
      releaseScene(scene);
    };
  }, [invalidate, scene]);

  useImperativeHandle(ref, () => ({
    measure(geometry) {
      const view = canvas.current;
      if (!view) return;
      const dpr = Math.min(geometry.viewport.dpr || 1, MAX_CANVAS_DPR);
      scene.size = [geometry.viewport.width, geometry.viewport.height].map((side) => Math.round(side * dpr));
      scene.fit = { scale: geometry.scale * dpr, x: geometry.offsetX * dpr, y: geometry.offsetY * dpr };
      // As large as the portrait, and no larger.
      const [width, height] = rasterSize(scene.fit);
      const { left, top } = rasterOf(scene.fit);
      if (view.width !== width) view.width = width;
      if (view.height !== height) view.height = height;
      style(view, 'width', `${width / dpr}px`);
      style(view, 'height', `${height / dpr}px`);
      style(view, 'transform', `translate(${left / dpr}px,${top / dpr}px)`);
      scene.window = { scale: geometry.scale, x: geometry.offsetX, y: geometry.offsetY };
      scene.still = '';
      if (scene.ahead) makeReady(RESIZED_MS);
      if (!layer.current) return;
      layer.current.style.transform = geometry.transform;
      layer.current.style.setProperty('--bleed', `${geometry.bleed.toFixed(1)}px`);
    },

    paint(frame) {
      const view = canvas.current;
      if (!view) return;
      const { t, now, dt, reducedMotion, pointer } = frame;
      const { menu, ribbons, fingers, reveal } = scene;
      scene.t = t;
      scene.pointer = pointer.on ? pointer.stage : null;
      const before = scene.lastPointer;
      if (pointer.stage.x !== before.x || pointer.stage.y !== before.y) {
        scene.lastPointer = { x: pointer.stage.x, y: pointer.stage.y };
        menu.hold = false;
      }
      if (t < K.thIn[0] - 0.01) {
        if (groups.current && !menu.keyboard) setInert(groups.current, true);
        if (menu.open >= 0 || menu.sheets.some(sheetShown)) {
          resetRibbonMenu(menu);
          for (const band of bands.current) {
            band?.paint(0, 0, 'none', false, false);
            band?.clearUsage();
          }
        }
        // Shown, they would lie over the whole film as empty layers.
        style(view, 'visibility', 'hidden');
        if (paper.current) style(paper.current, 'visibility', 'hidden');
        scene.still = '';
        return;
      }
      const atlas = ensureAtlas();
      if (!atlas) return;
      const context = view.getContext('2d');
      if (!context) return;
      const { fit } = scene;

      const active = ribbonControlsActive(t);
      updateRibbonMenu(menu, ribbons, frame, (index) => bandFor(index)?.getBaseHeight() ?? 120);

      const lightRate = reducedMotion ? 1 : dampingFactor(dt, LIGHT_FOLLOW);
      const ease = (value: number, target: number, rate: number) =>
        Math.abs(target - value) < 0.002 ? target : value + (target - value) * rate;
      let lighting = false;
      let unsettled = false;
      const { alone } = scene;
      if (!active || reducedMotion || menu.hover >= 0 || menu.open >= 0) {
        alone.since = now;
        alone.next = [];
      } else if (!alone.shown && now - alone.since > SHOWS_AFTER && !foundSecrets().includes('strum')) {
        alone.since = now;
        alone.shown = true;
        alone.next = ribbons
          .map((_, i) => i)
          .sort((a, b) => ribbonYAtX(ribbons[a], SHOWS_X) - ribbonYAtX(ribbons[b], SHOWS_X));
      }
      if (alone.next.length && now >= alone.at) {
        const index = alone.next.shift() as number;
        alone.at = now + SHOWS_NEXT;
        ribbons[index].string.pluck(restAt(ribbons[index], SHOWS_X).at, SHOWS_SPEED);
        fingers[index].struck = now;
      }
      if (alone.next.length) unsettled = true;
      /** The pointer struck a ribbon: all of them, one after another, are a strum. */
      const strike = (index: number) => {
        fingers[index].struck = now;
        if (fingers.some(({ struck }) => now - struck > STRUM_MS) || !findSecret('strum')) return;
        ribbons.forEach((one, i) => one.string.pluck(restAt(one, pointer.stage.x).at, RINGS * (i % 2 ? -1 : 1)));
      };
      ribbons.forEach((ribbon, index) => {
        const sheet = menu.sheets[index];
        const pointed = index === menu.hover;
        const lit = pointed || sheetShown(sheet) || (ribbon.group === 0 && menu.hover < 0 && menu.open < 0);
        ribbon.light = ease(ribbon.light, lit ? 1 : 0, lightRate);
        if (ribbon.light !== (lit ? 1 : 0)) lighting = true;
        const glow = 1 - ((now - fingers[index].struck) / 1000) * STRUCK_FADES;
        if (glow > 0 && !reducedMotion) {
          ribbon.light = Math.max(ribbon.light, glow);
          lighting = true;
        }
        if (!pointed && !reducedMotion) ribbon.textOffset += dt * TEXT_DRIFT * ribbon.direction;

        if (reducedMotion) ribbon.string.still();
        else {
          const finger = fingers[index];
          const { at, y } = restAt(ribbon, pointer.stage.x);
          const below = pointer.stage.y - y;
          const speed = dt > 0 ? (pointer.stage.y - before.y) / dt : 0;
          if (pointed) {
            // Caught, it goes with the pointer until that slides off its edge.
            if (finger.caught === null) strike(index);
            finger.caught ??= below;
            ribbon.string.hold(at, GIVE * (below - finger.caught));
          } else if (finger.caught !== null) {
            finger.caught = null;
            ribbon.string.release();
          } else if (active && pointer.on && speed && !sheetShown(sheet) && below > 0 !== finger.below > 0) {
            ribbon.string.pluck(at, THROWN * speed);
            strike(index);
          }
          finger.below = below;
          if (menu.open !== index && finger.open > SNAPS_AT && sheet.open.value <= SNAPS_AT)
            ribbon.string.pluck(restAt(ribbon, sheet.from).at, SNAP);
          finger.open = sheet.open.value;
          if (ribbon.string.step(dt)) unsettled = true;
        }
        poseRibbon(ribbon, t, now, reducedMotion);

        const band = bandFor(index);
        const shown = sheetShown(sheet);
        // The ribbon is pulled straight and unrolls into the sheet of its list.
        const top = shown && band ? sheetTop(sheet, band.getBaseHeight(), band.detailHeight(now, reducedMotion)) : 0;
        if (shown) spreadRibbon(ribbon, sheet);
        const seen = shown ? segmentProgress(sheet.open.value, 0.42, 0.72) : 0;
        const open = menu.open === index;
        band?.paint(top, seen, seen ? openedPart(sheet, top) : 'none', open && seen > 0.6, open && menu.keyboard);
        if (!shown) band?.clearUsage();
        if (shown && band?.transitioning(now)) unsettled = true;
        const button = groupButtons.current[ribbon.group];
        const expanded = String(menu.keyboard && open);
        if (button && button.getAttribute('aria-expanded') !== expanded) button.setAttribute('aria-expanded', expanded);
      });
      if (groups.current) setInert(groups.current, !active && !menu.keyboard);

      const revealMoving = updatePortraitReveal(reveal, t, pointer.stage, pointer.on, frame);
      const cache = t > K.gather[0] ? ensureCache(atlas) : null;
      const { portrait } = scene;
      // Once every letter has landed, the ribbons are gone and the canvas holds only the portrait, which changes only
      // as it turns into the photo and as the letters come back under the pointer: a frame drawn for something else,
      // such as the pointer's ring, leaves it alone. While the letters gather after the ribbons have broken, they move
      // only with the scroll.
      if (scene.blast && (t < K.toPhoto[1] || now - scene.blast.at >= BLAST_MS)) {
        scene.blast = null;
        if (scene.pressed) {
          scene.pressed.dataset.glass = 'drop';
          delete scene.pressed.dataset.burst;
        }
        lookAgain();
      }
      const { blast } = scene;
      const since = blast ? now - blast.at : 0;
      /** He is off the page whole: what shows of him is in the air. */
      const bare = blast && isGone(blast, since) ? `bare|${scene.cacheKey}` : '';
      if (blast && since >= DAWNS && scene.pressed) delete scene.pressed.dataset.burst;
      const drawn = !!bare && scene.still === bare;
      const still = blast
        ? ''
        : cache && t >= GATHER_COMPLETE
          ? `${scene.cacheKey}|${photoFormed(t)}|${reveal.amount}|${reveal.x}|${reveal.y}|${!!scene.image}`
          : t >= K.brk[1]
            ? `gather|${t}|${scene.cacheKey}`
            : '';
      // The ribbons and the letters in the air are printed on one canvas, and what of the portrait has landed is on
      // the other, under it.
      const flying = t < GATHER_COMPLETE || !cache || !!blast;
      const landed = t > FIRST_LANDS && !!cache;
      if (paper.current) style(paper.current, 'visibility', flying ? 'visible' : 'hidden');
      style(view, 'visibility', landed ? 'visible' : 'hidden');
      if (!still || still !== scene.still) {
        const ink = flying ? ensureInk(atlas) : null;
        if (flying && !ink) return now + ASK_MS;
        if (ink) {
          ink.begin(scene.size[0], scene.size[1], fit);
          paintRibbons(ink, atlas, fit, scene.size[0], ribbons, menu, t);
          if (portrait && blast) {
            paintBlast(ink, atlas, portrait, wordsIn(portrait), blast, since);
          } else if (portrait) paintFlight(ink, atlas, portrait, ribbons, t, !!cache);
          ink.end();
        }
        if (landed && portrait && !drawn) {
          context.globalAlpha = 1;
          context.clearRect(0, 0, view.width, view.height);
          if (!bare) {
            const hole = blast && holeAt(blast, since);
            if (blast) {
              const dpr = view.width / parseFloat(view.style.width);
              const [x, y] = [(blast.x * fit.scale + fit.x) / dpr, (blast.y * fit.scale + fit.y) / dpr];
              style(view, 'transformOrigin', `${x.toFixed(1)}px ${y.toFixed(1)}px`);
            }
            style(view, 'scale', blast && !hole?.only ? swellAt(since).toFixed(4) : '');
            paintPortrait(context, fit, portrait, t, cache, reveal, t < GATHER_COMPLETE ? ensureGather() : null, hole);
          }
        }
      }
      scene.still = bare || still;

      const turning = menuHasMotion(menu, now);
      // A list opens under a pointer that rests, and closes from under it.
      if (turning) lookAgain();
      const settling = turning || unsettled || lighting;
      if (settling || revealMoving || blast) return 'active';
      // Left alone, the ribbons only drift and their words only creep along them, a fraction of a pixel a frame. Once
      // they have broken, nothing left drifts that anyone could see: the letters in flight start from the ribbons'
      // paths, which the drift moves by less than a pixel.
      if (!reducedMotion && t < K.brk[1]) return driftDemand(now);
    },

    outline() {
      const figure = figureUnder(scene);
      if (figure) return figure;
      const { menu, ribbons, window: place } = scene;
      const ribbon = ribbons[menu.hover];
      if (!ribbon || !ribbon.surface || sheetShown(menu.sheets[menu.hover])) return null;
      const word = wordAt(ribbon.words, menu.hoverAt);
      if (!word) return null;
      const from = samplePath(ribbon, word.from, pathSample());
      const to = samplePath(ribbon, word.to, pathSample());
      const middle = samplePath(ribbon, (word.from + word.to) / 2, pathSample());
      const height = Math.max(RIBBON_WIDTH - 2 * GLASS_INSET, CAPITAL + (2 * GLASS_CLEAR) / place.scale);
      const width = Math.hypot(to.x - from.x, to.y - from.y) + 2 * GLASS_ROOM;
      return {
        // On a bend the word's middle lies off the line between its ends.
        x: place.x + ((from.x + to.x + 2 * middle.x) / 4) * place.scale,
        y: place.y + ((from.y + to.y + 2 * middle.y) / 4) * place.scale,
        width: width * place.scale,
        height: height * place.scale,
        radius: (height / 2) * place.scale,
        angle: Math.atan2(to.y - from.y, to.x - from.x),
        kind: 'word'
      };
    },

    hovering: () => scene.menu.hover >= 0,

    open: openInk,
    prepare: () => makeReady(),

    blow(pressed) {
      const { portrait, pointer } = scene;
      if (scene.blast || !pointer || !portrait) return false;
      scene.pressed = pressed;
      pressed.dataset.glass = 'drawn';
      pressed.dataset.burst = '';
      lookAgain();
      scene.blast = blastFrom(pointer, performance.now(), wordsIn(portrait), scene.presses++);
      invalidate();
      return true;
    },

    setPortraitLocked(locked) {
      scene.reveal.locked = locked;
      invalidate();
    },

    focusTarget: () => groupButtons.current[0] ?? null
  }));

  return (
    <>
      <canvas ref={canvas} className="cin-skills-canvas" aria-hidden="true" />
      <div ref={paper} className="cin-skills-paper" data-secret="strum" aria-hidden="true" />
      <div
        id={READING_IDS.skillGroups}
        ref={groups}
        className="cin-sr"
        role="group"
        aria-label="Skills by group"
        onBlur={onFocusOut}>
        {skillGroups.map(([name, items], group) => (
          <button
            key={name}
            ref={(button) => {
              groupButtons.current[group] = button;
            }}
            type="button"
            aria-controls={`cin-skills-${group}`}
            aria-expanded="false"
            onFocus={() => openFromKeyboard(group)}
            onKeyDown={(event) => onGroupKey(event, group)}>
            {name}: {items.length} skills
          </button>
        ))}
      </div>
      <div
        id={READING_IDS.skillBands}
        ref={layer}
        className="cin-skills-layer"
        onBlur={onFocusOut}
        onKeyDown={onBandKey}>
        {skillGroups.map((group, index) => (
          <SkillBand
            key={group[0]}
            ref={(band) => {
              bands.current[index] = band;
            }}
            group={group}
            id={`cin-skills-${index}`}
            invalidate={invalidate}
          />
        ))}
      </div>
    </>
  );
});
