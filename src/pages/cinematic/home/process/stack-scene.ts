import { type Block, type Matrix, type Pile, SHADOW, TABLE } from '@/components/space/pile';
import { schema } from '@/data/cinematic/home-schema';
import { clamp, easeInOutCubic, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

import { moduleHasApi, modules, TILE_HEIGHT, TILE_WIDTH } from './backend-geometry';
import { WINDOW_CX, WINDOW_CY, WINDOW_HEIGHT, WINDOW_WIDTH, zoomedNodeRect } from './geometry';
import { COUNTS_FROM } from './key-names';
import { pins, type Traffic } from './traffic';

/**
 * The build as things: four boards that float one over the other, thin sheets of paper on the lowest, a key for every
 * module on the next, a dot for every route on the third, and the app itself on the top one. Nothing holds them together
 * but the requests on their way (traffic.ts).
 */

/** A board: how thick it is, how far it reaches past the window it is as large as, and its corners. */
const BOARD = { thick: 17, past: 16, corner: 30, bevel: 3 } as const;
/** How light each board is, from the lowest. */
const BOARD_TONES = [0.105, 0.12, 0.15, 0.135] as const;
/** How much lighter a board and what lies on it get under the pointer. */
const GLOWS = { board: [0.15, 0.13, 0.13, 0.22], table: 0.2, key: 0.3, panel: 0.16, stud: 0.3 } as const;
/** The shadow a board throws on what is under it, from over the viewer's left shoulder, and how dark it is. */
const CASTS = { x: 34, y: 30, soft: 120, dark: 0.32 } as const;
/** A key: how tall it stands, and how far it comes off its board when it is asked for. */
export const KEY = { tall: 21, corner: 13, bevel: 4.5, gap: 3 } as const;
export const LIFTS = 42;
/** From how far over its place a key drops onto the board. */
const DROPS = 190;
export const KEY_TONES = { rest: 0.95, quiet: 0.32 } as const;
/** The key the camera goes in on turns into the dark that the matching is worked out in. */
const ENTERED_TONE = 0.1;
/** A table: on its board, on the map before there is a board, and in the dark, from the nearest to the farthest. */
const TABLE_TONES = { board: 0.24, map: 0.115, far: [0.13, 0.045] } as const;
/** A table in the dark within this share of half the window's height from the pointer turns to face it, and is this much
 * lighter. */
const TORCH = { reach: 0.9, light: 0.13 } as const;
/** Round as the tables that are read are. */
const CORNER = 2.4;
/** A sheet of paper lies this far over its board, and is lifted this far when it is lit. */
export const PAPER = [3, 16] as const;
/** A route is a stud: this wide and this tall, more when it is asked for, and how light. */
const STUD = { wide: [6.4, 7.6], tall: [3.4, 9], tones: [0.62, 1] } as const;
/** A request is a thin rod: this wide, and longer where it is quicker; and it comes from this far over the routes. */
const ROD = { wide: 6, tone: 1.7, long: [46, 78], from: 560 } as const;
const PANEL = { tall: 3, tone: 0.24, lit: 0.42 } as const;

/** The tables that are seen in the dark behind the ones that are read: enough to tell that there are more. */
const AFAR: readonly number[] = [30, 43, 45, 68, 94, 114, 119];

const tables = schema.nodes.map(([, , , rows, isCore], i) => {
  const [x, y, width, height] = zoomedNodeRect(i);
  const chance = (salt: number) => {
    const value = Math.sin((i + 1) * salt) * 43758.5453;
    return value - Math.floor(value);
  };
  const [a, b, c, d, e] = [12.9898, 78.233, 37.719, 4.1414, 93.989].map(chance);
  return {
    x: x + width / 2,
    y: y + height / 2,
    width,
    height,
    rows,
    isCore,
    /** Before it takes its place on the map it hangs in the dark behind the tables that are read. */
    far: {
      x: WINDOW_CX + (a - 0.5) * 6400,
      y: WINDOW_CY + (b - 0.5) * 3900,
      z: -lerp(1500, 5200, c),
      size: lerp(2.6, 4.6, d),
      turn: [(b - 0.5) * 1.1, (c - 0.5) * 1.5, (e - 0.5) * 1.3] as const,
      depth: c,
      slow: lerp(0.09, 0.19, e),
      from: a * 40
    },
    /** Only a few are seen there; the rest come out of the dark on their way to the map. */
    seen: AFAR.includes(i),
    late: clamp(Math.hypot(x + width / 2 - WINDOW_CX, (y + height / 2 - WINDOW_CY) * 1.4) / 560) * 0.45
  };
});
/** The farthest is drawn first, so that the nearer ones lie over it. */
const order = tables.map((_, i) => i).sort((a, b) => tables[a].far.z - tables[b].far.z);
/** A key is there at once, high over its place, and falls. */
const comes = (there: number) => segmentProgress(there, 0, 0.3);
const lands = (there: number) => segmentProgress(there, 0.05, 1) ** 2.2;

export interface StackScene {
  readonly time: number;
  /** How high each board is, and how much of it there is. */
  readonly depths: readonly number[];
  readonly shown: readonly number[];
  /** How lit each is for the pointer. */
  readonly glows: readonly number[];
  /** 1 once the boards are boards: flat, the tables hang in the open. */
  readonly boards: number;
  /** How much of its height a key has. */
  readonly standing: number;
  /** How much is left of what is round the key that the camera goes in on. */
  readonly around: number;
  /** For each module: how much of its key has come, how light it is, how far it is lifted, and how lit its routes. */
  readonly there: readonly number[];
  readonly tones: readonly number[];
  readonly lifts: readonly number[];
  readonly routes: readonly number[];
  /** The key the camera goes in on, and how much of it and of its name is left. */
  readonly entered: { readonly index: number; readonly solid: number; readonly print: number; readonly tone: number };
  /** How far the routes' board has come, left to right. */
  readonly apiReveal: number;
  /** How lit each table is. */
  readonly lit: readonly number[];
  /** How far the tables have flown from the dark to the map, and how much of those in the dark there is. */
  readonly mapped: number;
  readonly hanging: number;
  /** Where the pointer is, from -1 to 1 across and up the window, and how much wider than high that is: for the tables
   * in the dark. */
  readonly pointer: (Point & { readonly wide: number }) | null;
  /** The tables that are read are drawn by the page until the map lies on its board. */
  readonly core: number;
  /** What goes through the stack, and how much of it is shown. */
  readonly traffic: Pick<Traffic, 'rise' | 'glow' | 'panels' | 'rods'>;
  readonly flows: number;
}

/** How near a thing is to the pointer as it is seen, 1 under it and 0 out of its reach. */
function nearness(view: Matrix, x: number, y: number, z: number, pointer: Point & { readonly wide: number }) {
  const at = (row: number) => view[row] * x + view[row + 4] * y + view[row + 8] * z + view[row + 12];
  const depth = at(3);
  const [across, up] = [(at(0) / depth - pointer.x) * pointer.wide, at(1) / depth - pointer.y];
  return 1 - smoothstep(clamp(Math.hypot(across, up) / TORCH.reach));
}

export function layStack(pile: Pile, scene: StackScene) {
  const {
    time,
    depths,
    shown,
    glows,
    boards,
    standing,
    there,
    tones,
    lifts,
    routes,
    entered,
    apiReveal,
    lit,
    traffic
  } = scene;
  const [DATA, MODULES, API, INTERFACE] = [0, 1, 2, 3] as const;

  /** What is solid comes out of the dark and goes back into it, rather than turning to glass: nothing shows through. */
  const solid = (block: Omit<Block, 'alpha'>, shown: number) =>
    pile.block({
      ...block,
      tone: block.tone * shown,
      print: (block.print ?? 1) * shown,
      alpha: clamp(shown * 6)
    });
  const board = (level: 0 | 1 | 2 | 3, shown: number) => {
    const grown = 2 * BOARD.past;
    solid(
      {
        x: WINDOW_CX,
        y: WINDOW_CY,
        z: depths[level] - BOARD.thick,
        width: WINDOW_WIDTH + grown,
        height: WINDOW_HEIGHT + grown,
        corner: BOARD.corner,
        tall: BOARD.thick,
        bevel: BOARD.bevel,
        tone: BOARD_TONES[level] + GLOWS.board[level] * glows[level]
      },
      shown
    );
  };

  /** The board over this one keeps the light from it, and from what stands on it, up to this height. */
  const shade = (level: 0 | 1 | 2, height: number, alpha: number) =>
    pile.sheet({
      x: WINDOW_CX + CASTS.x,
      y: WINDOW_CY + CASTS.y,
      z: depths[level] + height,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
      corner: BOARD.corner,
      kind: SHADOW,
      soft: CASTS.soft,
      tone: 0,
      alpha: CASTS.dark * alpha * boards
    });

  // The tables: paper on their board, or hanging far behind until the map calls them in.
  if (shown[DATA] > 0) {
    board(DATA, shown[DATA] * boards);
    const flying = scene.mapped < 1;
    order.forEach((i) => {
      const table = tables[i];
      const own = table.isCore ? 1 : easeInOutCubic(clamp((scene.mapped - table.late) / (1 - 0.45)));
      const { far } = table;
      const away = 1 - own;
      const size = lerp(1, far.size, away);
      const sway = time * far.slow + far.from;
      const over = depths[DATA] + lerp(0, PAPER[0], boards) + PAPER[1] * boards * lit[i];
      const [x, y] = [
        lerp(table.x, far.x + 26 * Math.sin(sway), away),
        lerp(table.y, far.y + 20 * Math.cos(sway * 1.3), away)
      ];
      const z = lerp(over, far.z, away);
      const near = away && scene.pointer ? away * nearness(pile.view, x, y, z, scene.pointer) : 0;
      const turned = away * (1 - 0.8 * near);
      if (boards > 0 && own === 1)
        pile.sheet({
          x: table.x,
          y: table.y + 2,
          z: depths[DATA] + 0.5,
          width: table.width,
          height: table.height,
          corner: CORNER,
          kind: SHADOW,
          soft: 5 + 9 * lit[i],
          tone: 0,
          alpha: 0.75 * shown[DATA] * boards
        });
      pile.sheet({
        x,
        y,
        z,
        width: table.width * size,
        height: table.height * size,
        corner: CORNER * size,
        pitch: turned * (far.turn[0] + 0.12 * Math.sin(sway * 1.1)),
        yaw: turned * (far.turn[1] + 0.16 * Math.cos(sway * 0.9)),
        roll: turned * (far.turn[2] + 0.05 * Math.sin(sway)),
        curl: flying ? 14 * away * Math.sin(sway * 1.7) + 26 * Math.sin(Math.PI * own) : 0,
        kind: TABLE,
        tone: lerp(
          lerp(TABLE_TONES.map, TABLE_TONES.board, boards) + GLOWS.table * glows[DATA],
          lerp(...TABLE_TONES.far, far.depth) + TORCH.light * near,
          away
        ),
        alpha:
          shown[DATA] * (table.isCore ? scene.core : lerp(1, table.seen ? scene.hanging : 0, clamp(2.5 * away - 1.5))),
        soft: turned * lerp(0.8, 5, far.depth),
        lit: lit[i],
        a: i,
        b: table.rows,
        c: size
      });
    });
  }

  shade(DATA, PAPER[0] + 1, Math.min(shown[DATA], shown[MODULES]) * scene.around);

  // The modules: keys on a board, set down one after the other.
  if (shown[MODULES] > 0 && (scene.around > 0 || entered.solid > 0)) {
    const around = shown[MODULES];
    board(MODULES, around * scene.around);
    modules.forEach(({ centerX, centerY }, i) => {
      const came = lands(there[i]);
      const lift = LIFTS * standing * lifts[i] + DROPS * standing * (1 - came);
      const left = around * comes(there[i]) * (i === entered.index ? entered.solid : scene.around);
      pile.sheet({
        x: centerX,
        y: centerY + 4 + lift * 0.12,
        z: depths[MODULES] + 0.5,
        width: TILE_WIDTH - KEY.gap,
        height: TILE_HEIGHT - KEY.gap,
        corner: KEY.corner,
        kind: SHADOW,
        soft: 9 + lift * 0.4,
        tone: 0,
        alpha: left * standing * lerp(0.95, 0.5, clamp(lift / LIFTS))
      });
    });
    modules.forEach(({ centerX, centerY }, i) => {
      const came = lands(there[i]);
      const mine = i === entered.index;
      const lighter = tones[i] + GLOWS.key * glows[MODULES] * (1 - tones[i]);
      const tone = mine ? lerp(lighter, ENTERED_TONE, entered.tone) : lighter;
      const tall = Math.max(0.5, KEY.tall * standing);
      solid(
        {
          x: centerX,
          y: centerY,
          z: depths[MODULES] + LIFTS * standing * lifts[i] + DROPS * standing * (1 - came),
          width: TILE_WIDTH - KEY.gap,
          height: TILE_HEIGHT - KEY.gap,
          corner: KEY.corner,
          tall,
          bevel: Math.min(KEY.bevel, tall / 2),
          tone,
          label: i,
          ink: tone > 0.5 ? 0.02 : 1,
          print: (tone > 0.5 ? 1 : 0.75) * (mine ? entered.print : 1)
        },
        around * comes(there[i]) * (mine ? entered.solid : scene.around)
      );
    });
  }

  shade(MODULES, KEY.tall * standing + 1, Math.min(shown[MODULES], shown[API]));

  // The routes: a stud for each of the 287, over the module they belong to.
  if (shown[API] > 0) {
    board(API, shown[API]);
    const edge = WINDOW_WIDTH * apiReveal;
    const come = (x: number) => smoothstep(clamp((edge - x) / 90 + 0.5));
    modules.forEach((module, i) => {
      if (!moduleHasApi(module)) return;
      const there = come(module.centerX);
      const busy = Math.max(routes[i], traffic.panels[i]);
      solid(
        {
          x: module.centerX,
          y: module.centerY,
          z: depths[API] + 60 * (1 - there),
          width: TILE_WIDTH - KEY.gap,
          height: TILE_HEIGHT - KEY.gap,
          corner: KEY.corner,
          tall: PANEL.tall,
          bevel: 1,
          tone: lerp(PANEL.tone, PANEL.lit, busy) + GLOWS.panel * glows[API],
          label: COUNTS_FROM + i,
          ink: 1,
          print: lerp(0.62, 1, busy)
        },
        shown[API] * there
      );
    });
    pins.forEach(({ i, k, x, y }, pin) => {
      const { routes: own } = modules[i];
      // Asked for, they come up one after the other.
      const late = smoothstep(clamp(routes[i] * 1.8 - (k / own) * 0.8));
      const light = Math.max(late, traffic.glow[pin]);
      const there = come(x);
      const wide = lerp(...STUD.wide, light);
      solid(
        {
          x,
          y,
          z: depths[API] + PANEL.tall + 60 * (1 - there),
          width: wide,
          height: wide,
          corner: wide / 2,
          tall: Math.max(0.8, lerp(...STUD.tall, late + traffic.rise[pin])),
          bevel: 1,
          tone: lerp(...STUD.tones, light) + GLOWS.stud * glows[API]
        },
        shown[API] * there
      );
    });
    shade(API, PANEL.tall + STUD.tall[0] + 1, Math.min(shown[API], shown[INTERFACE]));
  }

  if (shown[INTERFACE] > 0) board(INTERFACE, shown[INTERFACE] * boards);

  // The requests: each only in the gap that it goes through, so that it comes out of one board and sinks into the next.
  for (const { x, y, gap, share, down, i } of traffic.rods) {
    const under = shown[INTERFACE] > 0;
    const from = [
      under ? depths[INTERFACE] - BOARD.thick : depths[API] + ROD.from,
      depths[API] - BOARD.thick,
      depths[MODULES] - BOARD.thick
    ][gap];
    const to = [
      depths[API] + PANEL.tall,
      depths[MODULES] + standing * (KEY.tall + LIFTS * lifts[i]),
      depths[DATA] + PAPER[0]
    ][gap];
    const long = lerp(...ROD.long, gap === 0 ? share : 0.5);
    const head = lerp(from, to, share);
    const [foot, top] = down ? [head, Math.min(from, head + long)] : [Math.max(to, head - long), head];
    // Over the routes there is nothing it could come out of but the dark.
    const seen = gap === 0 && !under ? smoothstep(clamp(share * 2.2)) : 1;
    if (top - foot < 1) continue;
    solid(
      {
        x,
        y,
        z: foot,
        width: ROD.wide,
        height: ROD.wide,
        corner: ROD.wide / 2,
        tall: top - foot,
        bevel: 1,
        tone: ROD.tone
      },
      scene.flows * seen
    );
  }
}
