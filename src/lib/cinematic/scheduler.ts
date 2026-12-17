import { clamp } from './easing';
import type { FrameTiming } from './types';

/** Drivers use the same monotonic clock for now and RAF timestamps, and invoke callbacks asynchronously. */
export interface AnimationDriver {
  now(): number;
  requestFrame(callback: (now: number) => void): number;
  cancelFrame(handle: number): void;
  setTimer(callback: () => void, delay: number): number;
  clearTimer(handle: number): void;
}

/** Return 'active' for the next frame, an absolute deadline for sparse work, or nothing to park. */
export type FrameDemand = 'active' | number | void;

/** How long after a frame to wake for a slow, steady drift that nothing else is moving. The next frame then falls on
 * the screen's following refresh: 30 frames a second on a 60 Hz screen, which keeps a drift of a fraction of a pixel
 * a frame looking smooth for half the work. */
const DRIFT_WAKE_MS = 25;

/** The demand for a frame that only drifts. */
export const driftDemand = (now: number): FrameDemand => now + DRIFT_WAKE_MS;

export interface AnimationRegistration<Inputs> {
  /** Cache fresh event/layout inputs and wake only this participant. */
  setInputs(inputs: Inputs): void;
  invalidate(): void;
  dispose(): void;
}

interface SchedulerOptions {
  visible?: boolean;
  reducedMotion?: boolean;
}

interface Participant {
  draw: (timing: FrameTiming) => FrameDemand;
  dirty: boolean;
  wakeAt: number;
  last: number | undefined;
  firstFrame: number;
}

type PendingWork = { kind: 'frame'; id: number } | { kind: 'timer'; id: number; wakeAt: number };

// A long device frame must not destabilize the source's scroll spring.
const MAX_DELTA_SECONDS = 0.05;

export function createAnimationScheduler(driver: AnimationDriver, options: SchedulerOptions = {}) {
  const participants = new Set<Participant>();
  let visible = options.visible ?? true;
  let reducedMotion = options.reducedMotion ?? false;
  let disposed = false;
  let drawing = false;
  let frame = 0;
  let visibilityVersion = 0;
  let pending: PendingWork | undefined;

  function cancelPending() {
    const work = pending;
    pending = undefined;
    if (work?.kind === 'frame') driver.cancelFrame(work.id);
    if (work?.kind === 'timer') driver.clearTimer(work.id);
  }

  function schedule() {
    if (disposed || !visible || drawing) return;

    let wakeAt = Infinity;
    for (const participant of participants) {
      wakeAt = Math.min(wakeAt, participant.dirty ? -Infinity : participant.wakeAt);
    }

    if (wakeAt === Infinity) {
      cancelPending();
      return;
    }

    const now = driver.now();
    if (wakeAt <= now) {
      if (pending?.kind === 'frame') return;
      cancelPending();
      const work: PendingWork = { kind: 'frame', id: 0 };
      work.id = driver.requestFrame((now) => {
        if (work !== pending) return;
        pending = undefined;
        drawFrame(now);
      });
      pending = work;
      return;
    }

    if (pending?.kind === 'timer' && pending.wakeAt === wakeAt) return;
    cancelPending();
    const work: PendingWork = { kind: 'timer', id: 0, wakeAt };
    work.id = driver.setTimer(
      () => {
        if (work !== pending) return;
        pending = undefined;
        schedule();
      },
      Math.ceil(wakeAt - now)
    );
    pending = work;
  }

  function drawFrame(now: number) {
    const version = visibilityVersion;
    const frameReducedMotion = reducedMotion;
    frame++;
    drawing = true;
    try {
      for (const participant of participants) {
        if (disposed || version !== visibilityVersion) break;
        if (participant.firstFrame > frame || (!participant.dirty && participant.wakeAt > now)) continue;

        participant.dirty = false;
        participant.wakeAt = Infinity;
        const dt = participant.last === undefined ? 0 : clamp((now - participant.last) / 1000, 0, MAX_DELTA_SECONDS);
        participant.last = now;
        const demand = participant.draw({ now, dt, reducedMotion: frameReducedMotion });

        if (version !== visibilityVersion || !participants.has(participant)) continue;
        if (demand === 'active') participant.wakeAt = -Infinity;
        else if (typeof demand === 'number' && Number.isFinite(demand)) participant.wakeAt = demand;
        else if (!participant.dirty) participant.last = undefined;
      }
    } finally {
      drawing = false;
      if (frameReducedMotion !== reducedMotion) invalidate();
      else schedule();
    }
  }

  function register<Inputs>(
    draw: (timing: FrameTiming, inputs: Inputs) => FrameDemand,
    initialInputs: Inputs
  ): AnimationRegistration<Inputs> {
    let inputs = initialInputs;
    const participant: Participant = {
      draw: (timing) => draw(timing, inputs),
      dirty: true,
      wakeAt: Infinity,
      last: undefined,
      firstFrame: frame + 1
    };
    if (!disposed) {
      participants.add(participant);
      schedule();
    }

    function invalidateParticipant() {
      if (!participants.has(participant)) return;
      participant.dirty = true;
      schedule();
    }

    return {
      setInputs(next: Inputs) {
        inputs = next;
        invalidateParticipant();
      },
      invalidate: invalidateParticipant,
      dispose() {
        participants.delete(participant);
        schedule();
      }
    };
  }

  function invalidate() {
    for (const participant of participants) participant.dirty = true;
    schedule();
  }

  return {
    register,
    invalidate,
    setVisible(next: boolean) {
      if (disposed || visible === next) return;
      visible = next;
      visibilityVersion++;
      for (const participant of participants) participant.last = undefined;
      if (visible) invalidate();
      else cancelPending();
    },
    setReducedMotion(next: boolean) {
      if (disposed || reducedMotion === next) return;
      reducedMotion = next;
      // All participants in a frame share one preference snapshot.
      if (!drawing) invalidate();
    },
    dispose() {
      disposed = true;
      cancelPending();
      participants.clear();
    }
  };
}
