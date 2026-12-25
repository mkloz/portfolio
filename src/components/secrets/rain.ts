import './rain.css';

import { clamp, lerp, smoothstep } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';
import { findSecret } from '@/lib/secrets';

import { type Ink, traceInk } from './letter-ink';
import { raining, reducedMotion } from './switches';

// A shower over the whole window. The first drop lands on the word that was pressed; then it builds, holds and dies
// out. Near drops are longer, faster and brighter, and some of them land on the big letters as well as on the foot of
// the window. A few land on the glass itself, sit, and run. All of it is one canvas for as long as it rains.

const SHOWER_S = 8;
const BUILD_S = 3.2;
const EASE_OFF_S = 2.4;
/** The clock's remark, and the rest of the rain, wait for the first drop to land. */
const FIRST_DROP_S = 0.42;
/** Pressing again makes it heavier, up to a point. */
const HEAVIER = [1, 2, 3.2] as const;
/** Drops in the air at the height of a plain shower, in a window of this many pixels. */
const DROPS = 260;
const DROPS_IN = 1440 * 860;
/** How far a drop goes sideways for each pixel down, and how much more in a heavier shower. */
const SLANT = 0.14;
const SLANT_MORE = 0.05;
const GRAVITY = 1100;
const LENS_DROPS = 6;
/** Still, for reduced motion: the shower as a photograph, up for this long. */
const STILL_AT_S = 3.4;
const STILL_MS = 3200;

/** The letters it lands on. The footer's mark stands behind the portrait, so its middle stays dry. */
const LETTERS = '.cin-foot-talk .roll-ch, .cin-foot-mark span, [data-contact-word]';
const MARK_DRY = 0.2;

interface Drop {
  x: number;
  y: number;
  readonly depth: number;
  /** Lands on letters; the others fall in front of them or behind. */
  readonly lands: boolean;
  /** Lands at this height, whatever is there. */
  readonly until?: number;
}

interface Splash {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  readonly life: number;
  readonly size: number;
}

/** A drop on the glass. */
interface Bead {
  x: number;
  y: number;
  size: number;
  age: number;
  /** Sits for this long, then runs. */
  readonly rest: number;
  speed: number;
  toSpeed: number;
  change: number;
  left: number;
}

interface Trace {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  age: number;
}

interface Ledge {
  readonly element: HTMLElement;
  readonly ink: Ink;
  readonly mark: boolean;
  box: DOMRect;
}

let press: ((at: Point) => void) | null = null;

/** Start a shower, or make the one that is falling heavier. */
export function makeItRain(at: Point) {
  if (press) press(at);
  else press = startShower(at);
  findSecret('rain');
}

const between = (from: number, to: number) => lerp(from, to, Math.random());

function sprite(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) draw(context);
  return canvas;
}

/** A streak: bright at its head, nothing at its tail. */
const drawStreak = (context: CanvasRenderingContext2D) => {
  const { width, height } = context.canvas;
  const along = context.createLinearGradient(0, 0, 0, height);
  along.addColorStop(0, 'rgb(255 255 255 / 0%)');
  along.addColorStop(0.7, 'rgb(255 255 255 / 55%)');
  along.addColorStop(0.97, '#fff');
  along.addColorStop(1, 'rgb(255 255 255 / 0%)');
  context.fillStyle = along;
  context.fillRect(width * 0.25, 0, width * 0.5, height);
  context.globalAlpha = 0.4;
  context.fillRect(0, 0, width, height);
};

/** Water on glass shows the room upside down: dark where the light is, and lit along its foot. */
const drawBead = (context: CanvasRenderingContext2D) => {
  const size = context.canvas.width;
  const middle = size / 2;
  const radius = size * 0.46;
  context.beginPath();
  context.arc(middle, middle, radius, 0, Math.PI * 2);
  context.clip();
  const body = context.createRadialGradient(middle, middle * 0.72, radius * 0.1, middle, middle, radius);
  body.addColorStop(0, 'rgb(0 0 0 / 34%)');
  body.addColorStop(0.72, 'rgb(90 90 90 / 30%)');
  body.addColorStop(1, 'rgb(10 10 10 / 62%)');
  context.fillStyle = body;
  context.fillRect(0, 0, size, size);
  const foot = context.createRadialGradient(middle, middle * 0.78, radius * 0.62, middle, middle * 0.9, radius * 1.1);
  foot.addColorStop(0, 'rgb(255 255 255 / 0%)');
  foot.addColorStop(0.72, 'rgb(255 255 255 / 58%)');
  foot.addColorStop(1, 'rgb(255 255 255 / 12%)');
  context.fillStyle = foot;
  context.fillRect(0, middle, size, middle);
  context.fillStyle = '#fff';
  context.beginPath();
  context.ellipse(middle * 0.68, middle * 0.55, radius * 0.17, radius * 0.1, -0.6, 0, Math.PI * 2);
  context.fill();
};

function startShower(at: Point) {
  const canvas = document.createElement('canvas');
  canvas.className = 'rain';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  if (!context) return null;
  document.body.append(canvas);

  const still = reducedMotion();
  const streak = sprite(4, 128, drawStreak);
  const glass = sprite(64, 64, drawBead);
  let width = 0;
  let height = 0;
  let density = 1;
  let ledges: Ledge[] = [];

  let time = 0;
  let level = 0;
  let until = SHOWER_S;
  let drops: Drop[] = [];
  let splashes: Splash[] = [];
  let beads: Bead[] = [];
  let traces: Trace[] = [];
  let beadsDue = LENS_DROPS;
  let frame = 0;
  let last = 0;
  let timer = 0;
  let readUntil = 0;

  const amount = () =>
    clamp((width * height) / DROPS_IN, 0.35, 1.8) *
    DROPS *
    HEAVIER[level] *
    Math.pow(smoothstep(clamp((time - FIRST_DROP_S) / BUILD_S)), 1.5) *
    smoothstep(clamp((until - time) / EASE_OFF_S));
  const slant = () => SLANT + SLANT_MORE * level + 0.025 * Math.sin(time * 0.8);

  const measure = () => {
    width = innerWidth;
    height = innerHeight;
    density = Math.min(devicePixelRatio || 1, width * height > DROPS_IN * 1.6 ? 1.25 : 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ledges = Array.from(document.querySelectorAll<HTMLElement>(LETTERS)).flatMap((element) => {
      const ink = traceInk(element, element.dataset.piece ?? element.textContent ?? '');
      const mark = !!element.closest('.cin-foot-mark');
      return ink ? [{ element, ink, mark, box: element.getBoundingClientRect() }] : [];
    });
  };
  const readLedges = () => {
    for (const ledge of ledges) ledge.box = ledge.element.getBoundingClientRect();
  };
  /** The top of the letter a drop crossed on its way from one height to the next. */
  const landing = (x: number, from: number, to: number) => {
    for (const { ink, mark, box } of ledges) {
      if (x < box.left || x >= box.right || to < box.top || from > box.bottom) continue;
      const across = (x - box.left) / box.width;
      if (mark && Math.abs(across - 0.5) < MARK_DRY) continue;
      const top = ink.top[Math.floor(across * ink.width)];
      const y = box.top + (top / ink.height) * box.height;
      if (y > from - 1 && y <= to) return y;
    }
    return null;
  };

  const splash = (x: number, y: number, depth: number) => {
    const count = 1 + Math.round(depth * between(1, 3));
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      splashes.push({
        x,
        y: y - 1,
        vx: side * between(18, 105) * depth,
        vy: -between(70, 235) * depth,
        age: 0,
        life: between(0.2, 0.42),
        size: between(0.7, 1.35) * (0.6 + depth * 0.5)
      });
    }
  };
  const addDrop = (spread: number) => {
    // More of them are far away than near.
    const depth = Math.pow(Math.random(), 1.7);
    const y = -Math.random() * spread;
    drops.push({ x: between(-slant() * height, width), y, depth, lands: depth > 0.3 && Math.random() < 0.65 });
  };
  const addBead = () => {
    beads.push({
      x: between(0.04, 0.96) * width,
      y: between(0.05, 0.62) * height,
      size: between(5, 11) * clamp(height / 900, 0.8, 1.3),
      age: 0,
      rest: between(0.25, 1.5),
      speed: 0,
      toSpeed: 0,
      change: 0,
      left: 0
    });
  };

  const step = (dt: number) => {
    time += dt;
    const lean = slant();
    const wanted = amount();
    // Never a sheet of them at once: the shower fills from the top over a few frames.
    for (let i = 0; i < 14 && drops.length < wanted; i++) addDrop(height * 0.5);

    drops = drops.filter((drop) => {
      const from = drop.y;
      const fall = lerp(900, 2250, drop.depth) * dt;
      drop.y += fall;
      drop.x += fall * lean;
      const lands = drop.until ?? (drop.lands ? landing(drop.x, from, drop.y) : null);
      if (lands !== null && drop.y >= lands) {
        splash(drop.x, lands, drop.depth);
        return false;
      }
      if (drop.y < height) return true;
      if (drop.depth > 0.25) splash(drop.x, height, drop.depth);
      return false;
    });

    splashes = splashes.filter((drip) => {
      drip.age += dt;
      drip.vy += GRAVITY * dt;
      drip.x += drip.vx * dt;
      drip.y += drip.vy * dt;
      return drip.age < drip.life;
    });

    const due = clamp((time - 1.1) / (until - EASE_OFF_S - 1.1)) * LENS_DROPS * HEAVIER[level];
    while (LENS_DROPS * HEAVIER[level] - beadsDue < due - 0.5 && beadsDue > 0) {
      beadsDue--;
      addBead();
    }
    beads = beads.filter((bead) => {
      bead.age += dt;
      if (bead.age < bead.rest) return true;
      // It runs as water does on glass: it catches, waits, and slips on.
      if ((bead.change -= dt) <= 0) {
        bead.change = between(0.08, 0.42);
        bead.toSpeed = Math.random() < 0.28 ? 8 : between(70, 420);
      }
      bead.speed += (bead.toSpeed - bead.speed) * Math.min(1, dt * 9);
      const run = bead.speed * dt;
      bead.y += run;
      bead.x += Math.sin(bead.y * 0.045 + bead.rest * 9) * run * 0.12 + run * lean * 0.25;
      if ((bead.left -= run) <= 0) {
        bead.left = between(9, 26);
        traces.push({
          x: bead.x + between(-1, 1),
          y: bead.y - bead.size,
          size: bead.size * between(0.16, 0.42),
          age: 0
        });
        bead.size *= 0.985;
      }
      return bead.y < height + 20 && bead.size > 2.2;
    });
    traces = traces.filter((trace) => (trace.age += dt) < 2.4);
  };

  const paint = () => {
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    // Every streak lies along the same wind, so the canvas is turned once and they are drawn upright.
    const angle = Math.atan(slant());
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    context.rotate(-angle);
    for (const { x, y, depth } of drops) {
      const length = lerp(14, 104, depth * depth);
      const thick = lerp(1.1, 2.6, depth);
      context.globalAlpha = lerp(0.2, 0.66, depth);
      context.drawImage(streak, x * cos - y * sin - thick / 2, x * sin + y * cos - length, thick, length);
    }
    context.setTransform(density, 0, 0, density, 0, 0);
    context.fillStyle = '#fff';
    for (const { x, y, age, life, size } of splashes) {
      context.globalAlpha = 0.85 * (1 - age / life);
      context.beginPath();
      context.arc(x, y, size, 0, Math.PI * 2);
      context.fill();
    }
    // Where the shower ends, what is on the glass dries.
    const wet = clamp((until + 0.9 - time) / 0.9);
    for (const { x, y, age, size } of traces) {
      const shown = size * (1 - 0.6 * (age / 2.4));
      context.globalAlpha = wet * (1 - age / 2.4) * 0.8;
      context.drawImage(glass, x - shown, y - shown, shown * 2, shown * 2.2);
    }
    for (const { x, y, age, size, speed } of beads) {
      const land = smoothstep(clamp(age / 0.12));
      const wide = size * (0.6 + 0.4 * land) * (1 - speed / 2600);
      const tall = size * land * (1.08 + speed / 620);
      context.globalAlpha = wet * land;
      context.drawImage(glass, x - wide, y - tall * 1.3, wide * 2, tall * 2);
    }
    context.globalAlpha = 1;
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    window.removeEventListener('resize', measure);
    window.removeEventListener('scroll', onScroll);
    canvas.remove();
    raining.set(false);
    press = null;
  };
  const tick = (now: number) => {
    // Only while the page is on the move under the rain, and before anything is drawn.
    if (now < readUntil) readLedges();
    step(last ? Math.min(0.05, (now - last) / 1000) : 0);
    last = now;
    raining.set(time > FIRST_DROP_S && time < until - EASE_OFF_S * 0.4);
    paint();
    if (time < until || drops.length || splashes.length) frame = requestAnimationFrame(tick);
    else stop();
  };
  const onScroll = () => {
    // The film goes on settling for a moment after the scroll stops.
    readUntil = performance.now() + 700;
  };
  const develop = () => {
    drops = [];
    splashes = [];
    beads = [];
    traces = [];
    time = 0;
    while (time < STILL_AT_S) step(1 / 60);
    paint();
    raining.set(true);
    window.clearTimeout(timer);
    timer = window.setTimeout(stop, STILL_MS);
  };

  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', onScroll, { passive: true });
  if (still) develop();
  else {
    // The first lands on the word, the second somewhere to the side a moment later.
    const reach = at.y * (SLANT + 0.01);
    drops.push({ x: at.x - reach, y: -40, depth: 1, lands: false, until: at.y });
    drops.push({ x: at.x + width * 0.16 - reach, y: -at.y * 0.9, depth: 0.8, lands: true });
    frame = requestAnimationFrame(tick);
  }

  return () => {
    level = Math.min(level + 1, HEAVIER.length - 1);
    beadsDue += LENS_DROPS;
    if (still) {
      develop();
      return;
    }
    // It has built up already; it only goes on for longer.
    until = Math.max(until, time + SHOWER_S);
  };
}
