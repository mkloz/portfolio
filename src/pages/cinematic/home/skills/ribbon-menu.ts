import { clamp, easeOutCubic, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { pull, rested, type Spring, spring } from '@/lib/cinematic/spring';
import { STAGE_HEIGHT, STAGE_WIDTH } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { CORE_RIBBON, hitRibbon, type Ribbon, ribbonYAtX } from './ribbon-paths';

const EDGE_MARGIN = 16;
// Leave room below the row for up to two lines of project links.
const USAGE_SPACE = 64;
/** The list opens as soon as the pointer stops on a ribbon, this long in ms, within this many stage units; on its way
 * along the ribbon it picks out one word after another. A click opens the list at once. */
const REST_MS = 120;
const REST_SLIP = 5;
const OPEN_GRACE = 300;
const LEAVE_DELAY = 120;
/** The sheet: how quickly it opens and how heavily, a little past its size and back. */
const WEIGHT = [12.5, 0.74] as const;
const SHEET_SLACK = 0.003;
/** The ribbon is pulled taut in this part of its way, and unrolls into the sheet in this one. */
const TAUT = [0, 0.5] as const;
const UNROLLS = [0.26, 1] as const;
/** It unrolls from the pointer outwards: this far from there it is this much behind. */
const UNROLL_REACH = 1100;
const UNROLL_LAG = 0.4;

/** The white list a ribbon turns into. */
export interface Sheet {
  /** 0 the ribbon, 1 the list. */
  readonly open: Spring;
  /** Where the list's own middle would be, by which it is placed; its middle and height as they are. */
  anchor: number;
  center: number;
  height: number;
  /** How far across it was pointed at. */
  from: number;
}
export interface RibbonMenu {
  readonly sheets: Sheet[];
  open: number;
  /** The ribbon under the pointer, if it is not the open one, or -1, and where along it, in steps. */
  hover: number;
  hoverAt: number;
  /** Where and since when the pointer rests, and whether it has moved since the film last did. */
  restX: number;
  restY: number;
  restAt: number;
  armed: boolean;
  lastTime: number;
  openedAt: number;
  openedTime: number;
  leftAt: number;
  hold: boolean;
  keyboard: boolean;
  automatic: boolean;
  dismissedTime: number;
}

export const createRibbonMenu = (count: number): RibbonMenu => ({
  sheets: Array.from({ length: count }, () => ({
    open: spring(),
    anchor: STAGE_HEIGHT / 2,
    center: STAGE_HEIGHT / 2,
    height: 120,
    from: STAGE_WIDTH / 2
  })),
  open: -1,
  hover: -1,
  hoverAt: 0,
  restX: Number.NaN,
  restY: Number.NaN,
  restAt: 0,
  armed: false,
  lastTime: 0,
  openedAt: 0,
  openedTime: 0,
  leftAt: 0,
  hold: false,
  keyboard: false,
  automatic: false,
  dismissedTime: -Infinity
});

export function ribbonControlsActive(t: number) {
  return t > K.thIn[0] + 0.05 && t < K.brk[0] + 0.03;
}

export function openRibbonMenu(
  menu: RibbonMenu,
  ribbon: number,
  { x, y }: { readonly x: number; readonly y: number },
  height: number,
  t: number,
  now: number,
  mode: 'pointer' | 'keyboard' | 'automatic'
) {
  menu.open = ribbon;
  const sheet = menu.sheets[ribbon];
  // One that is still on its way back opens again where it is.
  if (sheet.open.value < 0.05) {
    sheet.height = height;
    sheet.anchor = clamp(y, height / 2 + EDGE_MARGIN, STAGE_HEIGHT - height / 2 - EDGE_MARGIN - USAGE_SPACE);
    sheet.center = sheet.anchor;
    sheet.from = x;
  }
  menu.leftAt = 0;
  menu.openedAt = now;
  menu.openedTime = t;
  menu.keyboard = mode === 'keyboard';
  menu.automatic = mode === 'automatic';
}

export function closeRibbonMenu(menu: RibbonMenu) {
  menu.open = -1;
  menu.keyboard = false;
  menu.automatic = false;
}

/** Shut at once, with nothing left to see. */
export function resetRibbonMenu(menu: RibbonMenu) {
  closeRibbonMenu(menu);
  menu.hover = -1;
  for (const { open } of menu.sheets) open.value = open.speed = 0;
}

export const ribbonAtCenter = (ribbon: Ribbon) => ({
  x: STAGE_WIDTH / 2,
  y: ribbonYAtX(ribbon, STAGE_WIDTH / 2)
});

/** Places a sheet with its links' line this far open, and returns its top. */
export function sheetTop(sheet: Sheet, baseHeight: number, detailHeight: number) {
  const top = sheet.anchor - baseHeight / 2;
  sheet.height = baseHeight + detailHeight;
  sheet.center = top + sheet.height / 2;
  return top;
}

export const sheetTaut = (sheet: Sheet) => smoothstep(segmentProgress(sheet.open.value, ...TAUT));
/** How far it has unrolled at x: 0 is the ribbon's width, 1 the list's height, and it swings a little past that. */
export function sheetUnrolled({ open: { value }, from }: Sheet, x: number) {
  const past = Math.max(0, value - 1);
  const lag = UNROLL_LAG * Math.min(1, Math.abs(x - from) / UNROLL_REACH);
  const at = segmentProgress(value, ...UNROLLS) * (1 + UNROLL_LAG) - lag;
  return easeOutCubic(clamp(at)) + past;
}
export const sheetShown = ({ open }: Sheet) => open.value > 0;

/** Turn a posed ribbon into its sheet, as far as that is open. */
export function spreadRibbon(ribbon: Ribbon, sheet: Sheet) {
  const taut = sheetTaut(sheet);
  const { length, x, y, half } = ribbon;
  const [left, right] = [ribbon.baseX[0], ribbon.baseX[length]];
  for (let i = 0; i <= length; i++) {
    x[i] = lerp(x[i], lerp(left, right, i / length), taut);
    y[i] = lerp(y[i], sheet.center, taut);
    half[i] = lerp(half[i], sheet.height / 2, sheetUnrolled(sheet, x[i]));
  }
}

/** Opens the ribbon under the pointer at once. Returns whether there was one. */
export function pressRibbon(menu: RibbonMenu, frame: { t: number; now: number; x: number; y: number }, height: number) {
  if (menu.hover < 0 || menu.hover === menu.open) return false;
  openRibbonMenu(menu, menu.hover, frame, height, frame.t, frame.now, 'pointer');
  menu.hover = -1;
  return true;
}

export function updateRibbonMenu(
  menu: RibbonMenu,
  ribbons: readonly Ribbon[],
  { now, t, dt, reducedMotion, pointer }: HomeFrame,
  baseHeight: (index: number) => number
) {
  const active = ribbonControlsActive(t);
  const autoIn =
    active && t > K.thIn[1] + 0.04 && t < K.fall[0] - 0.12 && !reducedMotion && Math.abs(menu.dismissedTime - t) > 0.03;
  const { x, y } = pointer.stage;
  const passing = Math.abs(t - menu.lastTime) > 0.0005;
  menu.lastTime = t;
  // A list opens under a pointer that came to rest, not under one the film has moved the ribbons to.
  if (passing) menu.armed = false;
  if (!(Math.hypot(x - menu.restX, y - menu.restY) <= REST_SLIP)) {
    if (!Number.isNaN(menu.restX)) menu.armed = true;
    menu.restX = x;
    menu.restY = y;
    menu.restAt = now;
  }
  const openSheet = menu.sheets[menu.open];
  const inSheet = !!openSheet && pointer.on && Math.abs(y - openSheet.center) < openSheet.height / 2 + 12;
  const hit =
    active && pointer.on && !menu.hold && !menu.keyboard && !inSheet
      ? hitRibbon(ribbons, t, pointer.stage, (index) => menu.sheets[index].open.value > 0.35)
      : null;
  if ((hit?.index ?? -1) !== menu.hover) menu.restAt = now;
  menu.hover = hit?.index ?? -1;
  menu.hoverAt = hit?.at ?? 0;

  if (menu.open >= 0 && openSheet) {
    if (menu.keyboard) {
      if (!active) closeRibbonMenu(menu);
    } else if (menu.automatic) {
      // The film's own: it stays for as long as its part of the scroll lasts, whatever else is pointed at.
      if (!autoIn) closeRibbonMenu(menu);
    } else if (!active || Math.abs(t - menu.openedTime) > 0.03) {
      closeRibbonMenu(menu);
      menu.hold = true;
    } else if (inSheet || now - menu.openedAt < OPEN_GRACE) menu.leftAt = 0;
    else if (!menu.leftAt) menu.leftAt = now;
    else if (now - menu.leftAt > LEAVE_DELAY) closeRibbonMenu(menu);
  } else if (autoIn && menu.hover < 0) {
    const core = ribbons[CORE_RIBBON];
    openRibbonMenu(menu, CORE_RIBBON, ribbonAtCenter(core), baseHeight(CORE_RIBBON), t, now, 'automatic');
  }
  if (menu.hover >= 0 && menu.armed && now - menu.restAt > REST_MS)
    pressRibbon(menu, { t, now, x, y }, baseHeight(menu.hover));

  menu.sheets.forEach(({ open }, index) => {
    const target = index === menu.open ? 1 : 0;
    if (reducedMotion) Object.assign(open, { value: target, speed: 0 });
    else pull(open, target, ...WEIGHT, dt);
    if (open.value < 0) open.value = open.speed = 0;
    rested(open, target, SHEET_SLACK);
  });
}

export function menuHasMotion(menu: RibbonMenu, now: number) {
  return (
    menu.sheets.some(({ open }, index) => open.value !== (index === menu.open ? 1 : 0) || open.speed !== 0) ||
    (menu.hover >= 0 && menu.armed && now - menu.restAt <= REST_MS) ||
    (menu.leftAt > 0 && menu.open >= 0) ||
    (menu.open >= 0 && !menu.keyboard && !menu.automatic && now - menu.openedAt <= OPEN_GRACE + LEAVE_DELAY)
  );
}
