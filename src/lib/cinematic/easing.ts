export type TimeRange = readonly [start: number, end: number];

export function clamp(value: number, min = 0, max = 1): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

export function segmentProgress(time: number, start: number, end: number): number {
  return clamp((time - start) / (end - start));
}

export function easeInOutCubic(progress: number): number {
  return progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
}

export function easeOutCubic(progress: number): number {
  return 1 - Math.pow(1 - progress, 3);
}

export function easeOutExpo(progress: number): number {
  return progress >= 1 ? 1 : 1 - Math.pow(2, -10 * progress);
}

/** Slow out of rest, fast through the middle, slow into place: the reference loader's flight. */
export function easeInOutExpo(progress: number): number {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  return progress < 0.5 ? Math.pow(2, 20 * progress - 10) / 2 : (2 - Math.pow(2, -20 * progress + 10)) / 2;
}

export function smoothstep(progress: number): number {
  return progress * progress * (3 - 2 * progress);
}

export function easeSegment(time: number, [start, end]: TimeRange): number {
  return easeInOutCubic(segmentProgress(time, start, end));
}

/** Used by the project beats that snap at the halfway point of a segment. */
export function snapProgress(progress: number, reducedMotion: boolean): number {
  return reducedMotion ? (progress >= 0.5 ? 1 : 0) : progress;
}

export function dampingFactor(dt: number, rate: number): number {
  return 1 - Math.exp(-dt * rate);
}
