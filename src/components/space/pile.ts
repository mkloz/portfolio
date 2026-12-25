/**
 * What the film's sections put into the space behind them (space-gl.ts), written anew for each frame: sheets of paper,
 * blocks with round corners, and lines, in the order they are drawn, each seen through a camera.
 */

import { createStir } from '@/lib/cinematic/stir';

/** A camera: from a place, with `z` toward the viewer, to the window. Column by column, as the graphics card reads it. */
export type Matrix = Float32Array;

/** How many numbers describe one sheet, one block and one line; the writers below fill them in this order. */
const SHEET = 21;
const BLOCK = 16;
const LINE = 12;
export const SHEETS_MOST = 1200;
export const BLOCKS_MOST = 380;
export const LINES_MOST = 16;

/** What is drawn on a sheet. */
const PLAIN = 0;
export const TABLE = 1;
export const SHADOW = 2;
export const PICTURE = 3;

export interface Sheet {
  /** Its middle. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Its size and the radius of its corners. */
  readonly width: number;
  readonly height: number;
  readonly corner: number;
  /** How it is turned: about its level axis, its upright one, and in its own plane, in radians. */
  readonly pitch?: number;
  readonly yaw?: number;
  readonly roll?: number;
  /** How far its sides are bent up, as a sheet of paper's in the air. */
  readonly curl?: number;
  readonly kind?: number;
  /** 0 is black and 1 is white. */
  readonly tone: number;
  readonly alpha: number;
  /** How far out of focus it is, in its own units. */
  readonly soft?: number;
  /** How far it is lit, 0 to 1: a table turns white. */
  readonly lit?: number;
  /** For a table, which one, how many rows it has, and how large it is drawn; for a picture, which one, how much of its colours it
   * has, and how far they come apart. */
  readonly a?: number;
  readonly b?: number;
  readonly c?: number;
}
export interface Block {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  readonly corner: number;
  /** How tall it stands, and how much of its upper edge is taken off. */
  readonly tall: number;
  readonly bevel: number;
  readonly tone: number;
  readonly alpha: number;
  /** Which name is printed on it, or -1, and how dark or light the print is: 0 to 1. */
  readonly label?: number;
  readonly ink?: number;
  readonly print?: number;
}
export interface Line {
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
  /** In the window's pixels. */
  readonly width: number;
  readonly alpha: number;
  /** How much of it is drawn, from its start; how far its dashes have run, in pixels. */
  readonly drawn: number;
  readonly run: number;
}

/** A ring of words round the viewer, far behind the middle and near at the sides. */
export interface Ring {
  readonly view: Matrix;
  readonly radius: number;
  readonly height: number;
  /** Where its middle is, toward the viewer, and how far it has turned, in whole turns. */
  readonly z: number;
  readonly turn: number;
  readonly tone: number;
  readonly shown: number;
}
/** Which way the light comes from. */
export type Light = readonly [number, number, number];
/** It is over the viewer's left shoulder. */
export const LIGHT: Light = [-0.42, -0.5, 0.76];

export type PileKind = 'sheets' | 'blocks' | 'lines';

/** A list of instances for the graphics card, written anew for each frame. */
export interface Batch {
  readonly data: Float32Array;
  count: number;
}
const batch = (size: number, most: number): Batch => ({ data: new Float32Array(size * most), count: 0 });

/** A picture takes this many seconds to come out of the dark. */
const APPEARS = 1.2;

interface Run {
  readonly kind: PileKind;
  readonly view: Matrix;
  readonly light: Light;
  readonly from: number;
  to: number;
}

export class Pile {
  readonly sheets = batch(SHEET, SHEETS_MOST);
  readonly blocks = batch(BLOCK, BLOCKS_MOST);
  readonly lines = batch(LINE, LINES_MOST);
  /** What to draw, in order: a run of sheets, blocks or lines, and the camera they are seen through. */
  readonly runs: Run[] = [];
  /** What is put down from now on is seen through this, in this light. */
  view: Matrix = new Float32Array(16);
  light = LIGHT;
  /** The view into the dark behind the stage (views.ts). */
  air = this.view;
  /** Seconds, for what sways and drifts by itself: they stop while nobody is there, and with reduced motion. */
  time = 40;
  ring: Ring | null = null;
  /** How many specks there are besides the dust, and how much of them there is. */
  specks = { count: 0, shown: 0 };
  /** When each picture came, by this clock (host.ts); it shows itself over a moment. */
  readonly pictures: number[] = [];
  /** How light each is on the whole, 0 to 1. */
  readonly lights: number[] = [];
  /** How far the colours of the pictures come apart, going by quickly (host.ts). */
  readonly stir = createStir();
  arrived(index: number) {
    const at = this.pictures[index];
    return at === undefined ? 0 : Math.min(1, (this.time - at) / APPEARS);
  }

  /** A new frame, seen like this. */
  open(air: Matrix) {
    this.sheets.count = this.blocks.count = this.lines.count = this.runs.length = 0;
    this.ring = null;
    this.specks = { count: 0, shown: 0 };
    this.view = this.air = air;
    this.light = LIGHT;
  }
  private run(kind: PileKind, at: number) {
    const last = this.runs[this.runs.length - 1];
    if (last?.kind === kind && last.view === this.view) last.to = at + 1;
    else this.runs.push({ kind, view: this.view, light: this.light, from: at, to: at + 1 });
  }
  sheet(sheet: Sheet) {
    const { data, count } = this.sheets;
    if (count >= SHEETS_MOST || sheet.alpha <= 0.003) return;
    const { x, y, z, width, height, corner, pitch = 0, yaw = 0, roll = 0 } = sheet;
    const [sp, cp, sy, cy, sr, cr] = [
      Math.sin(pitch),
      Math.cos(pitch),
      Math.sin(yaw),
      Math.cos(yaw),
      Math.sin(roll),
      Math.cos(roll)
    ];
    const [w, h] = [width / 2, height / 2];
    data.set(
      [
        x,
        y,
        z,
        // Across and down it, each half as long as it is.
        (cr * cy + sr * sy * sp) * w,
        sr * cp * w,
        (-cr * sy + sr * cy * sp) * w,
        (-sr * cy + cr * sy * sp) * h,
        cr * cp * h,
        (sr * sy + cr * cy * sp) * h,
        w,
        h,
        Math.min(corner, w, h),
        sheet.soft ?? 0,
        sheet.tone,
        sheet.alpha,
        sheet.kind ?? PLAIN,
        sheet.curl ?? 0,
        sheet.lit ?? 0,
        sheet.a ?? 0,
        sheet.b ?? 0,
        sheet.c ?? 0
      ],
      count * SHEET
    );
    this.run('sheets', this.sheets.count++);
  }
  block(block: Block) {
    const { data, count } = this.blocks;
    if (count >= BLOCKS_MOST || block.alpha <= 0.003) return;
    const { x, y, z, width, height, corner, tall, bevel, tone, alpha, label = -1, ink = 0, print = 1 } = block;
    data.set(
      [x, y, z, tall, width / 2, height / 2, corner, bevel, tone, alpha, label, ink, print, 0, 0, 0],
      count * BLOCK
    );
    this.run('blocks', this.blocks.count++);
  }
  line({ from, to, width, alpha, drawn, run }: Line) {
    const { data, count } = this.lines;
    if (count >= LINES_MOST || alpha <= 0.003 || drawn <= 0) return;
    data.set([...from, ...to, width, alpha, drawn, run, 0, 0], count * LINE);
    this.run('lines', this.lines.count++);
  }
}
