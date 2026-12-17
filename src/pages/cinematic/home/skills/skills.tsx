import './skills.css';

import type { KeyboardEvent } from 'react';
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { skillGroups } from '@/data/cinematic/home-skills';
import { dampingFactor, segmentProgress } from '@/lib/cinematic/easing';
import { driftDemand, type FrameDemand } from '@/lib/cinematic/scheduler';
import { MAX_CANVAS_DPR, STAGE_HEIGHT } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';

import { setInert } from '../frame-dom';
import { READING_IDS } from '../reading-order';
import { createGlyphAtlas, type GlyphAtlas, releaseGlyphAtlas, SKILLS_FONT } from './glyph-atlas';
import {
  buildPortraitCache,
  createGatherCache,
  type GatherCache,
  makeSilhouette,
  paintPortrait,
  type PortraitReveal,
  releaseGatherCache,
  releasePortraitCache,
  updatePortraitReveal
} from './portrait-art';
import { createPortraitLetters, PORTRAIT_LANDING, portraitPhoto } from './portrait-letters';
import { type CanvasFit, paintRibbons } from './ribbon-art';
import {
  closeRibbonMenu,
  createRibbonMenu,
  menuHasMotion,
  menuPosition,
  openRibbonMenu,
  ribbonAtCenter,
  ribbonControlsActive,
  updateRibbonMenu
} from './ribbon-menu';
import { createRibbons, measureRibbon, poseRibbon, ribbonForGroup, straightenRibbon } from './ribbon-paths';
import { SkillBand, type SkillBandHandle } from './skill-band';

// Until the display face loads, the atlas is drawn in the prototype's fallback.
const FALLBACK_FONT = "400 96px Impact, 'Arial Narrow', sans-serif";
// Outer scene time the keyboard jumps to when a group is focused out of view (the prototype's GO.skills).
const KEYBOARD_SEEK_T = 15.3;
// Every letter has landed by then; from there the portrait is drawn from a cache.
const GATHER_COMPLETE = K.gather[0] + 0.31 + PORTRAIT_LANDING;
// The loader hands over with the photo fully shown, then lets it draw back slowly.
const LOADER_HOLD_MS = 2600;
const LOADER_REVEAL_Y = STAGE_HEIGHT - portraitPhoto.height * 0.62;
// The pointer that pulls the ribbons follows at this rate; the ribbons light up at the menu's rate.
const POINTER_FOLLOW = 9;
const LIGHT_FOLLOW = 11;
// Text drifts along each ribbon, except the one under the pointer.
const TEXT_DRIFT = 14;

type PortraitCache = NonNullable<ReturnType<typeof buildPortraitCache>>;

export interface SkillsHandle {
  measure(geometry: StageGeometry): void;
  paint(frame: HomeFrame<unknown>): FrameDemand;
  /** A ribbon is under the pointer and no list is open: the ring cursor grows. */
  hovering(): boolean;
  /** The loader landed on the footer portrait: show the photo, then let it draw back. */
  holdPortrait(now: number): void;
  /** The footer's toggle keeps the photo shown. */
  setPortraitLocked(locked: boolean): void;
  /** The first keyboard stop of the section. */
  focusTarget(): HTMLElement | null;
  /** Build the letters' atlas and the landed portrait ahead of time, while the page is idle. */
  prepare(): void;
}

interface SkillsProps {
  readonly onSeek: (outerTime: number) => void;
  readonly invalidate: () => void;
}

function createScene() {
  const ribbons = createRibbons();
  const reveal: PortraitReveal = { amount: 0, x: 720, y: 600, pointerAmount: 0, holdUntil: 0, locked: false };
  const fit: CanvasFit = { scale: 1, x: 0, y: 0 };
  return {
    ribbons,
    portrait: createPortraitLetters(ribbons),
    menu: createRibbonMenu(),
    order: ribbons.map((_, index) => index),
    hovered: -1,
    follow: { x: 720, y: 450, on: 0 },
    lastPointer: { x: Number.NaN, y: Number.NaN },
    reveal,
    atlas: null as GlyphAtlas | null,
    atlasFont: '',
    cache: null as PortraitCache | null,
    cacheKey: '',
    gather: null as GatherCache | null,
    gatherKey: '',
    image: null as HTMLImageElement | null,
    silhouette: null as HTMLCanvasElement | null,
    fit,
    drawn: false,
    /** What the landed portrait was last drawn from; while it stays the same the canvas is left as it is. */
    still: '',
    t: 0
  };
}
type Scene = ReturnType<typeof createScene>;

function releaseScene(scene: Scene) {
  if (scene.atlas) releaseGlyphAtlas(scene.atlas);
  if (scene.cache) releasePortraitCache(scene.cache);
  if (scene.gather) releaseGatherCache(scene.gather);
  scene.atlas = null;
  scene.cache = null;
  scene.cacheKey = '';
  scene.gather = null;
  scene.gatherKey = '';
}

export const Skills = forwardRef<SkillsHandle, SkillsProps>(function Skills({ onSeek, invalidate }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const groups = useRef<HTMLDivElement>(null);
  const groupButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const bands = useRef<(SkillBandHandle | null)[]>([]);
  const sceneRef = useRef<Scene | null>(null);
  if (!sceneRef.current) sceneRef.current = createScene();
  const scene = sceneRef.current;

  const bandFor = (ribbon: number) => bands.current[scene.ribbons[ribbon].group];
  const fontReady = () => document.fonts?.check(SKILLS_FONT) ?? false;

  function ensureAtlas() {
    const font = fontReady() ? SKILLS_FONT : FALLBACK_FONT;
    if (scene.atlas && scene.atlasFont === font) return scene.atlas;
    if (scene.atlas) releaseGlyphAtlas(scene.atlas);
    scene.atlas = createGlyphAtlas(font, scene.ribbons);
    scene.atlasFont = font;
    return scene.atlas;
  }

  function ensureCache(atlas: GlyphAtlas) {
    const key = `${scene.fit.scale}|${scene.atlasFont}|${!!scene.silhouette}`;
    if (scene.cache && scene.cacheKey === key) return scene.cache;
    if (scene.cache) releasePortraitCache(scene.cache);
    scene.cache = buildPortraitCache(scene.portrait, atlas, scene.fit.scale, scene.silhouette);
    scene.cacheKey = key;
    return scene.cache;
  }

  /** The canvas the gathering portrait's landed letters are drawn onto; it holds the letters of one atlas at one size. */
  function ensureGather() {
    const { fit } = scene;
    const key = `${fit.scale}|${fit.x}|${fit.y}|${scene.atlasFont}`;
    if (scene.gather && scene.gatherKey === key) return scene.gather;
    if (scene.gather) releaseGatherCache(scene.gather);
    scene.gather = createGatherCache(fit);
    scene.gatherKey = key;
    return scene.gather;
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
    if (!(scene.t > K.thIn[1] && scene.t < K.fall[0] - 0.1)) onSeek(KEYBOARD_SEEK_T);
    const { menu, ribbons } = scene;
    openRibbonMenu(
      menu,
      ribbon,
      ribbonAtCenter(ribbons[ribbon]),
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
        invalidate();
      })
      .catch(() => undefined);
    document.fonts
      ?.load(SKILLS_FONT, 'SKILLS')
      .then(() => {
        if (live && scene.atlasFont !== SKILLS_FONT) invalidate();
      })
      .catch(() => undefined);
    return () => {
      live = false;
      releaseScene(scene);
    };
  }, [invalidate, scene]);

  useImperativeHandle(ref, () => ({
    measure(geometry) {
      const view = canvas.current;
      if (!view) return;
      const dpr = Math.min(geometry.viewport.dpr || 1, MAX_CANVAS_DPR);
      view.width = Math.round(geometry.viewport.width * dpr);
      view.height = Math.round(geometry.viewport.height * dpr);
      scene.fit = { scale: geometry.scale * dpr, x: geometry.offsetX * dpr, y: geometry.offsetY * dpr };
      scene.drawn = true; // resizing cleared the canvas; let the next paint decide what it shows
      scene.still = '';
      if (layer.current) layer.current.style.transform = geometry.transform;
    },

    paint(frame) {
      const view = canvas.current;
      const context = view?.getContext('2d');
      if (!view || !context) return;
      const { t, now, dt, reducedMotion, pointer } = frame;
      const { menu, ribbons, reveal, follow } = scene;
      scene.t = t;
      if (pointer.stage.x !== scene.lastPointer.x || pointer.stage.y !== scene.lastPointer.y) {
        scene.lastPointer = { x: pointer.stage.x, y: pointer.stage.y };
        menu.hold = false;
      }

      if (t < K.thIn[0] - 0.01) {
        if (groups.current && !menu.keyboard) setInert(groups.current, true);
        if (menu.open >= 0 || menu.mix > 0) {
          closeRibbonMenu(menu);
          menu.mix = menu.eased = 0;
          menu.last = -1;
          bands.current.forEach((band) => {
            band?.paint(0, 0, false, false);
            band?.clearUsage();
          });
        }
        if (scene.drawn) {
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.clearRect(0, 0, view.width, view.height);
          scene.drawn = false;
        }
        scene.still = '';
        return;
      }
      const atlas = ensureAtlas();
      if (!atlas) return;
      const { fit } = scene;

      // The hovered ribbon is drawn last, over the others.
      const order = ribbons.map((_, index) => index);
      if (scene.hovered >= 0) order.push(...order.splice(scene.hovered, 1));
      scene.order = order;

      const active = ribbonControlsActive(t);
      const pointerRate = reducedMotion ? 1 : dampingFactor(dt, POINTER_FOLLOW);
      follow.x += (pointer.stage.x - follow.x) * pointerRate;
      follow.y += (pointer.stage.y - follow.y) * pointerRate;
      follow.on += ((pointer.on && active && !reducedMotion ? 1 : 0) - follow.on) * pointerRate;
      for (const ribbon of ribbons) poseRibbon(ribbon, t, now, reducedMotion);

      updateRibbonMenu(menu, ribbons, order, frame, (index) => bandFor(index)?.getBaseHeight() ?? 120);
      const openBand = menu.last >= 0 ? bandFor(menu.last) : null;
      let top = 0;
      if (openBand) top = menuPosition(menu, openBand.getBaseHeight(), openBand.detailHeight(now, reducedMotion));
      // The open ribbon untwists into a straight band behind its list.
      if (menu.last >= 0 && menu.eased > 0) straightenRibbon(ribbons[menu.last], menu.center, menu.eased);

      const bandOpacity = segmentProgress(menu.mix, 0.55, 0.95);
      bands.current.forEach((band, group) => {
        if (!band) return;
        const shown = openBand === band;
        band.paint(
          shown ? top : 0,
          shown ? bandOpacity : 0,
          shown && menu.open >= 0 && menu.mix > 0.6,
          shown && menu.keyboard
        );
        if (menu.open < 0 && bandOpacity <= 0) band.clearUsage();
        const expanded = String(menu.keyboard && menu.open >= 0 && ribbons[menu.open].group === group);
        const button = groupButtons.current[group];
        if (button && button.getAttribute('aria-expanded') !== expanded) button.setAttribute('aria-expanded', expanded);
      });
      if (groups.current) setInert(groups.current, !active && !menu.keyboard);

      const hovered = menu.hover;
      scene.hovered = hovered;
      const lightRate = reducedMotion ? 1 : dampingFactor(dt, LIGHT_FOLLOW);
      let lighting = false;
      ribbons.forEach((ribbon, index) => {
        const target = hovered >= 0 ? (index === hovered ? 1 : 0) : ribbon.group === 0 ? 1 : 0;
        ribbon.light += (target - ribbon.light) * lightRate;
        if (Math.abs(target - ribbon.light) > 0.002) lighting = true;
      });

      // Each ribbon bends towards the pointer; the pull lets go as a list opens.
      const pull = follow.on * (1 - menu.eased);
      for (const ribbon of ribbons) measureRibbon(ribbon, follow, pull);
      if (!reducedMotion) {
        ribbons.forEach((ribbon, index) => {
          if (index !== hovered) ribbon.textOffset += dt * TEXT_DRIFT * ribbon.direction;
        });
      }
      const revealMoving = updatePortraitReveal(reveal, t, pointer.stage, pointer.on, frame);
      const cache = t >= GATHER_COMPLETE ? ensureCache(atlas) : null;
      // Once every letter has landed, the ribbons are gone and the canvas holds only the portrait, which changes only
      // as the photo is revealed: a frame drawn for something else, such as the pointer's ring, leaves it alone.
      const still = cache ? `${scene.cacheKey}|${reveal.amount}|${reveal.x}|${reveal.y}|${!!scene.image}` : '';
      if (!still || still !== scene.still) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, view.width, view.height);
        context.setTransform(fit.scale, 0, 0, fit.scale, fit.x, fit.y);
        scene.drawn = true;
        paintRibbons(context, atlas, fit, ribbons, order, t, hovered, menu.last, {
          width: menu.height,
          mix: menu.mix,
          eased: menu.eased
        });
        const gathering = t > K.gather[0] && t < GATHER_COMPLETE ? ensureGather() : null;
        paintPortrait(
          context,
          atlas,
          fit,
          scene.portrait,
          ribbons,
          t,
          cache,
          scene.image,
          scene.silhouette,
          reveal,
          gathering
        );
        context.globalAlpha = 1;
      }
      scene.still = still;

      const settling =
        Math.abs(menu.mix - (menu.open >= 0 ? 1 : 0)) > 0.003 ||
        menuHasMotion(menu, now) ||
        !!openBand?.transitioning(now) ||
        Math.abs(follow.x - pointer.stage.x) + Math.abs(follow.y - pointer.stage.y) > 0.1 ||
        lighting;
      if (settling || revealMoving || now < reveal.holdUntil) return 'active';
      // Left alone, the ribbons only drift and their words only creep along them, a fraction of a pixel a frame; the
      // landed portrait holds still.
      if (!reducedMotion && t < GATHER_COMPLETE) return driftDemand(now);
    },

    hovering: () => scene.menu.open < 0 && scene.hovered >= 0,

    prepare() {
      // Built in the fallback face, the atlas would be built again once the display face loads.
      if (!fontReady()) return;
      const atlas = ensureAtlas();
      if (atlas && scene.silhouette) ensureCache(atlas);
    },

    holdPortrait(now) {
      Object.assign(scene.reveal, { amount: 1, x: 720, y: LOADER_REVEAL_Y, holdUntil: now + LOADER_HOLD_MS });
      invalidate();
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
      <div
        id={READING_IDS.skillGroups}
        ref={groups}
        className="cin-skills-sr"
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
