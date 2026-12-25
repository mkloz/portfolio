import { clamp, easeInOutCubic, easeOutCubic, smoothstep } from '@/lib/cinematic/easing';

/** A stroke that stops short closes its cut over this length, as a crack does. */
const HINGE = 90;
export const OPEN_MS = 170;
const HOLD_MS = 420;
const HEAL_MS = 720;

/** From 0 to 1 and gently at both ends, whatever it is given. */
export const smooth = (t: number) => smoothstep(clamp(t));

/** A cut: a line from a point in a direction, and across it. */
export interface Slice {
  ax: number;
  ay: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  /** How far along its line the blade had come, and when. */
  passes: { along: number; at: number }[];
  /** When the blade left the cut; -1 while it is still cutting. */
  endedAt: number;
  /** How long it stands open. */
  hold: number;
  /** How far of it has gone through the figure. */
  through: number;
  /** Whether it has been counted towards a combo, and whether it completed one. */
  counted: boolean;
  combo: boolean;
}

/** A cut that starts at one point, at a time, towards another. */
export const newSlice = (ax: number, ay: number, toX: number, toY: number, at: number, hold = HOLD_MS): Slice => {
  const length = Math.hypot(toX - ax, toY - ay);
  const dx = (toX - ax) / length;
  const dy = (toY - ay) / length;
  return {
    ax,
    ay,
    dx,
    dy,
    nx: -dy,
    ny: dx,
    passes: [{ along: 0, at }],
    endedAt: -1,
    hold,
    through: 0,
    counted: false,
    combo: false
  };
};

/** How far along its line the blade has come. */
export const tipOf = ({ passes }: Slice) => passes[passes.length - 1];

/** A cut that has closed again all along its line. */
export const isHealed = (slice: Slice, now: number) =>
  slice.endedAt >= 0 && now - tipOf(slice).at > OPEN_MS + slice.hold + HEAL_MS;

/** How far a cut stands open where the blade passed `age` ms ago: it opens at once, holds, and knits back. */
export const cutOpening = (age: number, hold: number) => {
  if (age <= 0 || age >= OPEN_MS + hold + HEAL_MS) return 0;
  if (age < OPEN_MS) return easeOutCubic(age / OPEN_MS);
  if (age < OPEN_MS + hold) return 1;
  return 1 - easeInOutCubic((age - OPEN_MS - hold) / HEAL_MS);
};

/** How much of the cut reaches a point `along` its line: all of it where the blade went, tapering past its ends. */
export const cutReach = (slice: Slice, along: number) => {
  const first = slice.passes[0].along;
  const last = tipOf(slice).along;
  if (along < first) return smooth(1 - (first - along) / HINGE);
  if (along > last) return slice.endedAt >= 0 ? smooth(1 - (along - last) / HINGE) : 0;
  return 1;
};

/** When the blade reached `along` on a cut; past its tip while it is still cutting, not yet. */
export const passedAt = (slice: Slice, along: number) => {
  const { passes } = slice;
  const first = passes[0];
  const last = tipOf(slice);
  if (along <= first.along) return first.at;
  if (along >= last.along) return slice.endedAt >= 0 ? last.at : Number.POSITIVE_INFINITY;
  let low = 0;
  let high = passes.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (passes[middle].along <= along) low = middle;
    else high = middle;
  }
  const a = passes[low];
  const b = passes[high];
  return a.at + ((along - a.along) / Math.max(1e-6, b.along - a.along)) * (b.at - a.at);
};
