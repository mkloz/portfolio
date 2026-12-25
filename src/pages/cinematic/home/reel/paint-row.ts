import { clamp, easeInOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';

import { attribute, setInert, style } from '../frame-dom';
import { reelDim, reelDrum, reelShrink } from './geometry';

const WORD_STAGGER_MS = 12;
const WORD_FADE_MS = 270;
/** A project's text lights up and dims over this long, and one that is left behind is gone in the other. */
const LIGHTS_MS = 420;
const LEAVES_MS = 240;
const ACTIONS_AFTER_MS = 50;
const ACTION_STAGGER_MS = 55;
const ACTION_FADE_MS = 330;
/** The words stand closer than the pictures, by this share, so that the neighbours' titles stay in the window. */
const TEXT_PITCH = 0.86;
/** The greys of a title and of its year, dimmed and lit. */
const TITLE_GREYS = [112, 255] as const;
const YEAR_GREYS = [108, 176] as const;
const grey = ([dim, lit]: readonly [number, number], share: number) => {
  const tone = Math.round(lerp(dim, lit, share));
  return `rgb(${tone} ${tone} ${tone})`;
};

export type ReelRowNodes = NonNullable<ReturnType<typeof findRow>>;

/** The parts of a row that the film moves. */
export function findRow(row: HTMLElement) {
  const text = row.querySelector<HTMLElement>('.wt');
  if (!text) return null;
  const image = row.querySelector<HTMLElement>('.wimg');
  const within = (root: HTMLElement | null, selector: string) =>
    root ? Array.from(root.querySelectorAll<HTMLElement>(selector)) : [];
  return {
    image,
    text,
    title: text.querySelector('b'),
    year: text.querySelector('em'),
    words: within(text, '.wt-word'),
    /** The description itself, unseen over the words drawn for its reveal; it highlights once every word shows. */
    copy: text.querySelector<HTMLElement>('p .selection-copy'),
    actions: within(text, '.wact > a, .wact .wib'),
    act: text.querySelector<HTMLElement>('.wact'),
    /** Each layer's colour picture: the sharp one, then the two blurred copies. */
    colors: within(image, '.reel-layer .c'),
    dim: image?.querySelector<HTMLElement>('.reel-dim') ?? null,
    layers: within(image, '.reel-layer')
  };
}

/** A picture on the drum, `distance` rows from the middle. `filter` bends it while the wave runs through it. */
export function paintPicture(
  { image, colors, dim, layers }: ReelRowNodes,
  {
    distance,
    pitch,
    shown,
    pressable,
    filter,
    color
  }: { distance: number; pitch: number; shown: number; pressable: boolean; filter: string; color: number }
) {
  if (!image) return;
  const far = Math.abs(distance);
  style(image, 'opacity', String(shown));
  style(image, 'pointerEvents', pressable ? 'auto' : 'none');
  style(image, 'filter', filter);
  // A picture out of sight keeps what it last showed; the frame that brings it back writes the rest.
  if (shown <= 0) return;
  const { y, z, angle } = reelDrum(distance, pitch);
  style(
    image,
    'transform',
    angle
      ? `translateY(${(y - 450).toFixed(2)}px) translateZ(${z.toFixed(1)}px) rotateX(${angle.toFixed(2)}deg) scale(${reelShrink(distance).toFixed(4)})`
      : 'none'
  );
  style(image, 'zIndex', String(20 - Math.round(far * 4)));
  const blur = Math.max(0, (far - 1.1) * 5);
  const layerShown = [1, clamp(blur / 4.5), clamp((blur - 4.5) / 4.5)];
  if (layers[1]) style(layers[1], 'opacity', String(layerShown[1]));
  if (layers[2]) style(layers[2], 'opacity', String(layerShown[2]));
  if (dim) style(dim, 'opacity', String(reelDim(distance).toFixed(3)));
  // A blurred copy's colour matters only while the copy shows.
  colors.forEach((layer, i) => {
    if (layerShown[i] > 0) style(layer, 'opacity', color.toFixed(3));
  });
}

interface TextMoment {
  readonly now: number;
  readonly reducedMotion: boolean;
  readonly distance: number;
  readonly pitch: number;
  /** How much of it the film shows; near the middle or not is worked out here. */
  readonly clearing: number;
  readonly pressable: boolean;
  /** Since when it has been the one in the middle, or since when it no longer is; null for the others. */
  readonly arrived: number | null;
  readonly left: number | null;
  /** The first project's text is whole from the moment the reel brings it in: no fade-up and no word-by-word reveal. It
   * still dims like the others once another project takes over. */
  readonly settled: boolean;
}

/** A project's words beside its picture. Those of the project in the middle light up and come in word by word. */
export function paintText(row: ReelRowNodes, moment: TextMoment) {
  const { text, title, year, words, copy, actions, act } = row;
  const { now, reducedMotion, distance, pitch, clearing, pressable, arrived, left, settled } = moment;
  const far = Math.abs(distance);
  const focus = clamp(1 - far);
  const shown = (1 - segmentProgress(far, 1.4, 2)) * clearing;
  /** How much of `duration` has passed since then. */
  const ramp = (since: number, duration: number) => (reducedMotion ? 1 : clamp((now - since) / duration));
  /** How far one of its parts has come in, this long after the project arrived. */
  const partIn = (after: number, duration: number) => {
    if (settled) return 1;
    if (arrived !== null) return ramp(arrived + after, duration);
    return left === null ? 0 : 1 - ramp(left, LEAVES_MS);
  };

  style(text, 'opacity', String(shown));
  style(text, 'pointerEvents', pressable ? 'auto' : 'none');
  // Words out of sight keep what they last showed; the links stay inert or not regardless.
  if (shown > 0) {
    const y = distance * TEXT_PITCH * pitch - 18 * (1 - focus);
    style(text, 'transform', `translateY(calc(${y.toFixed(2)}px - ${(50 * focus).toFixed(2)}%))`);
    const lit = settled
      ? 1
      : arrived !== null
        ? easeInOutCubic(ramp(arrived, LIGHTS_MS))
        : left !== null
          ? 1 - easeInOutCubic(ramp(left, LIGHTS_MS))
          : 0;
    // Dimmed by colour rather than transparency, so a selection over them is as bright as anywhere.
    if (title) style(title, 'color', grey(TITLE_GREYS, lit));
    if (year) style(year, 'color', grey(YEAR_GREYS, lit));
    words.forEach((word, i) => style(word, 'opacity', String(partIn(i * WORD_STAGGER_MS, WORD_FADE_MS))));
    const whole = settled || (arrived !== null && partIn((words.length - 1) * WORD_STAGGER_MS, WORD_FADE_MS) === 1);
    if (copy) attribute(copy, 'data-hold', String(!whole));
  }
  actions.forEach((action, i) => {
    const there = partIn(words.length * WORD_STAGGER_MS + ACTIONS_AFTER_MS + i * ACTION_STAGGER_MS, ACTION_FADE_MS);
    style(action, 'opacity', String(there));
    style(action, 'visibility', there > 0.002 ? 'visible' : 'hidden');
    setInert(action, there <= 0.002);
  });
  if (act) setInert(act, arrived === null || !pressable);
}
