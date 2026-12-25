import { forwardRef, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import {} from '@/components/motion/cursor';
import { lookAgain } from '@/components/motion/look-again';
import { clamp, dampingFactor, lerp, smoothstep } from '@/lib/cinematic/easing';
import { onGrab } from '@/lib/cinematic/grab';
import { driftDemand, type FrameDemand } from '@/lib/cinematic/scheduler';
import { pull, rested, spring } from '@/lib/cinematic/spring';
import { clientToStage } from '@/lib/cinematic/stage';
import type { HomeFrame, Point, StageGeometry } from '@/lib/cinematic/types';
import { preloadPortfolioRoute } from '@/lib/route-preload';

import { style } from '../frame-dom';
import { type CardsRenderer, createCards, type DrawnCard } from './cards-gl';
import {
  ALL_GONE,
  answerTo,
  arrivedAt,
  CARDS,
  GATHER_SECONDS,
  gatherAt,
  introStart,
  type Layout,
  layOut,
  type Place,
  placeCard,
  smearOf,
  type Throw,
  throwCard,
  thrownAt,
  touchPoint,
  UNTOUCHED
} from './cards-motion';
import type { HeroIntro } from './hero';

export interface FloatingCardsHandle {
  paint(frame: HomeFrame, intro: HeroIntro): FrameDemand;
  /** Whether a click at this point of the window would open a card, over what the page has there. */
  opens(x: number, y: number, target: Element | null): boolean;
  /** Whether a card lies over the letters at this point of the stage. */
  covers(point: Point): boolean;
  /** The name was spelled: the cards gather round it for a moment. */
  gather(): void;
}

interface FloatingCardsProps {
  readonly invalidate: () => void;
  readonly onOpenProject: (slug: string, image: HTMLImageElement | null) => void;
}

/** What it costs to draw them, from the best down: the most pixels to a CSS one, and the points a soft one is drawn from. A
 * slow machine steps down. */
const DETAIL = [
  { density: 2, samples: 22 },
  { density: 1.25, samples: 18 },
  { density: 1, samples: 14 },
  { density: 0.75, samples: 10 }
] as const;
/** Frames of moving cards, averaged, that take longer than this are slow. */
const SLOW_MS = 21;
const SLOW_AFTER = 12;
/** The drift alone is drawn at most this often, in ms, and settles once nobody has moved for a while. */
const DRIFT_MS = 30;
/** Drift frames this far apart, averaged, mean the machine has no time to spare for them. */
const DRIFT_SLOW_MS = 90;
const DRIFT_REST_MS = 45_000;
const DRIFT_SETTLE_MS = 5000;
/** The moment of the drift that still cards show. */
const STILL_TIME = 40;
/** How often to ask whether the shaders are ready. */
const ASK_MS = 60;

/** The cards answer the pointer up to this time of the film, are drawn again from this one on the way back, and give
 * up their context past this one. */
const ANSWER_UNTIL = 0.12;
const NEAR_UNTIL = 1.7;
const FAR_FROM = 2.8;
/** A card that is opened is first held up to the visitor for this long, then waits a little for its picture, and hangs
 * in its place again once the page has covered it. */
const OPEN_MS = 260;
const DECODE_MS = 200;
const OPENED_MS = 700;
/** The most a card turns to the pointer, in radians, and how it follows the hand, per second. */
const TURN = 0.42;
const HAND = 26;
/** A thrown card keeps its full colours until it is this slow, in stage units a second. */
const FADED_SPEED = 130;
/** How much of its speed the pointer passes on to the cards round it. */
const POINTER_PULL = 0.5;
/** From here the glass covers its card whole. */
const GLAZED = 0.985;
/** Screenshots are drawn a little under full white, so that the name stays the brightest thing; the far ones more. */
const LIGHT = [0.92, 0.76] as const;
/** How much of its colours a card has at rest, the near ones and the far ones: all of them when it is looked at. */
const COLOURS = [0.9, 0.65] as const;

const pictureFile = (picture: string, large: boolean) => `/project-media/${picture}${large ? '' : '-480'}.webp`;

interface CardState {
  readonly pitch: ReturnType<typeof spring>;
  readonly yaw: ReturnType<typeof spring>;
  readonly flat: ReturnType<typeof spring>;
  readonly focus: ReturnType<typeof spring>;
  readonly colour: ReturnType<typeof spring>;
  /** Where on it the pointer came, and then where it left. */
  touch: Point;
  /** Where it was let go, and when. */
  thrown: Throw | null;
  thrownFrom: number;
  /** How far from home it is, and how far turned. */
  x: number;
  y: number;
  turn: number;
  place: Place | null;
  /** How far its movement draws it out now. */
  smear: { x: number; y: number };
  /** When its picture was first there to be drawn. */
  since: number;
}

interface Hold {
  readonly index: number;
  /** Where the hand is, where it was when it took the card, and how far from home the card was then. */
  at: Point;
  readonly from: Point;
  readonly offset: Point;
  /** Where on the card it holds, from its middle. */
  readonly grip: Point;
  dragged: boolean;
}

const newCard = (): CardState => ({
  pitch: spring(),
  yaw: spring(),
  flat: spring(),
  focus: spring(),
  colour: spring(),
  touch: { x: 0, y: 0 },
  thrown: null,
  thrownFrom: 0,
  x: 0,
  y: 0,
  turn: 0,
  place: null,
  smear: { x: 0, y: 0 },
  since: Infinity
});

// The project pictures that float in the dark round the name. They hang still, sway, give to the pointer, and can be
// taken and thrown; a click opens the project. In black and white, until one is looked at.
export const FloatingCards = forwardRef<FloatingCardsHandle, FloatingCardsProps>(function FloatingCards(
  { invalidate, onOpenProject },
  ref
) {
  const under = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLImageElement>(null);
  const plain = useRef<MediaQueryList | null>(null);
  const renderer = useRef<CardsRenderer | null>(null);
  const pictures = useRef<(ImageBitmap | null)[]>([]);
  const state = useRef({
    cards: CARDS.map(newCard),
    layout: layOut(CARDS, 0),
    bleed: 0,
    geometry: null as StageGeometry | null,
    asked: false,
    /** WebGL is not to be had, or was taken away. */
    without: false,
    t: 0,
    hold: null as Hold | null,
    opening: null as { index: number; at: number } | null,
    gatherFrom: -Infinity,
    /** The card under the pointer in the last frame. */
    pointed: -1,
    /** The pointer's place in the last frame, and its speed, smoothed. */
    pointer: { x: 0, y: 0 },
    speed: { x: 0, y: 0 },
    /** What the cards were drawn for last, when, and whether the frame before had them moving too. */
    drawn: '',
    at: 0,
    moving: false,
    detail: 0,
    slow: 0,
    frames: 0,
    late: 0,
    drifts: 0,
    /** Too slow even at the least detail: the cards still answer the visitor, but do not sway. */
    calm: false,
    time: STILL_TIME,
    input: '',
    active: 0
  });

  const cardAt = (point: Point, before: boolean | null): { index: number; grip: Point } | null => {
    const { cards, t } = state.current;
    if (!renderer.current || t >= ANSWER_UNTIL || plain.current?.matches) return null;
    let found: { index: number; grip: Point; z: number } | null = null;
    cards.forEach(({ place }, index) => {
      if (!place || place.shown < 0.6 || (before !== null && !!CARDS[index].before !== before)) return;
      const grip = touchPoint(place, point);
      const z = place.z + (CARDS[index].before ? 1e4 : 0);
      if (grip && (!found || z > found.z)) found = { index, grip, z };
    });
    return found;
  };
  /** The card under a point of the window, where the page has nothing of its own to click there. */
  const cardUnder = (x: number, y: number, target: Element | null) => {
    const { geometry } = state.current;
    if (!geometry || !target?.closest('.cin-home-pin') || target.closest('a,button')) return null;
    // The letters lie over the cards behind them.
    return cardAt(clientToStage(geometry, { x, y }), target.closest('.cin-hero-name') ? true : null);
  };

  useImperativeHandle(ref, () => {
    const start = () => {
      const made = createCards(() => {
        renderer.current?.dispose();
        renderer.current = null;
        state.current.without = true;
        invalidate();
      });
      renderer.current = made;
      state.current.drawn = '';
      if (!made) {
        state.current.without = true;
        return;
      }
      under.current?.append(made.behind);
      over.current?.append(made.before);
    };

    /** The pictures come once the intro plays, decoded off the main thread; the large files where they show. */
    const load = (geometry: StageGeometry) => {
      state.current.asked = true;
      CARDS.forEach(({ picture, width, depth }, index) => {
        const large = width * geometry.scale * geometry.viewport.dpr > 560 && depth < 0.5;
        void fetch(pictureFile(picture, large))
          .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(response.statusText))))
          .then((blob) => createImageBitmap(blob))
          .then((bitmap) => {
            pictures.current[index] = bitmap;
            invalidate();
          })
          // A picture that does not come is a card that is not there.
          .catch(() => undefined);
      });
    };

    /** Moves one card on by a frame; returns whether anything but the drift moved it. */
    const moveCard = (index: number, frame: HomeFrame, layout: Layout, intro: HeroIntro, pointed: number | null) => {
      const { now, dt, t, pointer, reducedMotion } = frame;
      const { hold, opening, time, gatherFrom, speed } = state.current;
      const card = state.current.cards[index];
      const mine = hold?.index === index;
      const opened = opening?.index === index;
      const settled = reducedMotion || (intro.startedAt !== null && intro.startedAt < 0);
      const arrived = reducedMotion
        ? 1
        : arrivedAt(now - Math.max(settled ? 0 : (intro.startedAt ?? now) + introStart(index), card.since));
      let moving = arrived < 1 && card.since < Infinity;

      if (mine && hold.dragged) {
        const follow = reducedMotion ? 1 : dampingFactor(dt, HAND);
        card.x += (hold.offset.x + hold.at.x - hold.from.x - card.x) * follow;
        card.y += (hold.offset.y + hold.at.y - hold.from.y - card.y) * follow;
        moving = true;
      } else if (card.thrown) {
        const seconds = (now - card.thrownFrom) / 1000;
        const place = reducedMotion ? { x: 0, y: 0, turn: 0 } : thrownAt(card.thrown, seconds);
        Object.assign(card, place);
        if (
          Math.abs(place.x) + Math.abs(place.y) + Math.abs(place.turn) * 100 < 0.2 &&
          (reducedMotion || seconds > 1)
        ) {
          card.thrown = null;
          card.x = card.y = card.turn = 0;
        }
        moving = true;
      }

      // Near the pointer a card turns its face to it; under it, it comes into focus and into its full colours.
      const before = card.place;
      const dx = before ? pointer.stage.x - before.x : 0;
      const dy = before ? pointer.stage.y - before.y : 0;
      const near = pointed !== null && before && (!hold || mine) ? answerTo(Math.hypot(dx, dy), before.width) : 0;
      const looked = opened || mine || pointed === index;
      const flying = !!card.thrown && Math.hypot(card.smear.x, card.smear.y) > smearOf({ x: FADED_SPEED, y: 0 }).x;
      const targets = [
        [card.yaw, near * TURN * clamp(dx / 210, -1, 1), 9, 0.75],
        [card.pitch, near * TURN * clamp(dy / 150, -1, 1), 9, 0.75],
        [card.flat, opened ? 1 : 0, 20, 1],
        [card.focus, looked ? 1 : 0, looked ? 13 : 6, 1],
        [card.colour, looked || flying ? 1 : 0, looked ? 13 : 4, 1]
      ] as const;
      for (const [part, target, rate, damping] of targets) {
        if (reducedMotion) part.value = target;
        else if (rested(part, target, 0.002)) continue;
        else {
          pull(part, target, rate, damping, dt);
          moving = true;
        }
      }

      const place = placeCard(
        CARDS[index],
        layout.homes[index],
        layout.ring,
        {
          time,
          t,
          pointer: reducedMotion ? UNTOUCHED : pointer.smoothed,
          gather: gatherAt((now - gatherFrom) / 1000)
        },
        {
          x: card.x,
          y: card.y,
          turn: card.turn,
          pitch: card.pitch.value,
          yaw: card.yaw.value,
          flat: smoothstep(clamp(card.flat.value)),
          focus: clamp(card.focus.value)
        },
        arrived
      );
      // What moves is drawn out along its way, and so, a little, is what a quick pointer passes.
      if (dt > 0 && !reducedMotion) {
        const own = before ? smearOf({ x: (place.x - before.x) / dt, y: (place.y - before.y) / dt }) : { x: 0, y: 0 };
        const passed = pointed !== null && !hold ? POINTER_PULL * near * (1 - clamp(card.focus.value)) : 0;
        const wantX = own.x + passed * speed.x;
        const wantY = own.y + passed * speed.y;
        const growing = Math.hypot(wantX, wantY) > Math.hypot(card.smear.x, card.smear.y);
        const follow = dampingFactor(dt, growing ? 22 : 7);
        card.smear.x += (wantX - card.smear.x) * follow;
        card.smear.y += (wantY - card.smear.y) * follow;
        if (Math.abs(card.smear.x) + Math.abs(card.smear.y) < 0.15) card.smear.x = card.smear.y = 0;
        else moving = true;
      }
      card.place = place;
      return moving;
    };

    return {
      opens: (x, y, target) => !state.current.hold?.dragged && !!cardUnder(x, y, target),
      covers: (point) => !!cardAt(point, true),
      gather() {
        const now = performance.now();
        if (now - state.current.gatherFrom > GATHER_SECONDS * 1000) state.current.gatherFrom = now;
        invalidate();
      },
      paint(frame, intro) {
        const { now, dt, t, geometry, pointer, reducedMotion } = frame;
        const current = state.current;
        current.t = t;
        if (t > FAR_FROM && renderer.current) {
          renderer.current.dispose();
          renderer.current = null;
        }
        const { startedAt } = intro;
        const wanted = t < NEAR_UNTIL && !current.without && !plain.current?.matches;
        if (wanted && !renderer.current) start();
        const cards = renderer.current;
        const playing = startedAt !== null && (reducedMotion || startedAt < 0 || now >= startedAt);
        if (wanted && cards && playing && !current.asked) load(geometry);
        const shown = !!cards && wanted && playing && t < ALL_GONE;
        for (const host of [under.current, over.current]) {
          if (host) style(host, 'visibility', shown ? 'visible' : 'hidden');
        }
        if (!cards || !shown) {
          current.moving = false;
          if (t >= ALL_GONE) current.hold = null;
          return;
        }
        if (!cards.ready()) return renderer.current ? now + ASK_MS : undefined;

        // One picture a frame goes to the graphics card.
        const next = pictures.current.findIndex((picture, i) => !!picture && !cards.has(i));
        const picture = pictures.current[next];
        if (picture) {
          cards.setPicture(next, picture);
          const card = current.cards[next];
          card.since = Math.min(card.since, now);
        }

        current.geometry = geometry;
        const layout = current.bleed === geometry.bleed ? current.layout : layOut(CARDS, geometry.bleed);
        current.bleed = geometry.bleed;
        current.layout = layout;
        if (dt > 0) {
          const follow = dampingFactor(dt, 14);
          const sped = smearOf({
            x: (pointer.stage.x - current.pointer.x) / dt,
            y: (pointer.stage.y - current.pointer.y) / dt
          });
          current.speed.x += ((pointer.on ? sped.x : 0) - current.speed.x) * follow;
          current.speed.y += ((pointer.on ? sped.y : 0) - current.speed.y) * follow;
        }
        current.pointer = pointer.stage;

        const input = `${pointer.stage.x} ${pointer.stage.y} ${t}`;
        if (input !== current.input) {
          current.input = input;
          current.active = now;
        }
        const pace = 1 - smoothstep(clamp((now - current.active - DRIFT_REST_MS) / DRIFT_SETTLE_MS));
        const drifting = !reducedMotion && pace > 0 && !current.calm;
        current.time = reducedMotion ? STILL_TIME : current.time + (current.calm ? 0 : dt * pace);

        const answering = pointer.on && !reducedMotion && t < ANSWER_UNTIL;
        const found = answering ? cardAt(pointer.stage, null) : null;
        const pointed = answering ? (found?.index ?? -1) : null;
        if (found) {
          // The glass spreads from where the card was touched, and goes back to where it was left.
          const card = current.cards[found.index];
          if (found.index !== current.pointed || card.focus.value > GLAZED) card.touch = found.grip;
        }
        if (pointed !== null && pointed >= 0 && pointed !== current.pointed) {
          // Its page is on the way before the click.
          void preloadPortfolioRoute(`/projects/${CARDS[pointed].project}`);
        }
        // They drift: one can come under a resting pointer, or leave it.
        if (current.pointed !== (pointed ?? -1)) lookAgain();
        current.pointed = pointed ?? -1;
        const gathering = now - current.gatherFrom < GATHER_SECONDS * 1000;
        let moving = !!picture || gathering;
        CARDS.forEach((_, i) => {
          moving = moveCard(i, frame, layout, intro, pointed) || moving;
        });

        const { width, height, dpr } = geometry.viewport;
        const drawn = `${t} ${width} ${height} ${current.detail} ${pointer.smoothed.x.toFixed(4)} ${pointer.smoothed.y.toFixed(4)}`;
        const changed = moving || drawn !== current.drawn;
        if (changed && current.moving && !reducedMotion) {
          // Two frames of movement in a row: the time between them is what a frame costs here.
          current.slow += (now - current.at - current.slow) / Math.min(++current.frames, SLOW_AFTER);
          if (current.frames >= SLOW_AFTER && current.slow > SLOW_MS && current.detail < DETAIL.length - 1) {
            current.detail++;
            current.frames = 0;
          }
        }
        if (changed || (drifting && now - current.at >= DRIFT_MS)) {
          if (!changed && !current.moving) {
            current.late += (now - current.at - current.late) / Math.min(++current.drifts, SLOW_AFTER);
            if (current.drifts >= SLOW_AFTER && current.late > DRIFT_SLOW_MS) {
              current.drifts = 0;
              if (current.detail < DETAIL.length - 1) current.detail++;
              else current.calm = true;
            }
          }
          current.moving = changed;
          current.drawn = drawn;
          current.at = now;
          const { density, samples } = DETAIL[current.detail];
          const ratio = Math.min(dpr, density);
          const all: DrawnCard[] = [];
          current.cards.forEach(({ place, smear, touch, focus, flat, colour: { value } }, index) => {
            if (!place || place.shown <= 0 || !cards.has(index)) return;
            const looked = clamp(value);
            const { depth } = CARDS[index];
            all.push({
              index,
              place,
              smear: { x: place.smear.x + smear.x, y: place.smear.y + smear.y },
              colour: lerp(lerp(...COLOURS, depth), 1, looked),
              light: lerp(lerp(...LIGHT, depth), 1, looked),
              touch,
              glass: clamp(focus.value) * (1 - clamp(flat.value))
            });
          });
          all.sort((a, b) => a.place.z - b.place.z);
          cards.draw(
            {
              width: Math.round(width * ratio),
              height: Math.round(height * ratio),
              scale: geometry.scale * ratio,
              offsetX: geometry.offsetX * ratio,
              offsetY: geometry.offsetY * ratio,
              samples
            },
            all.filter(({ index }) => !CARDS[index].before),
            all.filter(({ index }) => CARDS[index].before)
          );
        }
        const waiting = startedAt !== null && !reducedMotion && now < startedAt + introStart(CARDS.length);
        if (moving || waiting) return 'active';
        return drifting ? driftDemand(now) : undefined;
      }
    };
  });

  useLayoutEffect(() => {
    plain.current = matchMedia('(forced-colors: active), (prefers-contrast: more)');
    const held = pictures.current;
    return () => {
      renderer.current?.dispose();
      renderer.current = null;
      for (const picture of held) picture?.close();
      held.length = 0;
      state.current.asked = false;
    };
  }, []);

  const openCard = useEffectEvent((index: number) => {
    const image = copy.current;
    const { place } = state.current.cards[index];
    const { geometry } = state.current;
    if (!image || !place || !geometry) return;
    // The page's own picture stands exactly where the drawn one is held up, for the flight to take it from there.
    const { scale, offsetX, offsetY } = geometry;
    Object.assign(image.style, {
      left: `${offsetX + (place.x - place.width / 2) * scale}px`,
      top: `${offsetY + (place.y - place.height / 2) * scale}px`,
      width: `${place.width * scale}px`,
      height: `${place.height * scale}px`
    });
    onOpenProject(CARDS[index].project, image.naturalWidth ? image : null);
  });
  const cardUnderPress = useEffectEvent(cardUnder);

  useEffect(() => {
    let timer = 0;
    const release = onGrab<Hold>({
      take({ clientX, clientY, target }) {
        const current = state.current;
        if (current.opening || !current.geometry) return null;
        const found = cardUnderPress(clientX, clientY, target as Element | null);
        if (!found) return null;
        const at = clientToStage(current.geometry, { x: clientX, y: clientY });
        const { x, y } = current.cards[found.index];
        current.hold = { index: found.index, grip: found.grip, at, from: at, offset: { x, y }, dragged: false };
        if (copy.current) copy.current.src = pictureFile(CARDS[found.index].picture, true);
        invalidate();
        return current.hold;
      },
      move(hold, by) {
        const { geometry, cards } = state.current;
        if (!geometry) return;
        hold.at = { x: hold.from.x + by.x / geometry.scale, y: hold.from.y + by.y / geometry.scale };
        hold.dragged = true;
        cards[hold.index].thrown = null;
        invalidate();
      },
      drop({ index, grip }, _, speed) {
        const card = state.current.cards[index];
        const scale = state.current.geometry?.scale ?? 1;
        card.thrown = throwCard(card, { x: speed.x / scale, y: speed.y / scale }, grip, card.turn);
        card.thrownFrom = performance.now();
      },
      press({ index }) {
        state.current.opening = { index, at: performance.now() };
        const ready = copy.current?.decode().catch(() => undefined);
        timer = window.setTimeout(() => {
          void Promise.race([ready, new Promise((resolve) => setTimeout(resolve, DECODE_MS))]).then(() => {
            openCard(index);
            timer = window.setTimeout(() => {
              state.current.opening = null;
              invalidate();
            }, OPENED_MS);
          });
        }, OPEN_MS);
      },
      end() {
        state.current.hold = null;
        invalidate();
      }
    });
    return () => {
      window.clearTimeout(timer);
      release();
    };
  }, [invalidate]);

  return (
    <>
      <div className="cin-cards" ref={under} aria-hidden="true" />
      <div className="cin-cards is-before" ref={over} aria-hidden="true" />
      <img className="cin-card-copy" ref={copy} alt="" aria-hidden="true" />
    </>
  );
});
