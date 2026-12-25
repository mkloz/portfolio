import { clamp, lerp, smoothstep } from '@/lib/cinematic/easing';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';

/** A project's picture on a window no wider than the stage. A wider one gives it room at the sides, and the whole
 * drum grows into it; reel.css works out the same growth for the pictures' own boxes. */
export const REEL_IMAGE_WIDTH = 560;
export const REEL_IMAGE_HEIGHT = 330;
/** From one picture on the drum to the next. */
export const REEL_PITCH = REEL_IMAGE_HEIGHT + 18;
const GROWTH = 1.25;
let growth = 1;
/** Follow the window: `grow` is how much larger the build is drawn on it. Returns how much larger the drum is. */
export const fitReel = ({ grow }: Pick<StageGeometry, 'grow'>) => (growth = 1 + GROWTH * (grow - 1));

/** Where the drum is looked at from: the middle of the stage, and to the side the pointer is on. */
const LEANS = [170, 90] as const;
export const reelEye = ({ pointer, reducedMotion }: Pick<HomeFrame, 'pointer' | 'reducedMotion'>) => ({
  x: 720 + (reducedMotion ? 0 : pointer.smoothed.x * LEANS[0]),
  y: 450 + (reducedMotion ? 0 : pointer.smoothed.y * LEANS[1])
});

/** The slight shrink of a picture away from the middle. */
export const reelShrink = (distance: number) => 1 - 0.032 * smoothstep(clamp(Math.abs(distance)));
/** The same with the drum's growth, for the first row: the finished build, scaled to stand in for a picture. */
export const reelScale = (distance: number) => growth * reelShrink(distance);
export const reelDim = (distance: number) => 0.62 * clamp(Math.abs(distance));
/** How much of its colour a picture has this far from the middle, in rows: all of it there, and most by the next row. */
const BESIDE_COLOR = 0.7;
export const reelColor = (distance: number) =>
  lerp(1, BESIDE_COLOR, smoothstep(clamp((Math.abs(distance) - 0.05) / 0.65)));

const bend = (x: number) => (Math.min(80, 14 * x + 4 * x * x) * Math.PI) / 180;
/** Where a picture stands on the drum this many rows from the middle; `pitch` is one row's height. */
export function reelDrum(distance: number, pitch: number) {
  const absolute = Math.abs(distance),
    sign = distance < 0 ? -1 : 1;
  if (absolute < 1e-4) return { y: 450, z: 0, angle: 0 };
  const x = Math.min(absolute, 3.2),
    count = Math.max(2, Math.ceil(x / 0.04)),
    step = x / count;
  let y = 0,
    z = 0;
  for (let i = 0; i < count; i++) {
    const angle = bend((i + 0.5) * step);
    y += Math.cos(angle) * step;
    z += Math.sin(angle) * step;
  }
  return { y: 450 + sign * pitch * y, z: -pitch * z, angle: (-sign * bend(x) * 180) / Math.PI };
}
