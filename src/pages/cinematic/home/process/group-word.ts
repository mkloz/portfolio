import { clamp, easeInOutCubic, easeOutCubic, lerp, segmentProgress as seg } from '@/lib/cinematic/easing';
import { MATCH_GROUP_SIZE, type MatchSimulation } from '@/lib/cinematic/matching/beam-search';

import type { WordType } from '../bridge/skills-word';
import { thrown } from '../bridge/word-run';
import { WINDOW_CX, WINDOW_CY, WINDOW_HEIGHT, WINDOW_LEFT, WINDOW_TOP, WINDOW_WIDTH } from './geometry';
import { GREYS, GRID_X, GRID_Y, GROUP_CELL, groupShade, SCORE_FONT, SQUARE } from './match-grid';

// The group of six that the matching finds has six columns, and the word that comes next has six letters. Each column
// closes up into one bar, goes to the place of its letter, and there the letter is cut out of it. The button beside the
// group, as white as they are, draws in to a ball and jumps to the end of the word as its full stop.
// Everything follows from `turn`, 0 to 1, so it runs both ways with the scroll. Lengths are the panel's.

/** When it happens, as shares of `turn`. The last column goes first, and the others follow it out of its way. */
const CLOSE = [0, 0.24] as const;
const GO = [0.14, 0.62] as const;
const CUT = [0.5, 0.9] as const;
const LATER = 0.026;
const DRAW_IN = [0.06, 0.34] as const;
const JUMP = [0.34, 0.78] as const;
/** Two more bounces: until when, and how high, as shares of the word's height. */
const BOUNCES = [
  [0.78, 0.91, 0.13],
  [0.91, 1, 0.035]
] as const;
/** How far over the word the ball goes on its way. */
const OVER = 70;

/** How deep each letter's openings go into its box, as shares of a capital's height: an edge this thick fills them. */
const OPENINGS: Readonly<Record<string, number>> = { S: 0.25, K: 0.28, I: 0.04, L: 0.42 };
const CAPITAL = 0.861;

export interface Button {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly label: string;
}

/** The word in the panel's own units: the panel grows with a wide window about its middle, and the word does not. */
function inPanel({ letters, size, floor, stop }: WordType, grow: number) {
  const x = (at: number) => (at - WINDOW_LEFT - WINDOW_CX) / grow + WINDOW_CX;
  const y = (at: number) => (at - WINDOW_TOP - WINDOW_CY) / grow + WINDOW_CY;
  return {
    letters: letters.map((letter) => ({ char: letter.char, x: x(letter.x) })),
    size: size / grow,
    floor: y(floor),
    stop: { x: x(stop.x), y: y(stop.y), size: stop.size / grow }
  };
}

/** Draws it, and returns how far right the last column reaches: the words beside the group give way to it. */
export function drawGroupWord(
  context: CanvasRenderingContext2D,
  density: number,
  simulation: MatchSimulation,
  turn: number,
  type: WordType,
  grow: number,
  button: Button
) {
  context.setTransform(density, 0, 0, density, 0, 0);
  context.clearRect(0, 0, WINDOW_WIDTH, WINDOW_HEIGHT);
  const word = inPanel(type, grow);
  const capital = CAPITAL * word.size;
  const { matchedGroup, participantCount, scores } = simulation;
  const close = easeInOutCubic(seg(turn, ...CLOSE));
  const gap = SQUARE.gap * (1 - close);
  const corner = SQUARE.corner * (1 - close);
  let reach = 0;

  word.letters.slice(0, MATCH_GROUP_SIZE).forEach(({ char, x }, column) => {
    const later = LATER * (MATCH_GROUP_SIZE - 1 - column);
    const gone = easeInOutCubic(seg(turn, GO[0] + later, GO[1] - LATER * (MATCH_GROUP_SIZE - 1) + later));
    context.font = `400 ${word.size}px 'Cinematic Anton', sans-serif`;
    context.textAlign = 'start';
    const ink = context.measureText(char);
    // From the column to the box of its letter.
    const left = lerp(GRID_X + column * GROUP_CELL + SQUARE.gap / 2, x - ink.actualBoundingBoxLeft, gone);
    const right = lerp(GRID_X + (column + 1) * GROUP_CELL - SQUARE.gap / 2, x + ink.actualBoundingBoxRight, gone);
    const top = lerp(GRID_Y + SQUARE.gap / 2, word.floor - ink.actualBoundingBoxAscent, gone);
    const foot = lerp(
      GRID_Y + MATCH_GROUP_SIZE * GROUP_CELL - SQUARE.gap / 2,
      word.floor + ink.actualBoundingBoxDescent,
      gone
    );
    reach = Math.max(reach, right);

    if (close < 1) {
      const step = (foot - top + gap) / MATCH_GROUP_SIZE;
      for (let row = 0; row < MATCH_GROUP_SIZE; row++) {
        const y = top + row * step;
        context.fillStyle = GREYS[Math.round(lerp(groupShade(simulation, row, column), 255, close))];
        context.beginPath();
        // A hair longer than its place, so that no seam shows once they meet.
        context.roundRect(left, y, right - left, step - gap + (row < MATCH_GROUP_SIZE - 1 ? close : 0), corner);
        context.fill();
        const reads = 1 - seg(close, 0, 0.5);
        if (row === column || !reads) continue;
        context.font = SCORE_FONT;
        context.textAlign = 'center';
        context.fillStyle = `rgba(0,0,0,${reads.toFixed(3)})`;
        const score = scores[matchedGroup[row] * participantCount + matchedGroup[column]];
        context.fillText(String(score), (left + right) / 2, y + (step - gap) / 2 + 10);
      }
      return;
    }

    const cut = easeInOutCubic(seg(turn, CUT[0] + later, CUT[1] - LATER * (MATCH_GROUP_SIZE - 1) + later));
    context.fillStyle = '#fff';
    if (!cut) {
      context.fillRect(left, top, right - left, foot - top);
      return;
    }
    // The letter with an edge so thick that it fills its box. The edge draws in, and what it kept shut opens.
    const edge = 2 * (OPENINGS[char] ?? 0.3) * capital * (1 - cut);
    context.save();
    context.beginPath();
    context.rect(left, top, right - left, foot - top);
    if (edge > 0) context.clip();
    context.fillText(char, x, word.floor);
    if (edge > 0) {
      context.strokeStyle = '#fff';
      context.lineJoin = 'miter';
      context.miterLimit = 3;
      context.lineWidth = edge;
      context.strokeText(char, x, word.floor);
    }
    context.restore();
  });

  drawStop(context, turn, word.stop, capital, button);
  return reach;
}

function drawStop(
  context: CanvasRenderingContext2D,
  turn: number,
  stop: WordType['stop'],
  capital: number,
  button: Button
) {
  const drawn = easeInOutCubic(seg(turn, ...DRAW_IN));
  const jump = seg(turn, ...JUMP);
  const foot = stop.y + stop.size / 2;
  const from = button.y + button.height / 2 + stop.size / 2;
  // It stands on its foot, and is thrown up and over to where it lands.
  let y = thrown(jump, from, foot, stop.y - capital / 2 - OVER);
  for (const [start, end, height] of BOUNCES) {
    const s = seg(turn, start, end);
    if (s > 0 && s < 1) y = foot - 4 * height * capital * s * (1 - s);
  }
  const x = lerp(button.x + button.width / 2, stop.x, jump);
  // Flat as it sets off and as it lands, and drawn out between.
  const flat = Math.max(...[JUMP[0], JUMP[1], BOUNCES[0][1]].map((at) => clamp(1 - Math.abs(turn - at) / 0.022)), 0);
  const long = jump > 0 && jump < 1 ? 0.16 * (1 - flat) * Math.abs(1 - 2 * jump) : 0;
  const [wide, high] = [1 + 0.26 * flat - long * 0.8, 1 - 0.24 * flat + long];
  const width = lerp(button.width, stop.size, drawn) * wide;
  const height = lerp(button.height, stop.size, drawn) * high;
  const middle = drawn < 1 ? button.y + button.height / 2 : y - height / 2;
  const radius = lerp(10, Math.min(width, height) / 2, easeOutCubic(drawn));
  const box = [x - width / 2, middle - height / 2, width, height, radius] as const;
  // What it stood on while it was a key.
  if (drawn < 1) {
    context.fillStyle = '#8f8f8f';
    context.beginPath();
    context.roundRect(box[0], box[1] + 3 * (1 - drawn), width, height, radius);
    context.fill();
  }
  context.fillStyle = '#fff';
  context.beginPath();
  if (drawn < 1) context.roundRect(...box);
  else context.ellipse(x, middle, width / 2, height / 2, 0, 0, 2 * Math.PI);
  context.fill();
  const reads = 1 - seg(turn, 0, DRAW_IN[0] + 0.06);
  if (!reads) return;
  context.font = "600 14px 'Cinematic DM Sans', sans-serif";
  context.textAlign = 'center';
  context.fillStyle = `rgba(0,0,0,${reads.toFixed(3)})`;
  context.fillText(button.label, x, middle + 5);
}
