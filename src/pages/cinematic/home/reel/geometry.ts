import { clamp, dampingFactor, lerp, smoothstep } from '@/lib/cinematic/easing';
import type { HomeFrame } from '@/lib/cinematic/types';

export const REEL_IMAGE_WIDTH = 468;
export const REEL_IMAGE_HEIGHT = 320;
export const REEL_IMAGE_TOP = 450 - REEL_IMAGE_HEIGHT / 2;
export const reelScale = (distance: number) => 1 - 0.032 * smoothstep(clamp(Math.abs(distance)));
export const reelDim = (distance: number) => 0.62 * clamp(Math.abs(distance));

// Settle only the visual position. Small wheel or trackpad gestures still accumulate on the native scroll axis.
export function createReelPosition() {
  let lastTarget = -1,
    changedAt = 0,
    offset = 0;
  return (
    raw: number,
    inList: boolean,
    {
      targetUnits,
      scrollUnits,
      now,
      reducedMotion,
      dt
    }: Pick<HomeFrame<unknown>, 'targetUnits' | 'scrollUnits' | 'now' | 'reducedMotion' | 'dt'>
  ) => {
    if (lastTarget !== targetUnits) {
      changedAt = now;
      lastTarget = targetUnits;
    }
    const resting = reducedMotion || (now - changedAt >= 160 && Math.abs(targetUnits - scrollUnits) < 0.03);
    const correction = Math.round(raw) - raw;
    const target = resting ? correction : 0;
    offset = !inList
      ? 0
      : reducedMotion || Math.abs(target - offset) < 0.0005
        ? target
        : lerp(offset, target, dampingFactor(dt, resting ? 18 : 24));
    return { index: raw + offset, moving: inList && (offset !== target || (!resting && correction !== 0)) };
  };
}
