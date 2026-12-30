import { forwardRef, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { lookAgain } from '@/components/motion/look-again';
import { clamp, dampingFactor, lerp, smoothstep } from '@/lib/cinematic/easing';
import { onGrab } from '@/lib/cinematic/grab';
import { driftDemand, type FrameDemand } from '@/lib/cinematic/scheduler';
import { clientToStage } from '@/lib/cinematic/stage';
import { HOME_TIMELINE } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point, StageGeometry } from '@/lib/cinematic/types';
import { preloadPortfolioRoute } from '@/lib/route-preload';

import { style } from '../frame-dom';
import { answer, drawn, type Hanging, moveTo, newHanging, touched } from '../pictures/hanging';
import { createPictureStage, pictureFile } from '../pictures/picture-stage';
import { CORNER, type DrawnCard, PRISM } from '../pictures/pictures-gl';
import { between, CENTRE, type Place, smearOf, touchPoint, turned } from '../pictures/place';
import { flightOf, inList, onTheWay, ROWS } from './cards-landing';
import {
  answerTo,
  arrivedAt,
  CARDS,
  GATHER_SECONDS,
  gatherAt,
  introStart,
  type Layout,
  layOut,
  openedAt,
  OPENS_EACH_MS,
  OPENS_MS,
  placeCard,
  type Throw,
  throwCard,
  thrownAt,
  UNTOUCHED
} from './cards-motion';
import type { HeroIntro } from './hero';

/** The list of projects, as its pictures hang in it now. */
export interface ListScene {
  /** For each project, how many rows it is from the middle, and how much of it shows. */
  readonly rows: readonly { readonly distance: number; readonly shown: number }[];
  /** The one the pointer is on, or -1. */
  readonly pointed: number;
  /** Where it is looked at from. */
  readonly eye: Point;
  /** The wave that runs down the picture in the middle as the list turns, -1 to 1, and how far it has run. */
  readonly wave: { readonly strength: number; readonly run: number };
}
/** Where the film has the cards. */
export interface CardsScene {
  /** How far the cards are on their way into the list, 0 to 1. */
  readonly flight: number;
  /** While it shows. */
  readonly list: ListScene | null;
}

/** A card of the loader's row as it stands on the window, from its middle. */
export interface RowCard {
  readonly slot: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface FloatingCardsHandle {
  /** Takes the loader's row over: from now on its cards are drawn here, and open into their places. False while the
   * pictures are not all there. */
  open(row: readonly RowCard[], now: number): boolean;
  paint(frame: HomeFrame, intro: HeroIntro, scene: CardsScene): FrameDemand;
  /** Whether this picture is drawn here; until then the page shows its own. */
  draws(picture: string): boolean;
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

/** The drift alone is drawn at most this often, in ms, and settles once nobody has moved for a while. */
const DRIFT_MS = 30;
const DRIFT_REST_MS = 45_000;
const DRIFT_SETTLE_MS = 5000;
/** The moment of the drift that still cards show. */
const STILL_TIME = 40;
/** How often to ask whether the shaders are ready. */
const ASK_MS = 60;

/** The cards answer the pointer up to this time of the film. */
const ANSWER_UNTIL = 0.12;
const NAME_GONE = HOME_TIMELINE.nameUp[1];
/** A card that is opened is first held up to the visitor for this long, then waits a little for its picture, and hangs
 * in its place again once the page has covered it. */
const OPEN_MS = 260;
const DECODE_MS = 200;
const OPENED_MS = 700;
/** The most a card turns to the pointer, in radians, and in the list, where it is large; and how it follows the hand,
 * per second. */
const TURN = 0.42;
const TURN_IN_LIST = 0.09;
const HAND = 26;
/** A thrown card keeps its full colours until it is this slow, in stage units a second. */
const FADED_SPEED = 130;
/** How much of its speed the pointer passes on to the cards round it. */
const POINTER_PULL = 0.5;
/** Screenshots are drawn a little under full white, so that the name stays the brightest thing; the far ones more. */
const LIGHT = [0.92, 0.76] as const;
/** How much of its colours a card has at rest, the near ones and the far ones: all of them when it is looked at. */
const COLOURS = [0.9, 0.65] as const;
/** And how much of both a picture of the list has a row away from its middle, where it has all. */
const BESIDE = { light: 0.42, colour: 0.7 } as const;
/** In the loader's row (loader.css), and how round a card is there. */
const IN_ROW = { light: 0.94, colour: 0.64, corner: 2 / 96 } as const;
/** How far their movement draws them out, round the name and in the list, and how far their colours part there: the
 * list is there to be read. */
const SPREAD = [0.6, 0.3] as const;
const PRISM_IN_LIST = 0.3;
/** The wave pushes the picture in the middle this far at most, in stage units. */
const WAVE_PUSH = 5;

const STANDS = { pitch: 0, yaw: 0, roll: 0 } as const;
const STILL = { x: 0, y: 0 } as const;

interface CardState extends Hanging {
  /** Where it was let go, and when. */
  thrown: Throw | null;
  thrownFrom: number;
  /** How far from home it is, and how far turned. */
  x: number;
  y: number;
  turn: number;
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

const newCard = (): CardState => ({ ...newHanging(), thrown: null, thrownFrom: 0, x: 0, y: 0, turn: 0 });

// The projects' pictures. They float in the dark round the name, hang still, sway, give to the pointer, and can be taken
// and thrown; a click opens the project. Then each flies into the list of projects and is its picture there.
export const FloatingCards = forwardRef<FloatingCardsHandle, FloatingCardsProps>(function FloatingCards(
  { invalidate, onOpenProject },
  ref
) {
  const under = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLImageElement>(null);
  const plain = useRef<MediaQueryList | null>(null);
  const [stage] = useState(() => createPictureStage(invalidate));
  const state = useRef({
    cards: CARDS.map(newCard),
    layout: layOut(CARDS, 0),
    bleed: 0,
    geometry: null as StageGeometry | null,
    /** Whether they can be taken now. */
    answers: false,
    hold: null as Hold | null,
    opening: null as { index: number; at: number } | null,
    gatherFrom: -Infinity,
    /** Where each card stood in the loader's row, and when it set off from there. */
    row: null as { readonly at: number; readonly places: readonly Place[] } | null,
    /** The card under the pointer in the last frame. */
    pointed: -1,
    /** The pointer's place in the last frame, and its speed, smoothed. */
    pointer: { x: 0, y: 0 },
    speed: { x: 0, y: 0 },
    /** What the cards were drawn for last. */
    drawn: '',
    time: STILL_TIME,
    input: '',
    active: 0
  });

  const cardAt = (point: Point, overName = false): { index: number; grip: Point } | null => {
    const { cards, answers } = state.current;
    if (!answers) return null;
    let found: { index: number; grip: Point; z: number } | null = null;
    cards.forEach(({ place }, index) => {
      if (!place || place.shown < 0.6 || (overName && !CARDS[index].byName)) return;
      const grip = touchPoint(place, point);
      if (grip && (!found || place.z > found.z)) found = { index, grip, z: place.z };
    });
    return found;
  };
  /** The card under a point of the window, where the page has nothing of its own to click there. */
  const cardUnder = (x: number, y: number, target: Element | null) => {
    const { geometry } = state.current;
    if (!geometry || !target?.closest('.cin-home-pin') || target.closest('a,button,.cin-loose')) return null;
    // The letters lie over the cards behind them.
    return cardAt(clientToStage(geometry, { x, y }), !!target.closest('.cin-hero-name'));
  };

  useImperativeHandle(ref, () => {
    /** A card's own movement: it follows the hand, or finds its way home from a throw. */
    const handle = (index: number, { now, dt, reducedMotion }: HomeFrame): boolean => {
      const { hold } = state.current;
      const card = state.current.cards[index];
      if (hold?.index === index && hold.dragged) {
        const follow = reducedMotion ? 1 : dampingFactor(dt, HAND);
        card.x += (hold.offset.x + hold.at.x - hold.from.x - card.x) * follow;
        card.y += (hold.offset.y + hold.at.y - hold.from.y - card.y) * follow;
        return true;
      }
      if (!card.thrown) return false;
      const seconds = (now - card.thrownFrom) / 1000;
      const place = reducedMotion ? { x: 0, y: 0, turn: 0 } : thrownAt(card.thrown, seconds);
      Object.assign(card, place);
      if (Math.abs(place.x) + Math.abs(place.y) + Math.abs(place.turn) * 100 < 0.2 && (reducedMotion || seconds > 1)) {
        card.thrown = null;
        card.x = card.y = card.turn = 0;
      }
      return true;
    };

    /** Moves one card on by a frame; returns whether anything but the drift moved it. */
    const moveCard = (
      index: number,
      frame: HomeFrame,
      layout: Layout,
      intro: HeroIntro,
      pointed: number | null,
      scene: CardsScene
    ) => {
      const row = ROWS[index];
      const flown = flightOf(scene.flight, row);
      const { now, dt, pointer, reducedMotion, geometry } = frame;
      const { hold, opening, time, gatherFrom, speed, row: loaded } = state.current;
      const card = state.current.cards[index];
      // The list has gone by.
      if (flown === 1 && !scene.list) {
        card.place = null;
        return false;
      }
      const mine = hold?.index === index;
      const pressed = opening?.index === index;
      const settled = reducedMotion || (intro.startedAt !== null && intro.startedAt < 0);
      const opened = loaded ? openedAt(now - loaded.at, CARDS[index].slot) : 1;
      const arrived =
        reducedMotion || flown > 0 || loaded
          ? 1
          : arrivedAt(now - Math.max(settled ? 0 : (intro.startedAt ?? now) + introStart(index), card.since));
      let moving = opened < 1 || (arrived < 1 && card.since < Infinity);
      moving = handle(index, frame) || moving;

      // Near the pointer a card turns its face to it; under it, it comes into focus and into its full colours.
      const { place: before } = card;
      const dx = before ? pointer.stage.x - before.x : 0;
      const dy = before ? pointer.stage.y - before.y : 0;
      const listed = flown === 1 && scene.list?.pointed === row;
      const near = pointed !== null && before && (!hold || mine) ? answerTo(Math.hypot(dx, dy), before.width) : 0;
      const looked = pressed || mine || pointed === index || listed;
      const turnsBy = listed ? TURN_IN_LIST : near * TURN;
      moving =
        answer(
          card,
          {
            yaw: turnsBy * clamp(dx / (listed ? 280 : 210), -1, 1),
            pitch: turnsBy * clamp(dy / (listed ? 165 : 150), -1, 1),
            flat: pressed ? 1 : 0,
            looked,
            lit: !!card.thrown && Math.hypot(card.smear.x, card.smear.y) > smearOf({ x: FADED_SPEED, y: 0 }).x
          },
          dt,
          reducedMotion
        ) || moving;

      const touch = { pitch: card.pitch.value, yaw: card.yaw.value, focus: clamp(card.focus.value) };
      const place = (): Place => {
        const own = () =>
          placeCard(
            CARDS[index],
            layout.homes[index],
            layout.ring,
            {
              time,
              pointer: reducedMotion ? UNTOUCHED : pointer.smoothed,
              gather: gatherAt((now - gatherFrom) / 1000)
            },
            { x: card.x, y: card.y, turn: card.turn, flat: smoothstep(clamp(card.flat.value)), ...touch },
            arrived
          );
        if (loaded && opened < 1) return between(loaded.places[index], own(), opened);
        if (flown <= 0) return own();
        const eye = scene.list?.eye ?? CENTRE;
        const { distance, shown } = scene.list?.rows[row] ?? { distance: row, shown: 1 };
        const hangs = inList(distance, row, shown, touch, geometry, eye);
        return onTheWay(own(), hangs, flown);
      };
      // What a quick pointer passes is drawn out a little too.
      const passed = pointed !== null && !hold ? POINTER_PULL * near * (1 - clamp(card.focus.value)) : 0;
      const next = place();
      const shown = before && next.shown <= 0 && before.shown <= 0;
      if (listed) {
        const at = touchPoint(next, pointer.stage);
        if (at) touched(card, at, card.focus.value < 0.05);
      }
      const push = { x: passed * speed.x, y: passed * speed.y };
      const spread = card.thrown || card.x || card.y ? 1 : lerp(...SPREAD, flown);
      return (moveTo(card, next, dt, reducedMotion, { push, spread }) && !shown) || moving;
    };

    /** How much of its colours and its light a card has now. */
    const tones = (index: number, scene: CardsScene, opened: number) => {
      const { depth } = CARDS[index];
      const row = ROWS[index];
      const afloat = {
        colour: lerp(IN_ROW.colour, lerp(...COLOURS, depth), opened),
        light: lerp(IN_ROW.light, lerp(...LIGHT, depth), opened)
      };
      if (scene.flight <= 0) return afloat;
      const flown = flightOf(scene.flight, row);
      const away = smoothstep(clamp(Math.abs(scene.list?.rows[row].distance ?? row)));
      return {
        colour: lerp(afloat.colour, lerp(1, BESIDE.colour, away), flown),
        light: lerp(afloat.light, lerp(1, BESIDE.light, away), flown)
      };
    };

    return {
      opens: (x, y, target) => !state.current.hold?.dragged && !!cardUnder(x, y, target),
      covers: (point) => !!cardAt(point, true),
      draws: (picture) => stage.has(picture),
      open(row, now) {
        const { geometry } = state.current;
        const places = CARDS.map(({ slot, picture }) => {
          const card = row.find((one) => one.slot === slot);
          if (!card || !geometry || !stage.has(picture)) return null;
          const { x, y } = clientToStage(geometry, card);
          const size = { width: card.width / geometry.scale, height: card.height / geometry.scale };
          return { x, y, z: 0, ...size, ...turned(STANDS), smear: STILL, blur: 0, shown: 1 };
        });
        if (places.some((place) => !place)) return false;
        state.current.row = { at: now, places: places.filter((place) => place !== null) };
        return true;
      },
      gather() {
        const now = performance.now();
        if (now - state.current.gatherFrom > GATHER_SECONDS * 1000) state.current.gatherFrom = now;
        invalidate();
      },
      paint(frame, intro, scene) {
        const { now, dt, t, geometry, pointer, reducedMotion } = frame;
        const current = state.current;
        const { startedAt } = intro;
        const afloat = scene.flight < 1;
        const wanted = (afloat || !!scene.list) && !plain.current?.matches;
        const playing = startedAt !== null && (reducedMotion || startedAt < 0 || now >= startedAt);
        const shown = wanted && (playing || !!current.row) && stage.open();
        const opening = !!current.row && now - current.row.at < OPENS_MS + 2 * OPENS_EACH_MS;
        current.answers = shown && !opening && scene.flight <= 0 && t < ANSWER_UNTIL;
        for (const host of [under.current, over.current]) {
          if (host) style(host, 'visibility', shown ? 'visible' : 'hidden');
        }
        current.geometry = geometry;
        // Under the loader everything is made ready for its row to be taken over.
        const early = wanted && startedAt === null && !reducedMotion && stage.open();
        if (shown || early) CARDS.forEach(({ picture, byName }) => stage.want(picture, true, byName));
        if (!shown) {
          if (early && stage.ready()) stage.hand(now);
          stage.rest();
          if (!afloat) current.hold = null;
          return;
        }
        if (!stage.ready()) return stage.without ? undefined : now + ASK_MS;
        let moving = stage.hand(now);
        current.cards.forEach((card, i) => (card.since = stage.since(CARDS[i].picture)));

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

        const input = `${pointer.stage.x} ${pointer.stage.y} ${frame.scrollUnits}`;
        if (input !== current.input) {
          current.input = input;
          current.active = now;
        }
        const pace = 1 - smoothstep(clamp((now - current.active - DRIFT_REST_MS) / DRIFT_SETTLE_MS));
        // In the list they hang still.
        const drifting = !reducedMotion && pace > 0 && !stage.calm && afloat;
        current.time = reducedMotion ? STILL_TIME : current.time + (stage.calm ? 0 : dt * pace);

        const answering = pointer.on && !reducedMotion && current.answers;
        const found = answering ? cardAt(pointer.stage) : null;
        const pointed = answering ? (found?.index ?? -1) : null;
        if (found) touched(current.cards[found.index], found.grip, found.index !== current.pointed);
        if (pointed !== null && pointed >= 0 && pointed !== current.pointed) {
          // Its page is on the way before the click.
          void preloadPortfolioRoute(`/projects/${CARDS[pointed].project}`);
        }
        // They drift: one can come under a resting pointer, or leave it.
        if (current.pointed !== (pointed ?? -1)) lookAgain();
        current.pointed = pointed ?? -1;
        moving = now - current.gatherFrom < GATHER_SECONDS * 1000 || moving;
        CARDS.forEach((_, i) => {
          moving = moveCard(i, frame, layout, intro, pointed, scene) || moving;
        });

        const { width, height } = geometry.viewport;
        const key = `${frame.scrollUnits} ${width} ${height} ${stage.detail} ${pointer.smoothed.x.toFixed(4)} ${pointer.smoothed.y.toFixed(4)} ${scene.list?.rows[0].distance ?? ''} ${scene.list?.wave.strength ?? 0}`;
        const changed = moving || key !== current.drawn;
        // Drawn for speed on the way, they are drawn once more for good when they have come to rest.
        const still = !changed && !drifting;
        if (changed || (still && stage.rough) || (drifting && now - stage.at >= DRIFT_MS)) {
          current.drawn = key;
          const behind: DrawnCard[] = [];
          const before: DrawnCard[] = [];
          current.cards.forEach((card, index) => {
            const { picture, byName, slot, focus } = CARDS[index];
            const row = ROWS[index];
            const wave = scene.list?.wave.strength ?? 0;
            const distance = Math.abs(scene.list?.rows[row].distance ?? 1);
            const opened = current.row ? openedAt(now - current.row.at, slot) : 1;
            const one = drawn(card, picture, tones(index, scene, opened), {
              focus,
              corner: lerp(IN_ROW.corner, CORNER, opened),
              prism: lerp(PRISM, PRISM_IN_LIST, flightOf(scene.flight, row)),
              wave: wave
                ? { push: WAVE_PUSH * wave * (1 - clamp(distance)), run: scene.list?.wave.run ?? 0 }
                : undefined
            });
            // Once the name has gone up nothing is left for it to be in front of.
            if (one && stage.has(picture)) (byName && t < NAME_GONE ? before : behind).push(one);
          });
          stage.draw(now, changed && !reducedMotion, geometry, behind, before, still);
          // The page is busy with more than these while it opens: that is no measure of what they cost.
          if (opening) stage.rest();
        }
        const waiting = startedAt !== null && !reducedMotion && now < startedAt + introStart(CARDS.length);
        if (moving || waiting || (changed && stage.rough && !drifting)) return 'active';
        return drifting ? driftDemand(now) : undefined;
      }
    };
  });

  useLayoutEffect(() => {
    plain.current = matchMedia('(forced-colors: active), (prefers-contrast: more)');
    if (under.current && over.current) stage.attach(under.current, over.current);
    return () => stage.dispose();
  }, [stage]);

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
          const late = new Promise((resolve) => {
            timer = window.setTimeout(resolve, DECODE_MS);
          });
          void Promise.race([ready, late]).then(() => {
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
