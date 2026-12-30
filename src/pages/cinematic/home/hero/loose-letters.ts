import { clamp, easeInOutCubic, lerp } from '@/lib/cinematic/easing';
import { onGrab } from '@/lib/cinematic/grab';
import { pull, rested, spring } from '@/lib/cinematic/spring';
import { createTumble, type Piece, type Pose } from '@/lib/cinematic/tumble';
import type { Point } from '@/lib/cinematic/types';

import { CAPITAL_AT } from './name-box';

// The letters of the name can be knocked off the wall. One that is pressed comes off where it is held, falls, turns over
// its corners and lies on the floor of the window with the others; it can be picked up and thrown again. Left alone for
// a while they go back up, and as the film goes on the floor opens and they fall out of it. Lengths are in the window's
// pixels.

/** A letter in its place: the left of its box and the top of its capital, their size, and the size of the type. */
export interface LetterHome {
  readonly letter: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly size: number;
}

/** The corners of a letter without its dents, clockwise, as shares of its box; the rest are blocks. */
const BLOCK = [0.04, 0, 0.96, 0, 0.96, 1, 0.04, 1];
const CORNERS: Partial<Record<string, readonly number[]>> = {
  A: [0.28, 0, 0.72, 0, 0.99, 1, 0.01, 1],
  Y: [0.01, 0, 0.99, 0, 0.68, 1, 0.32, 1],
  L: [0.06, 0, 0.5, 0, 0.97, 0.8, 0.97, 1, 0.06, 1],
  I: [0.1, 0, 0.9, 0, 0.9, 1, 0.1, 1],
  O: [
    0.3, 0, 0.7, 0, 0.9, 0.07, 0.96, 0.22, 0.96, 0.78, 0.9, 0.93, 0.7, 1, 0.3, 1, 0.1, 0.93, 0.04, 0.78, 0.04, 0.22,
    0.1, 0.07
  ]
};

/** All speeds and the pull of the ground are in heights of a capital, a second. */
const GRAVITY = 13;
const HOPS = 3.1;
const SPINS = 2.4;
/** Left alone for so long, in ms, they go back up, one after another, each on its way for so long. */
const LIES_MS = 5600;
const APART_MS = 75;
const BACK_MS = 760;
/** Loose, the last letter hangs from its right corner by this much, in radians, and swings like that. */
const HANGS = -0.105;
const SWINGS = [8.5, 0.16] as const;
/** How often to look for the count in the corner, in ms, and the room left round it. */
const LOOKS_MS = 160;
const ROOM = 6;
/** The count says "15 more to find" for a moment: they make room for that at once, and before it comes. */
const SAYS_WIDTH = 150;

type State =
  | { readonly is: 'loose'; readonly piece: Piece }
  | { readonly is: 'hangs'; readonly angle: ReturnType<typeof spring> }
  | { readonly is: 'back'; readonly from: Pose; readonly at: number };

interface Loose {
  readonly index: number;
  readonly element: HTMLElement;
  /** The middle of its corners in its box. */
  readonly middle: Point;
  home: LetterHome;
  state: State;
  /** Where it was last drawn. */
  pose: Pose;
}

export interface LooseLetters {
  /** Whether a letter is off its place, so that the name leaves it out. */
  out(index: number): boolean;
  /** The last nail gives: a letter hangs loose from one corner. */
  hang(index: number): void;
  /** One frame on; true while anything moves. `open`: the floor has gone, as the film goes on. */
  step(frame: { now: number; dt: number; width: number; height: number; open: boolean }): boolean;
  /** All back in their places at once. */
  clear(): void;
  dispose(): void;
}

interface Options {
  /** Where they are drawn, over the whole window. */
  readonly layer: HTMLElement;
  /** A letter as it stands in the name now. */
  home(index: number): LetterHome;
  /** The letter of the name that a press falls on, or -1. */
  under(event: PointerEvent): number;
  /** One came off; `off` says which others are. */
  onOff(off: (index: number) => boolean): void;
  /** One is out of the window or up again, and stands in its place. */
  onBack(index: number, fell: boolean): void;
  readonly invalidate: () => void;
}

export function createLooseLetters({ layer, home, under, onOff, onBack, invalidate }: Options): LooseLetters {
  const tumble = createTumble();
  const loose = new Map<number, Loose>();
  let held: Loose | null = null;
  /** When they were last touched. */
  let touched = 0;
  /** The count in the corner of the window, once there is one: letters lie on it, and make way for it. */
  let count = '';
  let looked = 0;
  let timer = 0;

  const touch = () => {
    touched = performance.now();
    window.clearTimeout(timer);
    timer = window.setTimeout(invalidate, LIES_MS + 20);
    invalidate();
  };
  const cornersOf = ({ letter, width, height }: LetterHome) => {
    const shares = CORNERS[letter] ?? BLOCK;
    return Array.from({ length: shares.length / 2 }, (_, i) => ({
      x: shares[2 * i] * width,
      y: shares[2 * i + 1] * height
    }));
  };
  const poseOf = ({ state, home: { left, top, width }, middle }: Loose): Pose => {
    if (state.is === 'loose') return state.piece.pose();
    if (state.is === 'back') return state.from;
    // It hangs from its upper right corner.
    const [x, y] = [middle.x - width, middle.y];
    const [cos, sin] = [Math.cos(state.angle.value), Math.sin(state.angle.value)];
    return { x: left + width + x * cos - y * sin, y: top + x * sin + y * cos, angle: state.angle.value };
  };
  const put = (one: Loose, pose: Pose) => {
    one.pose = pose;
    const {
      element,
      middle,
      home: { size }
    } = one;
    const { x, y, angle } = pose;
    const [ox, oy] = [middle.x, middle.y + CAPITAL_AT * size];
    element.style.transform = `translate(${(x - ox).toFixed(2)}px,${(y - oy).toFixed(2)}px) rotate(${angle.toFixed(4)}rad)`;
  };

  const take = (index: number, state: (one: Omit<Loose, 'state' | 'pose'>) => State) => {
    const at = home(index);
    const corners = cornersOf(at);
    const middle = {
      x: corners.reduce((sum, { x }) => sum + x, 0) / corners.length,
      y: corners.reduce((sum, { y }) => sum + y, 0) / corners.length
    };
    const element = document.createElement('i');
    element.className = 'cin-loose';
    element.dataset.piece = at.letter;
    element.dataset.hover = '';
    element.dataset.glass = 'drop';
    Object.assign(element.style, {
      width: `${at.width}px`,
      height: `${at.size}px`,
      fontSize: `${at.size}px`,
      transformOrigin: `${middle.x}px ${middle.y + CAPITAL_AT * at.size}px`
    });
    layer.append(element);
    const one = { index, element, middle, home: at };
    const pose = { x: at.left + middle.x, y: at.top + middle.y, angle: 0 };
    const added: Loose = { ...one, state: state(one), pose };
    loose.set(index, added);
    put(added, poseOf(added));
    return added;
  };
  const fall = (one: Loose) => {
    const { x, y, angle } = one.pose;
    one.state = { is: 'loose', piece: tumble.add(cornersOf(one.home), { x, y }, angle) };
    onOff((index) => loose.get(index)?.state.is === 'loose');
    return one.state.piece;
  };
  /** Off the wall, or off the floor, wherever it is. */
  const pieceOf = (one: Loose) => (one.state.is === 'loose' ? one.state.piece : fall(one));
  const leave = (one: Loose, fell: boolean) => {
    if (one.state.is === 'loose') tumble.remove(one.state.piece);
    if (held === one) held = null;
    one.element.remove();
    loose.delete(one.index);
    onBack(one.index, fell);
  };

  const makeWay = (now: number, tall: number) => {
    if (now - looked < LOOKS_MS) return;
    looked = now;
    const box = document.querySelector('.finds[data-due="true"] > .finds-count')?.getBoundingClientRect();
    const next = box
      ? [box.right - Math.max(box.width, SAYS_WIDTH) - ROOM, box.top - tall, box.right + 200, box.bottom + 200]
      : [];
    if (next.join() === count) return;
    count = next.join();
    const [left, top, right, bottom] = next;
    tumble.block(
      box
        ? [
            { x: left, y: top },
            { x: right, y: top - (right - left) },
            { x: right, y: bottom },
            { x: left, y: bottom }
          ]
        : null
    );
  };

  const release = onGrab<{ one: Loose; at: Point }>({
    take(event) {
      const lying = [...loose.values()].find(({ element }) => element === event.target);
      const index = lying ? -1 : under(event);
      if (!lying && index < 0) return null;
      const one =
        lying ??
        take(index, ({ home: { left, top }, middle }) => ({
          is: 'back',
          from: { x: left + middle.x, y: top + middle.y, angle: 0 },
          at: 0
        }));
      const at = { x: event.clientX, y: event.clientY };
      pieceOf(one).hold(at);
      held = one;
      touch();
      return { one, at };
    },
    move({ one, at }, by) {
      if (one.state.is !== 'loose') return;
      one.state.piece.carry({ x: at.x + by.x, y: at.y + by.y });
      touch();
    },
    drop({ one }) {
      if (one.state.is === 'loose') one.state.piece.hold(null);
    },
    // Only pressed, it is knocked away from where it was hit.
    press({ one, at }) {
      if (one.state.is !== 'loose') return;
      const { piece } = one.state;
      const { x } = piece.pose();
      const { width, height } = one.home;
      const side = clamp((x - at.x) / (width / 2), -1, 1) || 0.3;
      piece.hold(null);
      piece.strike(at, { x: side * SPINS * height, y: -HOPS * height });
    },
    end() {
      held = null;
      touch();
    }
  });

  return {
    out: (index) => loose.has(index),
    hang(index) {
      if (loose.has(index)) return;
      take(index, () => ({ is: 'hangs', angle: spring() }));
      invalidate();
    },
    step({ now, dt, width, height, open }) {
      if (!loose.size) return false;
      const all = [...loose.values()].sort((a, b) => a.index - b.index);
      if (!held && !open && now - touched > LIES_MS) {
        const lying = all.filter(({ state }) => state.is === 'loose');
        lying.forEach((one, i) => {
          if (one.state.is !== 'loose') return;
          const from = one.state.piece.pose();
          tumble.remove(one.state.piece);
          one.state = { is: 'back', from, at: now + i * APART_MS };
        });
      }
      if (!open) makeWay(now, all[0].home.height);
      const unit = all[0].home.height;
      let moving = tumble.step(dt, { width, floor: height, gravity: GRAVITY * unit, open });
      for (const one of all) {
        const { state, middle } = one;
        if (state.is === 'hangs') {
          // It goes with the name, wherever that goes.
          one.home = home(one.index);
          pull(state.angle, HANGS, ...SWINGS, dt);
          if (!rested(state.angle, HANGS, 0.0006)) moving = true;
          put(one, poseOf(one));
        } else if (state.is === 'loose') {
          const pose = state.piece.pose();
          if (open && pose.y > height + one.home.height) leave(one, true);
          else put(one, pose);
        } else {
          moving = true;
          const share = clamp((now - state.at) / BACK_MS);
          const { left, top } = (one.home = home(one.index));
          const way = easeInOutCubic(share);
          put(one, {
            x: lerp(state.from.x, left + middle.x, way),
            y: lerp(state.from.y, top + middle.y, way),
            angle: state.from.angle * (1 - way)
          });
          if (share === 1) leave(one, false);
        }
      }
      return moving;
    },
    clear() {
      for (const one of [...loose.values()]) leave(one, false);
    },
    dispose() {
      window.clearTimeout(timer);
      release();
      for (const { element } of loose.values()) element.remove();
      loose.clear();
    }
  };
}
