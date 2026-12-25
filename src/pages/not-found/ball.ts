/**
 * The full stop of WRONG TURN., as a ball. Kicked, it rounds off, flies, bounces along the line the letters stand on
 * and off the sides of the window, and when it has come to rest it rolls back to its place and is a full stop again.
 * Everything is measured in the heading's em, so it plays the same on a phone and on a big screen.
 */

const GRAVITY = 17;
/** What is left of its speed after a bounce, off the line and off the sides. */
const BOUNCE = 0.6;
const SIDE = 0.74;
/** Below this it no longer leaves the line, em a second. */
const SETTLES = 1.1;
/** Friction on the line, per second: after a kick, and after a push from a letter. */
const ROLL = 0.95;
const PUSHED = 2.2;
const FASTEST = 9;
/** How long it lies before it goes home, and how briskly it goes. */
const LIES_MS = 340;
const HOMING = 4.2;
/** This near its place it squares up and slips in. */
const NEAR = 0.05;
/** Half its width, and the shape it has as a full stop: the font draws it wider than high. */
const RADIUS = 0.086;
const SQUARE = [1.087, 0.907] as const;
/** In play, a pointer this fast knocks it on, and not again for a moment. */
const KNOCK_FROM = 2.4;
const KNOCK_EVERY_MS = 160;

const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));

export interface Ball {
  /** Away from the point, in window pixels; without one, to the right. */
  kick(from?: { x: number; y: number }): void;
  /** A push along the line, just far enough to be out of the way of what pushes it. */
  push(distance: number): void;
  /** Lets it fall into its place from above. */
  drop(): void;
  /** Called on moves of a mouse over the window. */
  follow(event: PointerEvent): void;
  dispose(): void;
}

export function createBall(home: HTMLElement, node: HTMLElement, mayReturn: () => boolean): Ball {
  let state: 'home' | 'play' | 'lying' | 'homing' = 'home';
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let friction = ROLL;
  let squash = 0;
  /** 1 as a ball, 0 as a full stop. */
  let round = 0;
  let lain = 0;
  let origin = 0;
  let homing = 0;
  let frame = 0;
  let previous = 0;
  let em = 1;
  let left = 0;
  let right = 0;
  let top = 0;
  const pointer = { x: 0, y: 0, at: 0, knocked: 0 };

  /** Where its place is in the window now, and how far the sides are from it. */
  const measure = () => {
    const box = home.getBoundingClientRect();
    em = parseFloat(getComputedStyle(home).fontSize);
    // Its middle stands this far into its place, as the font has it.
    const middle = box.left + 0.11 * em;
    left = -middle / em + RADIUS;
    right = (document.documentElement.clientWidth - middle) / em - RADIUS;
    top = -(box.bottom - 0.0365 * em) / em + RADIUS * 2;
  };
  const centre = () => {
    const box = home.getBoundingClientRect();
    return { x: box.left + (0.11 + x) * em, y: box.bottom - 0.0365 * em + (y - RADIUS) * em };
  };
  const draw = () => {
    const wide = (1 + (SQUARE[0] - 1) * (1 - round)) * (1 + squash);
    const high = (1 + (SQUARE[1] - 1) * (1 - round)) * (1 - squash);
    node.style.transform = `translate(${x.toFixed(4)}em, ${y.toFixed(4)}em) scale(${wide.toFixed(3)}, ${high.toFixed(3)})`;
    node.style.borderRadius = `${(round * 50).toFixed(1)}%`;
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = previous ? Math.min(0.032, (now - previous) / 1000) : 1 / 60;
    previous = now;
    squash *= Math.exp(-dt * 13);
    round += ((state === 'home' ? 0 : 1) - round) * (1 - Math.exp(-dt * (state === 'home' ? 16 : 34)));

    if (state === 'play') {
      vy += GRAVITY * dt;
      x += vx * dt;
      y += vy * dt;
      if (y >= 0) {
        y = 0;
        if (vy > SETTLES) {
          squash = Math.min(0.26, vy * 0.036);
          vy *= -BOUNCE;
          vx *= 0.9;
        } else {
          vy = 0;
          vx *= Math.exp(-dt * friction);
        }
      }
      if (y < top) {
        y = top;
        vy = Math.abs(vy) * SIDE;
      }
      if (x < left || x > right) {
        x = x < left ? left : right;
        vx = -vx * SIDE;
      }
      if (y === 0 && vy === 0 && Math.abs(vx) < 0.12) {
        state = 'lying';
        lain = now;
      }
    } else if (state === 'lying' && now - lain > LIES_MS && mayReturn()) {
      state = Math.abs(x) < NEAR ? 'home' : 'homing';
      origin = x;
      homing = 0;
    } else if (state === 'homing') {
      homing += dt * HOMING;
      x = origin * (1 + homing) * Math.exp(-homing);
      if (Math.abs(x) < NEAR) state = 'home';
    }
    if (state === 'home') x *= Math.exp(-dt * 13);
    if (state === 'home' && round < 0.01 && Math.abs(squash) < 0.004 && Math.abs(x) < 0.002) {
      // A full stop again, as the page drew it.
      previous = squash = round = x = y = 0;
      node.removeAttribute('style');
      return;
    }
    draw();
    wake();
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const play = (toX: number, toY: number, grip = ROLL) => {
    if (state === 'home') measure();
    state = 'play';
    vx = clamp(toX, FASTEST);
    vy = clamp(toY, FASTEST);
    friction = grip;
    wake();
  };

  return {
    kick(from) {
      if (state === 'home') measure();
      const at = centre();
      const across = from ? clamp((at.x - from.x) / (RADIUS * em), 1) : 1;
      const side = across < 0 ? -1 : 1;
      play(side * (1.9 + Math.abs(across) * 2.9), -6.2 + Math.abs(across) * 0.9);
      squash = -0.16;
    },
    push(distance) {
      // Only from its own place: anywhere else it is out of the way.
      if (y < 0 || Math.abs(x) > 0.5) return;
      measure();
      const reach = Math.max(0, Math.min(distance, right - x - RADIUS));
      play(reach * PUSHED, 0, PUSHED);
    },
    drop() {
      measure();
      y = -2.3;
      round = 1;
      play(0, 0);
      draw();
    },
    follow(event) {
      const seconds = (event.timeStamp - pointer.at) / 1000;
      const dx = (event.clientX - pointer.x) / em;
      const dy = (event.clientY - pointer.y) / em;
      Object.assign(pointer, { x: event.clientX, y: event.clientY, at: event.timeStamp });
      if (state !== 'play' || seconds <= 0 || seconds > 0.1) return;
      const speed = Math.hypot(dx, dy) / seconds;
      if (speed < KNOCK_FROM || event.timeStamp - pointer.knocked < KNOCK_EVERY_MS) return;
      // The nearest the pointer came to the ball on its way here.
      const at = centre();
      const toX = (at.x - event.clientX) / em;
      const toY = (at.y - event.clientY) / em;
      const back = Math.max(0, Math.min(1, -(toX * dx + toY * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(toX + dx * back, toY + dy * back) > RADIUS * 1.7) return;
      pointer.knocked = event.timeStamp;
      play((dx / seconds) * 0.7, Math.min(-2.4, (dy / seconds) * 0.7));
    },
    dispose() {
      cancelAnimationFrame(frame);
      node.removeAttribute('style');
    }
  };
}
