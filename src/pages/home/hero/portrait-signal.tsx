import type { MouseEvent as ReactMouseEvent, PointerEvent } from 'react';
import { useEffect, useRef } from 'react';

// The hero photo's figure on black, framed to the portrait: light particles where he is lit, nothing on the wall.
const portraitSource = '/editorial/portrait-signal.webp';
const GLYPHS = ' .,:;+=x#%@';
const PAPER = '#000000';
const INK = '#f2f2f2';
// Edge particles, and the particles around a press, split into these greys, in the motion version's palette.
const SIGNAL_COLORS = ['#f2f2f2', '#9a9a9a', '#d4d4d4', '#6e6e6e'] as const;

// The blade. A stroke faster than CUT_SPEED cuts the portrait along its line; slower, it leaves only a trail, and a
// hand at rest leaves nothing.
const CUT_SPEED = 1.1; // px per ms
const TRAIL_SPEED = 0.35;
const TRAIL_MS = 150;
/** Fast travel that sets a cut's direction. */
const CUT_SET = 22;
/** How far a curving stroke may leave its cut's line before it starts the next cut. */
const CUT_DRIFT = 46;
/** A stroke that stops short closes its cut over this length, as a crack does. */
const HINGE = 90;
const OPEN_MS = 170;
const HOLD_MS = 420;
const HEAL_MS = 720;
const SLICE_MS = OPEN_MS + HOLD_MS + HEAL_MS;
/** The halves turn apart by this much, opening wider towards where the blade left. */
const TURN = 0.032;
/** And are carried this far along the blade, as a share of the gap. */
const CARRY = 0.45;
const MAX_SLICES = 5;
const MAX_SPARKS = 220;
const SPARK_GRAVITY = 0.0012; // px per ms squared
/** A finger that stays this long is a press and pushes; one that moves on sooner is a swipe and slices. */
const TOUCH_HOLD_MS = 160;
/** A click too short to see still pushes for this long. */
const PUSH_MIN_MS = 220;

type PortraitParticle = {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  density: number;
  edge: number;
  glyph: string;
  kind: 'dot' | 'glyph';
  size: number;
  signal: number;
  phase: number;
};

type Slice = {
  ax: number;
  ay: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  /** How far along its line the blade had come, and when. */
  passes: { along: number; at: number }[];
  /** When the blade left the cut; -1 while it is still cutting. */
  endedAt: number;
};

type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number };

type TrailPoint = { x: number; y: number; at: number; speed: number };

type PortraitController = {
  move: (x: number, y: number) => void;
  /** Puts the blade down at a point without a stroke from wherever it was. */
  aim: (x: number, y: number) => void;
  leave: () => void;
  press: (x: number, y: number) => void;
  release: () => void;
  cancel: () => void;
  snap: (x: number, y: number) => void;
};

const particleHash = (column: number, row: number) => {
  const value = Math.sin(column * 12.9898 + row * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** How far a cut stands open where the blade passed `age` ms ago: it opens at once, holds, and knits back. */
const cutOpening = (age: number) => {
  if (age <= 0 || age >= SLICE_MS) return 0;
  if (age < OPEN_MS) return easeOutCubic(age / OPEN_MS);
  if (age < OPEN_MS + HOLD_MS) return 1;
  return 1 - easeInOutCubic((age - OPEN_MS - HOLD_MS) / HEAL_MS);
};

/** How much of the cut reaches a point `along` its line: all of it where the blade went, tapering past its ends. */
const cutReach = (slice: Slice, along: number) => {
  const first = slice.passes[0].along;
  const last = slice.passes[slice.passes.length - 1].along;
  if (along < first) return smooth(1 - (first - along) / HINGE);
  if (along > last) return slice.endedAt >= 0 ? smooth(1 - (along - last) / HINGE) : 0;
  return 1;
};

/** When the blade reached `along` on a cut; past its tip while it is still cutting, not yet. */
const passedAt = (slice: Slice, along: number) => {
  const { passes } = slice;
  const first = passes[0];
  const last = passes[passes.length - 1];
  if (along <= first.along) return first.at;
  if (along >= last.along) return slice.endedAt >= 0 ? last.at : Number.POSITIVE_INFINITY;
  let low = 0;
  let high = passes.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (passes[middle].along <= along) low = middle;
    else high = middle;
  }
  const a = passes[low];
  const b = passes[high];
  return a.at + ((along - a.along) / Math.max(1e-6, b.along - a.along)) * (b.at - a.at);
};

export const PortraitSignal = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<PortraitController | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const activeKeyRef = useRef<string | null>(null);
  const statusRef = useRef('Move / click');
  const touchRef = useRef<{ x: number; y: number; timer: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const particles: PortraitParticle[] = [];
    const pointer = { x: 0, y: 0, active: false };
    const push = { held: false, x: 0, y: 0, startedAt: -1, until: -1 };
    const size = { width: 1, height: 1, dpr: 1 };
    const lastSize = { width: 0, height: 0 };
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
      lastFastAt: 0,
      slice: null as Slice | null
    };
    const densities = { values: new Float32Array(0), columns: 0, rows: 0, cell: 1 };
    let portrait: HTMLImageElement | null = null;
    let animationFrame: number | null = null;
    let assemblyStartedAt = -1;
    let disposed = false;

    const updateStatus = (nextStatus: string) => {
      if (statusRef.current === nextStatus) return;
      statusRef.current = nextStatus;
    };

    const densityAt = (x: number, y: number) => {
      const column = Math.floor(x / densities.cell);
      const row = Math.floor(y / densities.cell);
      if (column < 0 || row < 0 || column >= densities.columns || row >= densities.rows) return 0;
      return densities.values[row * densities.columns + column];
    };

    // Where the blade crosses the figure, a few points fly from the cut and fall.
    const spray = (slice: Slice, from: number, to: number, now: number) => {
      for (let along = from; along < to && sparks.length < MAX_SPARKS; along += 5) {
        const x = slice.ax + slice.dx * along;
        const y = slice.ay + slice.dy * along;
        const density = densityAt(x, y);
        if (density < 0.1 || Math.random() > density * 0.75) continue;
        const side = Math.random() < 0.5 ? -1 : 1;
        const out = 0.05 + Math.random() * 0.17;
        const on = 0.04 + Math.random() * 0.16;
        sparks.push({
          x,
          y,
          vx: slice.nx * side * out + slice.dx * on,
          vy: slice.ny * side * out + slice.dy * on - 0.03 - Math.random() * 0.06,
          born: now,
          life: 380 + Math.random() * 460,
          size: 1 + Math.random() * 1.4
        });
      }
    };

    const cut = (slice: Slice, along: number, now: number) => {
      const last = slice.passes[slice.passes.length - 1];
      if (along <= last.along) return;
      spray(slice, last.along, along, now);
      slice.passes.push({ along, at: now });
    };

    const endSlice = (at: number) => {
      if (blade.slice) blade.slice.endedAt = at;
      blade.slice = null;
      blade.fast = false;
    };

    const startSlice = (x: number, y: number, now: number) => {
      const length = Math.hypot(x - blade.fromX, y - blade.fromY);
      if (length < CUT_SET || slices.length >= MAX_SLICES) return;
      const dx = (x - blade.fromX) / length;
      const dy = (y - blade.fromY) / length;
      const slice: Slice = {
        ax: blade.fromX,
        ay: blade.fromY,
        dx,
        dy,
        nx: -dy,
        ny: dx,
        passes: [{ along: 0, at: blade.fromAt }],
        endedAt: -1
      };
      slices.push(slice);
      blade.slice = slice;
      cut(slice, length, now);
      updateStatus('Slicing');
    };

    const aim = (x: number, y: number, now: number) => {
      endSlice(now);
      blade.x = x;
      blade.y = y;
      blade.at = now;
      blade.speed = 0;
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
      trail.push({ x, y, at: now, speed: blade.speed });
      if (blade.speed >= CUT_SPEED) {
        if (!blade.fast) {
          blade.fast = true;
          blade.fromX = blade.x;
          blade.fromY = blade.y;
          blade.fromAt = blade.at;
        }
        blade.lastFastAt = now;
        const slice = blade.slice;
        if (!slice) startSlice(x, y, now);
        else {
          const rx = x - slice.ax;
          const ry = y - slice.ay;
          if (Math.abs(rx * slice.nx + ry * slice.ny) > CUT_DRIFT) {
            // The stroke has curved away from its line: this cut ends here and the next starts from the last point.
            endSlice(blade.at);
            blade.fast = true;
            blade.fromX = blade.x;
            blade.fromY = blade.y;
            blade.fromAt = blade.at;
            startSlice(x, y, now);
          } else cut(slice, rx * slice.dx + ry * slice.dy, now);
        }
      } else if (blade.fast) endSlice(now);
      blade.x = x;
      blade.y = y;
      blade.at = now;
    };

    const draw = (now: number) => {
      context.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      context.clearRect(0, 0, size.width, size.height);
      context.fillStyle = PAPER;
      context.fillRect(0, 0, size.width, size.height);

      context.strokeStyle = 'rgba(242, 242, 242, 0.07)';
      context.lineWidth = 1;
      for (let index = 1; index < 4; index += 1) {
        const x = (size.width / 4) * index;
        const y = (size.height / 4) * index;
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, size.height);
        context.stroke();
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(size.width, y);
        context.stroke();
      }

      // While a press is held, the particles around it are pushed aside and swirl.
      const pushing = !reducedMotion.matches && (push.held || now < push.until);
      const pushRadius = Math.min(112, Math.max(76, size.width * 0.21));
      let movement = 0;
      const shouldSnapToSignal =
        !pointer.active && !pushing && assemblyStartedAt >= 0 && now - assemblyStartedAt > 1450;

      // A blade that has stopped has finished its cut, and cuts that have closed are gone.
      if (blade.slice && now - blade.lastFastAt > 90) endSlice(blade.lastFastAt);
      for (let index = slices.length - 1; index >= 0; index -= 1) {
        const slice = slices[index];
        if (slice.endedAt >= 0 && now - slice.passes[slice.passes.length - 1].at > SLICE_MS) slices.splice(index, 1);
      }
      while (trail.length && now - trail[0].at > TRAIL_MS) trail.shift();
      const gap = Math.min(22, Math.max(10, size.width * 0.034));

      particles.forEach((particle) => {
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
          const open = reach * cutOpening(age);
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

        const isParticle = particle.kind === 'dot';
        // Near the press the channel splits into greys and the rows shimmer sideways.
        const pushDistance = pushing ? Math.hypot(particle.x - push.x, particle.y - push.y) : Number.POSITIVE_INFINITY;
        const signalStrength = pushDistance < 94 ? 1 - pushDistance / 94 : 0;
        const color = signalStrength > 0 ? SIGNAL_COLORS[particle.signal] : INK;
        const shimmer = pushDistance < 132 ? Math.sin(particle.baseY * 0.17 + particle.phase) * signalStrength * 7 : 0;
        const drawX = particle.x + cutX + shimmer;
        const drawY = particle.y + cutY;
        const shown = Math.max(0.48 + Math.max(particle.density, particle.edge * 0.55) * 0.52, flash);

        context.globalAlpha = shown;
        context.fillStyle = color;
        if (isParticle) {
          const radius =
            Math.max(0.68, particle.size * Math.min(0.45, 0.11 + particle.density * 0.31 + particle.edge * 0.08)) *
            (1 + flash * 0.6);
          const drawDot = (x: number, fill: string) => {
            context.fillStyle = fill;
            context.beginPath();
            context.arc(x, drawY, radius, 0, Math.PI * 2);
            context.fill();
          };

          if (signalStrength === 0 && flash === 0 && particle.edge > 0.4 && particle.signal < 2) {
            context.globalAlpha = 0.16;
            drawDot(drawX - 0.9, SIGNAL_COLORS[0]);
            drawDot(drawX + 0.9, SIGNAL_COLORS[2]);
            context.globalAlpha = shown;
          }

          if (signalStrength > 0.18) {
            const channelShift = 1.5 + signalStrength * 3.5;
            context.globalAlpha = signalStrength * 0.38;
            drawDot(drawX - channelShift, SIGNAL_COLORS[(particle.signal + 1) % SIGNAL_COLORS.length]);
            drawDot(drawX + channelShift, SIGNAL_COLORS[(particle.signal + 2) % SIGNAL_COLORS.length]);
            context.globalAlpha = 0.5 + particle.density * 0.5;
          }
          drawDot(drawX, color);
        } else {
          context.font = `${particle.edge > 0.18 ? 700 : 500} ${particle.size}px "Courier New", monospace`;
          context.textAlign = 'center';
          context.textBaseline = 'middle';
          if (signalStrength > 0.18) {
            const channelShift = 1.5 + signalStrength * 3.5;
            context.globalAlpha = signalStrength * 0.42;
            context.fillStyle = SIGNAL_COLORS[(particle.signal + 1) % SIGNAL_COLORS.length];
            context.fillText(particle.glyph, drawX - channelShift, drawY);
            context.fillStyle = SIGNAL_COLORS[(particle.signal + 2) % SIGNAL_COLORS.length];
            context.fillText(particle.glyph, drawX + channelShift, drawY);
            context.globalAlpha = 0.46 + Math.max(particle.density, particle.edge) * 0.54;
            context.fillStyle = color;
          }
          context.fillText(particle.glyph, drawX, drawY);
        }
      });

      // What the blade knocks out of the figure, thrown and falling.
      context.fillStyle = INK;
      for (let index = sparks.length - 1; index >= 0; index -= 1) {
        const spark = sparks[index];
        const age = now - spark.born;
        if (age >= spark.life) {
          sparks.splice(index, 1);
          continue;
        }
        const left = 1 - Math.max(0, age) / spark.life;
        context.globalAlpha = left * left * 0.9;
        context.beginPath();
        context.arc(
          spark.x + spark.vx * age,
          spark.y + spark.vy * age + 0.5 * SPARK_GRAVITY * age * age,
          spark.size * (0.6 + 0.4 * left),
          0,
          Math.PI * 2
        );
        context.fill();
      }

      // The blade: a bright line that thins and fades behind the hand, drawn only as fast as a cut needs.
      context.strokeStyle = INK;
      context.lineCap = 'round';
      for (let index = 1; index < trail.length; index += 1) {
        const from = trail[index - 1];
        const to = trail[index];
        const fade = Math.max(0, 1 - (now - to.at) / TRAIL_MS);
        const strength = fade * smooth((to.speed - TRAIL_SPEED) / (CUT_SPEED - TRAIL_SPEED));
        if (strength <= 0.01) continue;
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.globalAlpha = strength * 0.14;
        context.lineWidth = 3 + 9 * fade;
        context.stroke();
        context.globalAlpha = strength * 0.95;
        context.lineWidth = 0.6 + 2.8 * fade;
        context.stroke();
      }

      context.globalAlpha = 1;
      if (shouldSnapToSignal) {
        assemblyStartedAt = -1;
        updateStatus('Signal stable');
      }

      if (pushing) {
        context.globalAlpha = 1;
        context.strokeStyle = 'rgba(242, 242, 242, 0.36)';
        context.lineWidth = 1;
        context.setLineDash([2, 7]);
        context.beginPath();
        context.arc(push.x, push.y, pushRadius, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
      }

      const shouldContinue =
        !reducedMotion.matches &&
        (pushing || movement > particles.length * 0.008 || slices.length > 0 || sparks.length > 0 || trail.length > 0);
      if (shouldContinue) {
        animationFrame = window.requestAnimationFrame(draw);
      } else {
        animationFrame = null;
        if (statusRef.current === 'Assembling' || statusRef.current === 'Reassembling') {
          updateStatus('Signal stable');
        }
      }
    };

    const requestDraw = () => {
      if (animationFrame === null) animationFrame = window.requestAnimationFrame(draw);
    };

    const rebuild = () => {
      if (!portrait || disposed) return;
      const bounds = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(bounds.width));
      const height = Math.max(1, Math.round(bounds.height));
      if (Math.abs(lastSize.width - width) < 2 && Math.abs(lastSize.height - height) < 2 && particles.length) {
        return;
      }

      lastSize.width = width;
      lastSize.height = height;
      size.width = width;
      size.height = height;
      size.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * size.dpr);
      canvas.height = Math.round(height * size.dpr);

      const cell = width < 420 ? 4.1 : 4.75;
      const columns = Math.max(1, Math.ceil(width / cell));
      const rows = Math.max(1, Math.ceil(height / cell));
      const sampler = document.createElement('canvas');
      sampler.width = columns;
      sampler.height = rows;
      const sampleContext = sampler.getContext('2d', { willReadFrequently: true });
      if (!sampleContext) return;

      sampleContext.fillStyle = PAPER;
      sampleContext.fillRect(0, 0, columns, rows);
      // Cover the frame, anchored at the top so the hair stays in.
      const scale = Math.max(columns / portrait.naturalWidth, rows / portrait.naturalHeight);
      const renderedWidth = portrait.naturalWidth * scale;
      const renderedHeight = portrait.naturalHeight * scale;
      sampleContext.drawImage(portrait, (columns - renderedWidth) / 2, 0, renderedWidth, renderedHeight);
      const pixels = sampleContext.getImageData(0, 0, columns, rows).data;
      const luminanceMap = new Float32Array(columns * rows);
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const pixel = (row * columns + column) * 4;
          luminanceMap[row * columns + column] =
            pixels[pixel] * 0.2126 + pixels[pixel + 1] * 0.7152 + pixels[pixel + 2] * 0.0722;
        }
      }

      densities.values = new Float32Array(columns * rows);
      densities.columns = columns;
      densities.rows = rows;
      densities.cell = cell;
      for (let index = 0; index < luminanceMap.length; index += 1) {
        densities.values[index] = Math.pow(Math.max(0, Math.min(1, (luminanceMap[index] - 22) / 190)), 0.9);
      }

      particles.length = 0;
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const luminance = luminanceMap[row * columns + column];
          const density = Math.pow(Math.max(0, Math.min(1, (luminance - 22) / 190)), 0.9);
          const left = luminanceMap[row * columns + Math.max(0, column - 1)];
          const right = luminanceMap[row * columns + Math.min(columns - 1, column + 1)];
          const above = luminanceMap[Math.max(0, row - 1) * columns + column];
          const below = luminanceMap[Math.min(rows - 1, row + 1) * columns + column];
          const edge = Math.min(1, (Math.abs(right - left) + Math.abs(below - above)) / 185);
          const hash = particleHash(column, row);

          const inkCoverage = Math.min(1, density * 1.08 + edge * 0.34);
          if (density < 0.085 && edge < 0.28) continue;
          if (inkCoverage < 0.065) continue;
          if (density < 0.075 && edge < 0.16 && hash > inkCoverage * 4.5) continue;

          const angle = hash * Math.PI * 2;
          const scatter = reducedMotion.matches ? 0 : 14 + hash * 44;
          const baseX = (column + 0.5) * cell;
          const baseY = (row + 0.5) * cell;
          const glyphWeight = Math.max(density, edge * 0.78);
          const glyphIndex = Math.min(GLYPHS.length - 1, Math.max(1, Math.floor(glyphWeight * (GLYPHS.length - 1))));
          particles.push({
            baseX,
            baseY,
            x: baseX + Math.cos(angle) * scatter,
            y: baseY + Math.sin(angle) * scatter,
            vx: 0,
            vy: 0,
            density,
            edge,
            glyph: GLYPHS[glyphIndex],
            kind: density > 0.76 && edge < 0.26 && hash < 0.18 ? 'glyph' : 'dot',
            size: cell * (0.86 + glyphWeight * 0.42),
            signal: Math.floor(hash * SIGNAL_COLORS.length) % SIGNAL_COLORS.length,
            phase: hash * Math.PI * 2
          });
        }
      }

      assemblyStartedAt = reducedMotion.matches ? -1 : performance.now();
      updateStatus(reducedMotion.matches ? 'Static signal' : 'Assembling');
      requestDraw();
    };

    const press = (x: number, y: number) => {
      if (reducedMotion.matches) {
        updateStatus('Static signal');
        return;
      }
      // A press ends any cut, then pushes the particles aside around it until it is let go.
      endSlice(performance.now());
      blade.at = 0;
      push.x = x;
      push.y = y;
      push.startedAt = performance.now();
      push.until = -1;
      push.held = true;
      pointer.x = x;
      pointer.y = y;
      updateStatus('Displacing');
      requestDraw();
    };
    const release = () => {
      if (!push.held) return;
      push.held = false;
      push.until = Math.max(performance.now(), push.startedAt + PUSH_MIN_MS);
      assemblyStartedAt = push.until;
      updateStatus('Reassembling');
      requestDraw();
    };
    const cancel = () => {
      activePointerRef.current = null;
      activeKeyRef.current = null;
      pointer.active = false;
      endSlice(performance.now());
      blade.at = 0;
      release();
      push.until = -1;
      requestDraw();
    };
    controllerRef.current = {
      move: (x, y) => {
        if (reducedMotion.matches) return;
        pointer.x = x;
        pointer.y = y;
        pointer.active = true;
        if (push.held) {
          push.x = x;
          push.y = y;
        } else swipe(x, y, performance.now());
        requestDraw();
      },
      aim: (x, y) => {
        if (!reducedMotion.matches) aim(x, y, performance.now());
      },
      leave: () => {
        pointer.active = false;
        endSlice(performance.now());
        blade.at = 0;
        assemblyStartedAt = performance.now();
        if (!push.held) updateStatus('Reassembling');
        requestDraw();
      },
      press,
      release,
      cancel,
      snap: (x, y) => {
        press(x, y);
        release();
      }
    };

    const resizeObserver = new ResizeObserver(rebuild);
    resizeObserver.observe(canvas);
    const onMotionChange = () => {
      if (reducedMotion.matches) {
        cancel();
        push.held = false;
        push.until = -1;
        pointer.active = false;
        slices.length = 0;
        sparks.length = 0;
        trail.length = 0;
        updateStatus('Static signal');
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
        if (disposed) return;
        portrait = image;
        rebuild();
      })
      .catch(() => updateStatus('Signal unavailable'));

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      reducedMotion.removeEventListener('change', onMotionChange);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
      window.clearTimeout(touchRef.current?.timer);
      controllerRef.current = null;
    };
  }, []);

  const localPoint = (event: PointerEvent<HTMLButtonElement> | ReactMouseEvent<HTMLButtonElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.detail === 0 && event.clientX === 0 && event.clientY === 0) {
      return { x: bounds.width / 2, y: bounds.height / 2 };
    }
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };

  /** Ends the wait that tells a finger's swipe from its press, and returns where the finger came down. */
  const settleTouch = () => {
    const touch = touchRef.current;
    if (touch) window.clearTimeout(touch.timer);
    touchRef.current = null;
    return touch;
  };

  const movePortrait = (event: PointerEvent<HTMLButtonElement>) => {
    if (activePointerRef.current !== null && activePointerRef.current !== event.pointerId) return;
    if (event.pointerType === 'touch' && activePointerRef.current === null) return;
    const point = localPoint(event);
    const touch = touchRef.current;
    if (touch) {
      // Still deciding: a finger that sets off is swiping, so it slices instead of pushing.
      if (Math.hypot(point.x - touch.x, point.y - touch.y) < 10) return;
      settleTouch();
    }
    controllerRef.current?.move(point.x, point.y);
  };

  const snapPortrait = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (event.detail !== 0) return;
    const point = localPoint(event);
    controllerRef.current?.snap(point.x, point.y);
  };

  return (
    <figure className="mobile-portrait-signal isolate mx-auto w-full max-w-[42rem] lg:mx-0">
      <div className="border-y border-current/30">
        <button
          type="button"
          aria-label="Portrait of Mykhailo Kloz. Swipe across it to slice it; press and hold to push the particles aside."
          onPointerMove={movePortrait}
          onPointerLeave={() => controllerRef.current?.leave()}
          onPointerDown={(event) => {
            event.stopPropagation();
            if (
              !event.isPrimary ||
              event.button !== 0 ||
              activePointerRef.current !== null ||
              activeKeyRef.current !== null
            )
              return;
            activePointerRef.current = event.pointerId;
            event.currentTarget.setPointerCapture(event.pointerId);
            const point = localPoint(event);
            if (event.pointerType !== 'touch') {
              controllerRef.current?.press(point.x, point.y);
              return;
            }
            // A finger that stays is a press; one that moves on at once is a swipe. Wait a moment to tell.
            settleTouch();
            controllerRef.current?.aim(point.x, point.y);
            touchRef.current = {
              ...point,
              timer: window.setTimeout(() => {
                if (settleTouch()) controllerRef.current?.press(point.x, point.y);
              }, TOUCH_HOLD_MS)
            };
          }}
          onPointerUp={(event) => {
            if (activePointerRef.current !== event.pointerId) return;
            activePointerRef.current = null;
            // A tap too short to tell pushes briefly where it landed, as a click does.
            const tap = settleTouch();
            if (tap) controllerRef.current?.snap(tap.x, tap.y);
            else controllerRef.current?.release();
            const bounds = event.currentTarget.getBoundingClientRect();
            if (
              event.pointerType === 'touch' ||
              event.clientX < bounds.left ||
              event.clientX > bounds.right ||
              event.clientY < bounds.top ||
              event.clientY > bounds.bottom
            )
              controllerRef.current?.leave();
          }}
          onPointerCancel={() => {
            settleTouch();
            controllerRef.current?.cancel();
          }}
          onLostPointerCapture={() => {
            settleTouch();
            if (activePointerRef.current !== null) controllerRef.current?.cancel();
          }}
          onBlur={() => {
            settleTouch();
            controllerRef.current?.cancel();
          }}
          onContextMenu={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            if (event.repeat || activeKeyRef.current !== null || activePointerRef.current !== null) return;
            activeKeyRef.current = event.key;
            const bounds = event.currentTarget.getBoundingClientRect();
            controllerRef.current?.press(bounds.width / 2, bounds.height / 2);
          }}
          onKeyUp={(event) => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            if (activeKeyRef.current !== event.key) return;
            activeKeyRef.current = null;
            controllerRef.current?.release();
            controllerRef.current?.leave();
          }}
          onClick={snapPortrait}
          data-cursor="Snap"
          data-signal
          data-signal-color="#f2f2f2"
          className="relative block aspect-[5/4] w-full touch-pan-y select-none overflow-hidden bg-black text-left">
          <span
            className="absolute inset-0 flex items-center justify-center font-display text-[clamp(4rem,16vw,9rem)] text-white/[0.05] before:content-['MK']"
            aria-hidden="true"
          />
          <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden="true" />
        </button>
      </div>
    </figure>
  );
};
