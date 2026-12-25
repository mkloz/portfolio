import { clamp, lerp } from '@/lib/cinematic/easing';

/** The ticks round the dial, and the turn from one to the next. */
export const TICKS = 24;
const TICK = 360 / TICKS;
/** Faster than this, in degrees per ms, the dial runs free; slower, it catches on every tick. */
const FREE_SPEED = 0.45;
const MAX_SPEED = 2.2;
/** How far a pointer travels before its press is a turn and no longer a click. */
const SLOP = 5;
/** Too near the centre, a small move is a large and shaky angle. */
const HUB = 9;
/** A hand that held still this long before letting go has thrown nothing. */
const STALE_MS = 100;
// How fast the dial comes to rest, per ms: a hard flick runs on under little friction, a nudge returns at once.
const RUN = 0.0021;
const RETURN = 0.0085;
/** Let go faster than this it has been flicked, and goes on round the way it was sent rather than back. */
const FLICK = 0.4;

const DEGREES = 180 / Math.PI;

/**
 * A dial to flick or drag round. It keeps the speed it is let go with, slows down tick by tick, and always comes to rest
 * the way it stood. Nothing runs while it stands.
 */
export function createDial(face: HTMLElement, button: HTMLElement) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let angle = 0;
  let speed = 0;
  let frame = 0;
  let tick = 0;
  /** Whether the last press turned the dial, or stopped it, so its click is not one. */
  let turned = false;
  let grip: { id: number; x: number; y: number; startX: number; startY: number; bearing: number; at: number } | null =
    null;
  /** The way to rest: a critically damped spring, whose first pull matches the speed it was let go with. */
  let run: { to: number; offset: number; pull: number; friction: number; since: number } | null = null;

  const paint = () => {
    const ticks = angle / TICK;
    const nearest = Math.round(ticks);
    const off = ticks - nearest;
    const caught = clamp(1 - Math.abs(speed) / FREE_SPEED) * 0.9;
    face.style.rotate = `${(ticks + (4 * off ** 3 - off) * caught) * TICK}deg`;
    // Where a phone can, each tick is felt under the finger too.
    if (nearest !== tick && grip && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(3);
    tick = nearest;
  };

  const settle = () => {
    run = null;
    angle = speed = tick = 0;
    face.style.rotate = '';
    delete button.dataset.turning;
  };

  const step = (now: number) => {
    frame = 0;
    if (!run) return;
    const time = Math.max(0, now - run.since);
    const fade = Math.exp(-run.friction * time);
    const offset = (run.offset + run.pull * time) * fade;
    speed = (run.pull - run.friction * (run.offset + run.pull * time)) * fade;
    angle = run.to + offset;
    if (Math.abs(offset) < 0.5 && Math.abs(speed) < 0.01) {
      settle();
      return;
    }
    paint();
    frame = window.requestAnimationFrame(step);
  };

  const letGo = () => {
    grip = null;
    if (still.matches || (!turned && !angle)) {
      settle();
      return;
    }
    const friction = lerp(RETURN, RUN, clamp(Math.abs(speed) / 1.2));
    // Left alone it would stop here; the nearest full turn to it is where it rests.
    const turns = (angle + speed / friction) / 360;
    const flicked = Math.abs(speed) > FLICK;
    const whole = flicked && speed > 0 ? Math.ceil(angle / 360) : flicked ? Math.floor(angle / 360) : Math.round(turns);
    const to = 360 * (speed > 0 ? Math.max(whole, Math.round(turns)) : Math.min(whole, Math.round(turns)));
    const offset = angle - to;
    run = { to, offset, pull: speed + friction * offset, friction, since: performance.now() };
    if (!frame) frame = window.requestAnimationFrame(step);
  };

  const bearingOf = (x: number, y: number) => (grip ? Math.atan2(y - grip.y, x - grip.x) * DEGREES : 0);

  return {
    press(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || grip) return;
      // A press on a dial that is still running stops it.
      turned = !!run && Math.abs(speed) > 0.05;
      run = null;
      speed = 0;
      const bounds = button.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const { clientX, clientY, pointerId, timeStamp } = event;
      grip = { id: pointerId, x, y, startX: clientX, startY: clientY, bearing: 0, at: timeStamp };
      grip.bearing = bearingOf(clientX, clientY);
      button.setPointerCapture(pointerId);
    },

    move(event: PointerEvent) {
      if (!grip || grip.id !== event.pointerId) return;
      const { clientX, clientY, timeStamp } = event;
      const bearing = bearingOf(clientX, clientY);
      if (!turned) {
        if (Math.hypot(clientX - grip.startX, clientY - grip.startY) < SLOP) return;
        turned = true;
        button.dataset.turning = '';
        grip.bearing = bearing;
        grip.at = timeStamp;
        return;
      }
      button.dataset.turning = '';
      if (Math.hypot(clientX - grip.x, clientY - grip.y) > HUB) {
        const turn = ((bearing - grip.bearing + 540) % 360) - 180;
        const elapsed = Math.max(1, timeStamp - grip.at);
        angle += turn;
        speed = clamp(lerp(speed, turn / elapsed, Math.min(1, elapsed / 24)), -MAX_SPEED, MAX_SPEED);
        paint();
      }
      grip.bearing = bearing;
      grip.at = timeStamp;
    },

    release(event: PointerEvent) {
      if (!grip || grip.id !== event.pointerId) return;
      if (event.timeStamp - grip.at > STALE_MS || event.type !== 'pointerup') speed = 0;
      letGo();
    },

    /** Asked by the click that follows a press: whether that press was a turn. */
    wasTurned: () => turned,

    destroy() {
      window.cancelAnimationFrame(frame);
      grip = null;
      settle();
    }
  };
}
