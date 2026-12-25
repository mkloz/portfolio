// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

import { browserDriver, createAnimationScheduler } from '@/lib/cinematic/scheduler';

it("draws on the browser's own frames, sleeps on its timer between them, and stops with the last participant", async () => {
  const scheduler = createAnimationScheduler(browserDriver);
  const drawn: number[] = [];
  const drift = scheduler.register(({ now }) => {
    drawn.push(now);
    return drawn.length < 3 ? now + 40 : undefined;
  });
  await vi.waitFor(() => expect(drawn).toHaveLength(3));
  expect(drawn[1] - drawn[0]).toBeGreaterThanOrEqual(40);
  expect(drawn[2] - drawn[1]).toBeGreaterThanOrEqual(40);

  // One leaves while its frame is on the way, the other while it sleeps.
  drift.invalidate();
  drift.dispose();
  const sleeper = scheduler.register(({ now }) => {
    drawn.push(now);
    return now + 40;
  });
  await vi.waitFor(() => expect(drawn).toHaveLength(4));
  sleeper.dispose();
  await new Promise((resolve) => setTimeout(resolve, 80));
  expect(drawn).toHaveLength(4);
});
