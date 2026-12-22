import { clamp, dampingFactor, easeInOutCubic } from '@/lib/cinematic/easing';
import { STAGE_HEIGHT, STAGE_WIDTH } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { CORE_RIBBON, hitRibbon, type Ribbon, ribbonYAtX } from './ribbon-paths';

const EDGE_MARGIN = 16;
// Leave room below the row for up to two lines of project links.
const USAGE_SPACE = 64;
const HOVER_DELAY = 70;
const OPEN_GRACE = 300;
const LEAVE_DELAY = 120;

export interface RibbonMenu {
  open: number;
  last: number;
  hover: number;
  anchor: number;
  center: number;
  height: number;
  mix: number;
  eased: number;
  candidate: number;
  candidateAt: number;
  candidateTime: number;
  openedAt: number;
  openedTime: number;
  leftAt: number;
  hold: boolean;
  keyboard: boolean;
  automatic: boolean;
  dismissedTime: number;
}

export const createRibbonMenu = (): RibbonMenu => ({
  open: -1,
  last: -1,
  hover: -1,
  anchor: STAGE_HEIGHT / 2,
  center: STAGE_HEIGHT / 2,
  height: 120,
  mix: 0,
  eased: 0,
  candidate: -1,
  candidateAt: 0,
  candidateTime: 0,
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
  y: number,
  height: number,
  t: number,
  now: number,
  mode: 'hover' | 'keyboard' | 'automatic'
) {
  menu.open = menu.last = ribbon;
  menu.height = height;
  menu.anchor = menu.center = clamp(y, height / 2 + EDGE_MARGIN, STAGE_HEIGHT - height / 2 - EDGE_MARGIN - USAGE_SPACE);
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

export function ribbonAtCenter(ribbon: Ribbon) {
  return ribbonYAtX(ribbon, STAGE_WIDTH / 2);
}

export function menuPosition(menu: RibbonMenu, baseHeight: number, detailHeight: number) {
  const top = menu.anchor - baseHeight / 2;
  menu.height = baseHeight + detailHeight;
  menu.center = top + menu.height / 2;
  return top;
}

export function updateRibbonMenu(
  menu: RibbonMenu,
  ribbons: readonly Ribbon[],
  order: readonly number[],
  frame: HomeFrame<unknown>,
  baseHeight: (index: number) => number
) {
  const { now, t, dt, reducedMotion, pointer } = frame;
  const active = ribbonControlsActive(t);
  const autoPhase = active && t > K.thIn[1] + 0.04 && t < K.fall[0] - 0.12 && !reducedMotion;
  const autoIn = autoPhase && Math.abs(menu.dismissedTime - t) > 0.03;
  let hover = -1;
  if (active && pointer.on && !menu.hold && !menu.keyboard && ((menu.open < 0 && menu.mix < 0.35) || menu.automatic)) {
    hover = hitRibbon(ribbons, order, t, pointer.stage.x, pointer.stage.y);
  }

  if (menu.open < 0) {
    if (hover >= 0) {
      if (menu.candidate !== hover || Math.abs(t - menu.candidateTime) > 0.004) {
        menu.candidate = hover;
        menu.candidateAt = now;
        menu.candidateTime = t;
      } else if (now - menu.candidateAt > HOVER_DELAY) {
        openRibbonMenu(menu, hover, pointer.stage.y, baseHeight(hover), t, now, 'hover');
      }
    } else {
      menu.candidate = -1;
    }
    if (autoIn && menu.open < 0 && hover < 0 && menu.mix < 0.35) {
      openRibbonMenu(
        menu,
        CORE_RIBBON,
        ribbonAtCenter(ribbons[CORE_RIBBON]),
        baseHeight(CORE_RIBBON),
        t,
        now,
        'automatic'
      );
    }
  } else {
    const inBand = pointer.on && Math.abs(pointer.stage.y - menu.center) < menu.height / 2 + 12;
    if (menu.keyboard) {
      if (!active) closeRibbonMenu(menu);
    } else if (menu.automatic) {
      if (!autoIn) closeRibbonMenu(menu);
      else if (hover >= 0 && hover !== menu.open && !inBand) {
        openRibbonMenu(menu, hover, pointer.stage.y, baseHeight(hover), t, now, 'hover');
      }
    } else if (!active || Math.abs(t - menu.openedTime) > 0.03) {
      closeRibbonMenu(menu);
      menu.hold = true;
    } else if (inBand || now - menu.openedAt < OPEN_GRACE) {
      menu.leftAt = 0;
    } else if (!menu.leftAt) {
      menu.leftAt = now;
    } else if (now - menu.leftAt > LEAVE_DELAY) {
      closeRibbonMenu(menu);
    }
  }

  const target = menu.open >= 0 ? 1 : 0;
  menu.mix += (target - menu.mix) * (reducedMotion ? 1 : dampingFactor(dt, 11));
  if (menu.open < 0 && menu.mix < 0.003) {
    menu.mix = 0;
    menu.last = -1;
  }
  menu.eased = easeInOutCubic(clamp(menu.mix));
  menu.hover = menu.last >= 0 ? menu.last : hover;
}

export function menuHasMotion(menu: RibbonMenu, now: number) {
  return (
    (menu.candidate >= 0 && menu.open < 0 && now - menu.candidateAt <= HOVER_DELAY) ||
    (menu.leftAt > 0 && menu.open >= 0) ||
    (menu.open >= 0 && !menu.keyboard && !menu.automatic && now - menu.openedAt <= OPEN_GRACE + LEAVE_DELAY)
  );
}
