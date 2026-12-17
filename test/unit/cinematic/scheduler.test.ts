import { describe, expect, it } from 'vitest';

import { type AnimationDriver, createAnimationScheduler, driftDemand } from '@/lib/cinematic/scheduler';
import type { FrameTiming } from '@/lib/cinematic/types';

function fakeClock() {
  let now = 0;
  let nextId = 0;
  const frames = new Map<number, (timestamp: number) => void>();
  const timers = new Map<number, { due: number; callback: () => void }>();
  const driver: AnimationDriver = {
    now: () => now,
    requestFrame(callback) {
      const id = nextId++;
      frames.set(id, callback);
      return id;
    },
    cancelFrame: (id) => frames.delete(id),
    setTimer(callback, delay) {
      const id = nextId++;
      timers.set(id, { due: now + delay, callback });
      return id;
    },
    clearTimer: (id) => timers.delete(id)
  };

  function advanceTo(timestamp: number) {
    now = timestamp;
    for (const [id, timer] of timers) {
      if (timer.due > now) continue;
      timers.delete(id);
      timer.callback();
    }
  }

  return {
    driver,
    frames,
    timers,
    advanceTo,
    drawAt(timestamp: number) {
      advanceTo(timestamp);
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback(now));
    }
  };
}

describe('cinematic animation scheduler', () => {
  it('coalesces registration and invalidation into one frame with the latest cached inputs', () => {
    const clock = fakeClock();
    const scheduler = createAnimationScheduler(clock.driver);
    const draws: [number, number, string][] = [];
    const draw = ({ now, dt }: FrameTiming, label: string) => {
      draws.push([now, dt, label]);
    };
    const home = scheduler.register<string>(draw, 'home old');
    scheduler.register(draw, 'project');
    home.setInputs('home new');
    scheduler.invalidate();
    scheduler.invalidate();

    expect(clock.frames.size).toBe(1);
    clock.drawAt(16);
    expect(draws).toEqual([
      [16, 0, 'home new'],
      [16, 0, 'project']
    ]);
    expect(clock.frames.size).toBe(0);
    expect(clock.timers.size).toBe(0);

    home.invalidate();
    clock.drawAt(816);
    expect(draws.slice(2)).toEqual([[816, 0, 'home new']]);
  });

  it('shares continuous frames and never lets a sparse wake redraw an idle participant', () => {
    const clock = fakeClock();
    const scheduler = createAnimationScheduler(clock.driver);
    const deltas: number[] = [];
    const grainTimes: number[] = [];
    scheduler.register(({ dt }) => {
      deltas.push(dt);
      if (deltas.length < 3) return 'active';
    }, undefined);
    scheduler.register(({ now }) => {
      grainTimes.push(now);
      return now + 71;
    }, undefined);

    clock.drawAt(16);
    expect(clock.frames.size).toBe(1);
    expect(clock.timers.size).toBe(0);
    clock.drawAt(32);
    clock.drawAt(86);
    expect(deltas).toEqual([0, 0.016, 0.05]);
    expect(grainTimes).toEqual([16]);
    expect(clock.frames.size).toBe(0);
    expect(clock.timers.size).toBe(1);
    clock.advanceTo(87);
    expect(clock.frames.size).toBe(1);
    expect(clock.timers.size).toBe(0);
    clock.drawAt(96);
    expect(grainTimes).toEqual([16, 96]);
    expect(deltas).toHaveLength(3);
    scheduler.dispose();
    expect(clock.timers.size).toBe(0);
  });

  it('replaces the earliest deadline when input wakes or removes a sparse participant', () => {
    const clock = fakeClock();
    const scheduler = createAnimationScheduler(clock.driver);
    const draws: string[] = [];
    const draw = (_: FrameTiming, input: { name: string; due: number }) => {
      draws.push(input.name);
      return input.due;
    };
    const slow = scheduler.register(draw, { name: 'slow', due: 500 });
    const fast = scheduler.register(draw, { name: 'fast', due: 100 });
    clock.drawAt(16);
    expect([...clock.timers.values()].map((timer) => timer.due)).toEqual([100]);
    fast.dispose();
    expect([...clock.timers.values()].map((timer) => timer.due)).toEqual([500]);

    slow.setInputs({ name: 'new input', due: 200 });
    expect(clock.timers.size).toBe(0);
    expect(clock.frames.size).toBe(1);
    clock.drawAt(32);
    expect(draws).toEqual(['slow', 'fast', 'new input']);
    expect([...clock.timers.values()].map((timer) => timer.due)).toEqual([200]);
  });

  it('cancels hidden frames and timers and restarts each participant with a zero delta', () => {
    const clock = fakeClock();
    const scheduler = createAnimationScheduler(clock.driver);
    const home: FrameTiming[] = [];
    const grain: FrameTiming[] = [];
    const registration = scheduler.register((timing, active: boolean) => {
      home.push(timing);
      if (active) return 'active';
    }, true);
    scheduler.register((timing) => {
      grain.push(timing);
      return timing.now + 100;
    }, undefined);

    clock.drawAt(16);
    clock.drawAt(32);
    const staleFrame = [...clock.frames.values()][0];
    scheduler.setVisible(false);
    expect(clock.frames.size).toBe(0);
    expect(clock.timers.size).toBe(0);
    registration.setInputs(false);
    clock.advanceTo(5000);
    expect(home.map(({ dt }) => dt)).toEqual([0, 0.016]);

    scheduler.setVisible(true);
    staleFrame(5000);
    expect(clock.frames.size).toBe(1);
    clock.drawAt(5016);
    expect(home.slice(2)).toEqual([{ now: 5016, dt: 0, reducedMotion: false }]);
    expect(grain.slice(1)).toEqual([{ now: 5016, dt: 0, reducedMotion: false }]);
    expect(clock.timers.size).toBe(1);
    scheduler.setVisible(false);
    expect(clock.frames.size).toBe(0);
    expect(clock.timers.size).toBe(0);
    clock.drawAt(6000);
    expect(grain).toHaveLength(2);
  });

  it('notifies participants once per reduced-motion change, including on a first visible frame', () => {
    const clock = fakeClock();
    const scheduler = createAnimationScheduler(clock.driver, { visible: false, reducedMotion: true });
    const preferences: boolean[] = [];
    scheduler.register(({ reducedMotion }) => {
      preferences.push(reducedMotion);
    }, undefined);
    expect(clock.frames.size).toBe(0);
    scheduler.setVisible(true);
    clock.drawAt(16);
    expect(preferences).toEqual([true]);
    scheduler.setReducedMotion(true);
    expect(clock.frames.size).toBe(0);
    scheduler.setReducedMotion(false);
    clock.drawAt(32);
    expect(preferences).toEqual([true, false]);
    expect(clock.frames.size).toBe(0);
  });

  it('gives both active and parked participants the next preference snapshot together', () => {
    const clock = fakeClock();
    const scheduler = createAnimationScheduler(clock.driver);
    const preferences: [string, boolean][] = [];
    const first = scheduler.register(({ reducedMotion }, requestReduction: boolean) => {
      preferences.push(['first', reducedMotion]);
      if (requestReduction) scheduler.setReducedMotion(true);
    }, false);
    scheduler.register(({ reducedMotion }) => {
      preferences.push(['second', reducedMotion]);
    }, undefined);
    clock.drawAt(16);
    first.setInputs(true);
    clock.drawAt(32);
    clock.drawAt(48);
    expect(preferences).toEqual([
      ['first', false],
      ['second', false],
      ['first', false],
      ['first', true],
      ['second', true]
    ]);
    expect(clock.frames.size).toBe(0);
  });

  it('starts a registration created during drawing on the following frame', () => {
    const clock = fakeClock();
    const scheduler = createAnimationScheduler(clock.driver);
    const draws: string[] = [];
    const home = scheduler.register((_, current: string) => {
      draws.push(current);
      if (current === 'home') {
        scheduler.register(() => {
          draws.push('project');
        }, undefined);
        home.setInputs('home after invalidation');
      }
    }, 'home');

    clock.drawAt(16);
    expect(draws).toEqual(['home']);
    expect(clock.frames.size).toBe(1);
    clock.drawAt(32);
    expect(draws).toEqual(['home', 'home after invalidation', 'project']);
    expect(clock.frames.size).toBe(0);
  });

  it('allows StrictMode remounts and ignores retired registrations and driver callbacks', () => {
    const clock = fakeClock();
    const first = createAnimationScheduler(clock.driver);
    const draws: string[] = [];
    const old = first.register(({ now }) => {
      draws.push('first');
      return now + 100;
    }, undefined);
    clock.drawAt(16);
    const staleTimer = [...clock.timers.values()][0].callback;
    first.dispose();
    expect(clock.frames.size).toBe(0);
    expect(clock.timers.size).toBe(0);

    const second = createAnimationScheduler(clock.driver);
    const current = second.register(() => {
      draws.push('second');
    }, undefined);
    staleTimer();
    old.invalidate();
    old.dispose();
    first.dispose();
    expect(clock.frames.size).toBe(1);
    clock.drawAt(32);
    expect(draws).toEqual(['first', 'second']);
    current.invalidate();
    expect(clock.frames.size).toBe(1);
    current.dispose();
    expect(clock.frames.size).toBe(0);
  });

  it('draws a drift that nothing else moves on every other refresh of a 60 Hz screen', () => {
    const clock = fakeClock();
    const scheduler = createAnimationScheduler(clock.driver);
    const drawn: number[] = [];
    scheduler.register(({ now }) => {
      drawn.push(now);
      return driftDemand(now);
    }, undefined);
    // Frames land on the screen's refreshes; the drift's wake falls between two of them.
    const refresh = 1000 / 60;
    for (let i = 1; i <= 8; i++) {
      const at = i * refresh;
      clock.advanceTo(at);
      if (clock.frames.size) clock.drawAt(at);
    }
    expect(drawn.map((at) => Math.round(at / refresh))).toEqual([1, 3, 5, 7]);
  });
});
