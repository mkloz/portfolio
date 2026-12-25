import { projectSummaries } from '@/data/project-summaries';
import { hintWanted, learnHint } from '@/lib/hints';
import { getProjectAccent } from '@/lib/project-accent';
import { findSecret } from '@/lib/secrets';
import { readStored, writeStored } from '@/lib/storage';

import {
  cutOpening,
  cutReach,
  isHealed,
  newSlice,
  OPEN_MS,
  passedAt,
  type Slice,
  smooth,
  tipOf
} from './portrait-cuts';
import { type PortraitParticle, sampleParticles, SIGNAL_COLORS } from './portrait-particles';

// The hero photo's figure on black, framed to the portrait: light particles where he is lit, nothing on the wall.
const portraitSource = '/editorial/portrait-signal.webp';
const PAPER = '#000000';
const INK = SIGNAL_COLORS[0];

// The blade. A stroke faster than CUT_SPEED cuts the portrait along its line; slower, it leaves only a trail, and a
// hand at rest leaves nothing.
const CUT_SPEED = 1.1; // px per ms
/** On a phone the frame is small and a stroke across it is short, so it cuts from this many frame widths per ms. */
const CUT_SPEED_SHARE = 0.0023;
const TRAIL_SPEED = 0.35;
const TRAIL_MS = 150;
/** Fast travel that sets a cut's direction. */
const CUT_SET = 22;
/** How far a curving stroke may leave its cut's line before it starts the next cut. */
const CUT_DRIFT = 46;
/** The halves turn apart by this much, opening wider towards where the blade left. */
const TURN = 0.032;
/** And are carried this far along the blade, as a share of the gap. */
const CARRY = 0.45;
const MAX_SLICES = 5;
const MAX_SPARKS = 220;
const SPARK_GRAVITY = 0.0012; // px per ms squared
/** A click too short to see still pushes for this long. */
const PUSH_MIN_MS = 220;

// Nobody would guess that the portrait can be cut, so it cuts itself once, slowly enough to follow, when it has been
// on screen and still for a moment. Never again in the visit, and never at all once the visitor has cut it.
const LESSON_HINT = 'slice';
const LESSON_SEEN = 'mk-portrait-cut';
const LESSON_WAIT_MS = 1200;
const LESSON_RETRY_MS = 400;
const LESSON_MS = 640;
const LESSON_HOLD_MS = 620;
/** The blade's line through the picture, in shares of its width and height: over the shoulder, across the face. */
const LESSON_LINE = [0.8, 0.12, 0.2, 0.74] as const;

// Three cuts in quick succession are a combo, and what the third one knocks out flies in the projects' colours: the
// only colour the portrait ever shows.
const COMBO_CUTS = 3;
const COMBO_MS = 2000;
/** A cut counts once it has gone this far through the figure. */
const COMBO_REACH = 36;
/** The least light that counts as part of the figure. */
const FIGURE = 0.06;
/** One stroke that only curves is one cut; a turn sharper than this (as a cosine) is the next. */
const COMBO_TURN = 0.2;
const COMBO_SPARKS = 160;
const COMBO_COLORS = projectSummaries.map(({ slug }) => getProjectAccent(slug));

type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; color: string };

type TrailPoint = { x: number; y: number; at: number; speed: number; life: number };

export interface PortraitController {
  move: (x: number, y: number) => void;
  /** Puts the blade down at a point without a stroke from wherever it was. */
  aim: (x: number, y: number) => void;
  leave: () => void;
  press: (x: number, y: number) => void;
  release: () => void;
  cancel: () => void;
  snap: (x: number, y: number) => void;
  dispose: () => void;
}

const lessonSeen = () => readStored('session', LESSON_SEEN) !== null;
/** Without storage it is remembered for as long as the page is open. */
let lessonGiven = false;
const giveLesson = () => {
  lessonGiven = true;
  writeStored('session', LESSON_SEEN, '1');
};

/**
 * The portrait in particles on a canvas, with a blade to cut it and a press to push it aside. Nothing runs while it
 * stands still. `onCancel` says that a press or a stroke has ended without the hand having let go.
 */
export function createPortrait(canvas: HTMLCanvasElement, onCancel: () => void): PortraitController | null {
  const context = canvas.getContext('2d');
  if (!context) return null;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let particles: PortraitParticle[] = [];
  let densityAt: (x: number, y: number) => number = () => 0;
  /** The pointer is over the portrait. */
  let pointed = false;
  const push = { held: false, x: 0, y: 0, startedAt: -1, until: -1 };
  const size = { width: 1, height: 1, dpr: 1 };
  const slices: Slice[] = [];
  const sparks: Spark[] = [];
  const trail: TrailPoint[] = [];
  const blade = {
    x: 0,
    y: 0,
    at: 0,
    speed: 0,
    fast: false,
    fromX: 0,
    fromY: 0,
    fromAt: 0,
    /** When the stroke of the hand under way began. */
    strokeAt: 0,
    lastFastAt: 0,
    slice: null as Slice | null
  };
  let picture: HTMLImageElement | null = null;
  let animationFrame: number | null = null;
  let assemblyStartedAt = -1;
  let disposed = false;
  const lesson = { visible: false, timer: 0, startedAt: -1, slice: null as Slice | null };
  const combo = { cuts: [] as number[], dx: 0, dy: 0 };

  const cutSpeed = () => Math.min(CUT_SPEED, size.width * CUT_SPEED_SHARE);

  // Where the blade crosses the figure, a few points fly from the cut and fall.
  const spray = (slice: Slice, from: number, to: number, now: number) => {
    for (let along = from; along < to && sparks.length < MAX_SPARKS; along += 5) {
      const x = slice.ax + slice.dx * along;
      const y = slice.ay + slice.dy * along;
      const density = densityAt(x, y);
      if (density >= FIGURE) slice.through += 5;
      if (density >= 0.1 && Math.random() < density * 0.75) sparks.push(makeSpark(slice, x, y, now, INK));
    }
  };

  const makeSpark = (slice: Slice, x: number, y: number, now: number, color: string, force = 1): Spark => {
    const side = Math.random() < 0.5 ? -1 : 1;
    const out = (0.05 + Math.random() * 0.17) * force;
    const on = (0.04 + Math.random() * 0.16) * force;
    return {
      x,
      y,
      vx: slice.nx * side * out + slice.dx * on,
      vy: slice.ny * side * out + slice.dy * on - (0.03 + Math.random() * 0.06) * force,
      born: now,
      life: (380 + Math.random() * 460) * force,
      size: (1 + Math.random() * 1.4) * force,
      color
    };
  };

  // The third cut in time throws the projects' colours: a burst from what it has opened so far, then all it cuts.
  const burst = (slice: Slice, from: number, to: number, now: number, count: number) => {
    for (let index = 0; index < count; index += 1) {
      const along = from + Math.random() * (to - from);
      const x = slice.ax + slice.dx * along;
      const y = slice.ay + slice.dy * along;
      if (densityAt(x, y) < FIGURE) continue;
      sparks.push(makeSpark(slice, x, y, now, COMBO_COLORS[index % COMBO_COLORS.length], 1.6));
    }
  };

  const countCut = (slice: Slice, along: number, now: number) => {
    slice.counted = true;
    learnHint(LESSON_HINT);
    endLessons();
    // A long curve is drawn as several cuts, but it is one stroke of the hand.
    const { cuts } = combo;
    const turned = slice.dx * combo.dx + slice.dy * combo.dy < COMBO_TURN;
    const carriesOn = slice.passes[0].at > blade.strokeAt && !turned;
    combo.dx = slice.dx;
    combo.dy = slice.dy;
    if (cuts.length && carriesOn) return;
    cuts.push(now);
    while (now - cuts[0] > COMBO_MS) cuts.shift();
    if (cuts.length < COMBO_CUTS) return;
    cuts.length = 0;
    slice.combo = true;
    burst(slice, 0, along, now, COMBO_SPARKS);
    findSecret('combo');
  };

  const cut = (slice: Slice, along: number, now: number) => {
    const last = tipOf(slice);
    if (along <= last.along) return;
    if (slice.combo) burst(slice, last.along, along, now, Math.min(40, (along - last.along) / 2));
    else spray(slice, last.along, along, now);
    slice.passes.push({ along, at: now });
    if (!slice.counted && slice !== lesson.slice && slice.through >= COMBO_REACH) countCut(slice, along, now);
  };

  const endSlice = (at: number) => {
    if (blade.slice) blade.slice.endedAt = at;
    blade.slice = null;
    blade.fast = false;
  };

  const startSlice = (x: number, y: number, now: number) => {
    const length = Math.hypot(x - blade.fromX, y - blade.fromY);
    if (length < CUT_SET || slices.length >= MAX_SLICES) return;
    const slice = newSlice(blade.fromX, blade.fromY, x, y, blade.fromAt);
    slices.push(slice);
    blade.slice = slice;
    cut(slice, length, now);
  };

  const aim = (x: number, y: number, now: number) => {
    endSlice(now);
    blade.x = x;
    blade.y = y;
    blade.at = now;
    blade.speed = 0;
  };

  /** From here on the hand is fast enough to cut. */
  const startStroke = () => {
    blade.fast = true;
    blade.fromX = blade.x;
    blade.fromY = blade.y;
    blade.fromAt = blade.at;
  };

  const swipe = (x: number, y: number, now: number) => {
    if (!blade.at) {
      aim(x, y, now);
      return;
    }
    const elapsed = Math.max(1, now - blade.at);
    const travel = Math.hypot(x - blade.x, y - blade.y);
    // After a pause the hand starts a new stroke rather than carrying the last one's speed.
    blade.speed = elapsed > 120 ? travel / elapsed : blade.speed * 0.4 + (travel / elapsed) * 0.6;
    trail.push({ x, y, at: now, speed: blade.speed, life: TRAIL_MS });
    if (blade.speed >= cutSpeed()) {
      if (!blade.fast) {
        startStroke();
        blade.strokeAt = blade.at;
      }
      blade.lastFastAt = now;
      const slice = blade.slice;
      if (!slice) startSlice(x, y, now);
      else {
        const rx = x - slice.ax;
        const ry = y - slice.ay;
        const along = rx * slice.dx + ry * slice.dy;
        const back = tipOf(slice).along - along;
        if (Math.abs(rx * slice.nx + ry * slice.ny) > CUT_DRIFT || back > CUT_SET) {
          // The stroke has curved away from its line or turned back: this cut ends here and the next starts from the
          // last point.
          endSlice(blade.at);
          startStroke();
          startSlice(x, y, now);
        } else cut(slice, along, now);
      }
    } else if (blade.fast) endSlice(now);
    blade.x = x;
    blade.y = y;
    blade.at = now;
  };

  // The lesson: the portrait's own blade draws one line across it, and the cut closes as any other does.
  const lessonWanted = () => !reducedMotion.matches && !lessonGiven && !lessonSeen() && hintWanted(LESSON_HINT);
  const planLesson = (wait = LESSON_WAIT_MS) => {
    window.clearTimeout(lesson.timer);
    if (lesson.visible) lesson.timer = window.setTimeout(startLesson, wait);
  };
  const waitLonger = () => planLesson();
  const startLesson = () => {
    if (!lessonWanted()) {
      endLessons();
      return;
    }
    // Not under the intro, nor while the portrait moves for another reason.
    if (document.hidden || animationFrame !== null || !particles.length || isCovered()) {
      planLesson(LESSON_RETRY_MS);
      return;
    }
    giveLesson();
    endLessons();
    const [fromX, fromY, toX, toY] = LESSON_LINE;
    const { width, height } = size;
    lesson.startedAt = performance.now();
    lesson.slice = {
      ...newSlice(width * fromX, height * fromY, width * toX, height * toY, lesson.startedAt, LESSON_HOLD_MS),
      counted: true
    };
    slices.push(lesson.slice);
    requestDraw();
  };
  const moveLesson = (now: number) => {
    const { slice } = lesson;
    if (!slice) return;
    const t = Math.min(1, Math.max(0, now - lesson.startedAt) / LESSON_MS);
    const length = Math.hypot(
      size.width * (LESSON_LINE[2] - LESSON_LINE[0]),
      size.height * (LESSON_LINE[3] - LESSON_LINE[1])
    );
    const along = length * smooth(t);
    cut(slice, along, now);
    trail.push({
      x: slice.ax + slice.dx * along,
      y: slice.ay + slice.dy * along,
      at: now,
      speed: CUT_SPEED,
      life: TRAIL_MS * 1.6
    });
    if (t < 1) return;
    slice.endedAt = now;
    lesson.slice = null;
  };
  /** The visitor's hand takes the blade: the lesson's cut stops where it is and closes. */
  const interruptLesson = () => {
    if (lesson.slice) lesson.slice.endedAt = performance.now();
    lesson.slice = null;
  };
  const lessonWatch = new IntersectionObserver(
    (entries) => {
      lesson.visible = entries[entries.length - 1].intersectionRatio >= 0.7;
      planLesson();
    },
    { threshold: 0.7 }
  );
  const endLessons = () => {
    window.clearTimeout(lesson.timer);
    lesson.visible = false;
    lessonWatch.disconnect();
    window.removeEventListener('scroll', waitLonger);
  };
  if (lessonWanted()) {
    lessonWatch.observe(canvas);
    window.addEventListener('scroll', waitLonger, { passive: true });
  }

  /** While the intro covers the page, the page behind it is inert. */
  const isCovered = () => canvas.closest('[inert]') !== null;

  const drawDot = (x: number, y: number, radius: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  };
  const drawLine = (fromX: number, fromY: number, toX: number, toY: number) => {
    context.beginPath();
    context.moveTo(fromX, fromY);
    context.lineTo(toX, toY);
    context.stroke();
  };

  const drawGround = () => {
    context.fillStyle = PAPER;
    context.fillRect(0, 0, size.width, size.height);
    context.strokeStyle = 'rgba(200, 205, 210, 0.055)';
    context.lineWidth = 1;
    for (let index = 1; index < 4; index += 1) {
      const x = (size.width / 4) * index;
      const y = (size.height / 4) * index;
      drawLine(x, 0, x, size.height);
      drawLine(0, y, size.width, y);
    }
  };

  // What the blade knocks out of the figure, thrown and falling.
  const drawSparks = (now: number) => {
    for (let index = sparks.length - 1; index >= 0; index -= 1) {
      const spark = sparks[index];
      const age = now - spark.born;
      if (age >= spark.life) {
        sparks.splice(index, 1);
        continue;
      }
      const left = 1 - Math.max(0, age) / spark.life;
      context.globalAlpha = left * left * 0.9;
      drawDot(
        spark.x + spark.vx * age,
        spark.y + spark.vy * age + 0.5 * SPARK_GRAVITY * age * age,
        spark.size * (0.6 + 0.4 * left),
        spark.color
      );
    }
  };

  // The blade: a bright line that thins and fades behind the hand, drawn only as fast as a cut needs.
  const drawTrail = (now: number) => {
    context.strokeStyle = INK;
    context.lineCap = 'round';
    for (let index = 1; index < trail.length; index += 1) {
      const from = trail[index - 1];
      const to = trail[index];
      const fade = Math.max(0, 1 - (now - to.at) / to.life);
      const strength = fade * smooth((to.speed - TRAIL_SPEED) / (cutSpeed() - TRAIL_SPEED));
      if (strength <= 0.01) continue;
      context.globalAlpha = strength * 0.14;
      context.lineWidth = 3 + 9 * fade;
      drawLine(from.x, from.y, to.x, to.y);
      context.globalAlpha = strength * 0.95;
      context.lineWidth = 0.6 + 2.8 * fade;
      drawLine(from.x, from.y, to.x, to.y);
    }
  };

  const draw = (now: number) => {
    moveLesson(now);
    context.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    drawGround();

    // While a press is held, the particles around it are pushed aside and swirl.
    const pushing = !reducedMotion.matches && (push.held || now < push.until);
    const pushRadius = Math.min(112, Math.max(76, size.width * 0.21));
    let movement = 0;
    const shouldSnapToSignal = !pointed && !pushing && assemblyStartedAt >= 0 && now - assemblyStartedAt > 1450;

    // A blade that has stopped has finished its cut, and cuts that have closed are gone.
    if (blade.slice && now - blade.lastFastAt > 90) endSlice(blade.lastFastAt);
    for (let index = slices.length - 1; index >= 0; index -= 1) {
      if (isHealed(slices[index], now)) slices.splice(index, 1);
    }
    while (trail.length && now - trail[0].at > trail[0].life) trail.shift();
    const gap = Math.min(22, Math.max(10, size.width * 0.034));

    context.textAlign = 'center';
    context.textBaseline = 'middle';
    let font = '';
    for (const particle of particles) {
      if (shouldSnapToSignal || reducedMotion.matches) {
        particle.x = particle.baseX;
        particle.y = particle.baseY;
        particle.vx = 0;
        particle.vy = 0;
      } else {
        if (pushing) {
          const dx = particle.x - push.x;
          const dy = particle.y - push.y;
          const distance = Math.max(1, Math.hypot(dx, dy));
          if (distance < pushRadius) {
            const force = (1 - distance / pushRadius) * 1.45;
            const tangent = Math.sin(particle.phase + now * 0.003) * force * 0.45;
            particle.vx += (dx / distance) * force - (dy / distance) * tangent;
            particle.vy += (dy / distance) * force + (dx / distance) * tangent;
          }
        }

        particle.vx += (particle.baseX - particle.x) * 0.055;
        particle.vy += (particle.baseY - particle.y) * 0.055;
        particle.vx *= 0.82;
        particle.vy *= 0.82;
        particle.x += particle.vx;
        particle.y += particle.vy;
        movement += Math.abs(particle.vx) + Math.abs(particle.vy);
      }

      // Each cut parts the portrait along its line: the two halves move apart, turn a little away from each other
      // and are carried along the blade, then close again.
      let cutX = 0;
      let cutY = 0;
      let flash = 0;
      for (const slice of slices) {
        const rx = particle.baseX - slice.ax;
        const ry = particle.baseY - slice.ay;
        const along = rx * slice.dx + ry * slice.dy;
        const reach = cutReach(slice, along);
        if (reach <= 0) continue;
        const age = now - passedAt(slice, along);
        const open = reach * cutOpening(age, slice.hold);
        if (open <= 0) continue;
        const across = rx * slice.nx + ry * slice.ny;
        const side = across >= 0 ? 1 : -1;
        const turn = side * TURN * open;
        cutX += (slice.nx * side + slice.dx * CARRY) * gap * open - ry * turn;
        cutY += (slice.ny * side + slice.dy * CARRY) * gap * open + rx * turn;
        // The fresh edge catches the light for a moment.
        const nearCut = 1 - Math.abs(across) / 9;
        if (nearCut > 0) flash = Math.max(flash, nearCut * reach * (1 - smooth((age - OPEN_MS) / 320)));
      }

      // Near the press the channel splits into greys and the rows shimmer sideways.
      const pushDistance = pushing ? Math.hypot(particle.x - push.x, particle.y - push.y) : Number.POSITIVE_INFINITY;
      const signalStrength = pushDistance < 94 ? 1 - pushDistance / 94 : 0;
      const split = signalStrength > 0.18 ? 1.5 + signalStrength * 3.5 : 0;
      const color = signalStrength > 0 ? SIGNAL_COLORS[particle.signal] : INK;
      const before = SIGNAL_COLORS[(particle.signal + 1) % SIGNAL_COLORS.length];
      const after = SIGNAL_COLORS[(particle.signal + 2) % SIGNAL_COLORS.length];
      const shimmer = pushDistance < 132 ? Math.sin(particle.baseY * 0.17 + particle.phase) * signalStrength * 7 : 0;
      const x = particle.x + cutX + shimmer;
      const y = particle.y + cutY;
      const { density, edge, glyph } = particle;
      const shown = Math.max(particle.shown, flash);

      if (glyph === null) {
        const radius = particle.radius * (1 + flash * 0.6);
        context.globalAlpha = shown;
        if (signalStrength === 0 && flash === 0 && edge > 0.4 && particle.signal < 2) {
          context.globalAlpha = 0.16;
          drawDot(x - 0.9, y, radius, SIGNAL_COLORS[0]);
          drawDot(x + 0.9, y, radius, SIGNAL_COLORS[2]);
          context.globalAlpha = shown;
        }
        if (split) {
          context.globalAlpha = signalStrength * 0.38;
          drawDot(x - split, y, radius, before);
          drawDot(x + split, y, radius, after);
          context.globalAlpha = 0.5 + density * 0.5;
        }
        drawDot(x, y, radius, color);
        continue;
      }

      if (particle.font !== font) context.font = font = particle.font;
      context.globalAlpha = shown;
      if (split) {
        context.globalAlpha = signalStrength * 0.42;
        context.fillStyle = before;
        context.fillText(glyph, x - split, y);
        context.fillStyle = after;
        context.fillText(glyph, x + split, y);
        context.globalAlpha = 0.46 + Math.max(density, edge) * 0.54;
      }
      context.fillStyle = color;
      context.fillText(glyph, x, y);
    }

    drawSparks(now);
    drawTrail(now);

    context.globalAlpha = 1;
    if (shouldSnapToSignal) assemblyStartedAt = -1;

    if (pushing) {
      context.strokeStyle = 'rgba(242, 242, 242, 0.36)';
      context.lineWidth = 1;
      context.setLineDash([2, 7]);
      context.beginPath();
      context.arc(push.x, push.y, pushRadius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }

    const goesOn =
      !reducedMotion.matches &&
      (pushing || movement > particles.length * 0.008 || slices.length > 0 || sparks.length > 0 || trail.length > 0);
    animationFrame = goesOn ? window.requestAnimationFrame(draw) : null;
  };

  const requestDraw = () => {
    if (animationFrame === null) animationFrame = window.requestAnimationFrame(draw);
  };

  const rebuild = () => {
    if (!picture || disposed) return;
    const bounds = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(bounds.width));
    const height = Math.max(1, Math.round(bounds.height));
    if (particles.length && Math.abs(size.width - width) < 2 && Math.abs(size.height - height) < 2) return;

    size.width = width;
    size.height = height;
    size.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * size.dpr);
    canvas.height = Math.round(height * size.dpr);

    // Behind the intro nobody sees the particles gather, and a slow phone has better things to do.
    const still = reducedMotion.matches || isCovered();
    const sampled = sampleParticles(picture, width, height, !still);
    if (!sampled) return;
    ({ particles, densityAt } = sampled);
    assemblyStartedAt = still ? -1 : performance.now();
    requestDraw();
  };

  const press = (x: number, y: number) => {
    if (reducedMotion.matches) return;
    interruptLesson();
    // A press ends any cut, then pushes the particles aside around it until it is let go.
    endSlice(performance.now());
    blade.at = 0;
    push.x = x;
    push.y = y;
    push.startedAt = performance.now();
    push.until = -1;
    push.held = true;
    requestDraw();
  };
  const release = () => {
    if (!push.held) return;
    push.held = false;
    push.until = Math.max(performance.now(), push.startedAt + PUSH_MIN_MS);
    assemblyStartedAt = push.until;
    requestDraw();
  };
  const cancel = () => {
    onCancel();
    pointed = false;
    endSlice(performance.now());
    blade.at = 0;
    release();
    push.until = -1;
    requestDraw();
  };

  const resizeObserver = new ResizeObserver(rebuild);
  resizeObserver.observe(canvas);
  const onMotionChange = () => {
    if (reducedMotion.matches) {
      cancel();
      lesson.slice = null;
      slices.length = 0;
      sparks.length = 0;
      trail.length = 0;
    }
    requestDraw();
  };
  reducedMotion.addEventListener('change', onMotionChange);
  window.addEventListener('blur', cancel);
  const onVisibilityChange = () => {
    if (document.hidden) cancel();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const image = new Image();
  image.decoding = 'async';
  image.src = portraitSource;
  void image
    .decode()
    .then(() => {
      picture = image;
      rebuild();
    })
    // Without the picture the frame keeps its letters.
    .catch(() => undefined);

  return {
    move(x, y) {
      if (reducedMotion.matches) return;
      pointed = true;
      interruptLesson();
      if (push.held) {
        push.x = x;
        push.y = y;
      } else swipe(x, y, performance.now());
      requestDraw();
    },
    aim(x, y) {
      if (!reducedMotion.matches) aim(x, y, performance.now());
    },
    leave() {
      pointed = false;
      endSlice(performance.now());
      blade.at = 0;
      assemblyStartedAt = performance.now();
      requestDraw();
    },
    press,
    release,
    cancel,
    snap(x, y) {
      press(x, y);
      release();
    },
    dispose() {
      disposed = true;
      endLessons();
      resizeObserver.disconnect();
      reducedMotion.removeEventListener('change', onMotionChange);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
    }
  };
}
