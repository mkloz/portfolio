import { easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';

import { moduleByName, type StackCamera, TILE_WIDTH } from './backend-geometry';
import { MATCH_ZOOM_END, WINDOW_CX, WINDOW_CY, WINDOW_WIDTH } from './geometry';

/** How the build's stack stands at a moment of the film, and where it is looked at from. */

export const MODULE_DEPTH = 280;
const API_DEPTH = 650;
const INTERFACE_DEPTH = 960;
/** The routes' board goes up this much out of the camera's way. */
const API_OPENS = 420;
/** It comes down from this far above its place, out of sight. */
const INTERFACE_ENTRY_DEPTH = 1150;
/** How large the tilted stack is drawn: three sheets fill the stage, and it draws back to fit the fourth. */
const STACK_SCALE = 0.55;
const STACK_SCALE_FULL = 0.46;
/** Where the tilted stack stands: right of the middle, to leave its labels room, and lower as it gets taller. */
const STACK_X = 84;
const STACK_Y = 98;
const STACK_Y_FULL = 148;
/** On its way up over it the camera sees the far corner rise, so meanwhile the stack makes room this much lower. */
const STACK_Y_RISING = 46;
/** How far the stack gives to the pointer, in degrees: a little while the schema is read, more once it stands. */
const PITCH_GIVES = [2.2, 4.4] as const;
const YAW_GIVES = [3, 6.4] as const;
/** How far over the tilted stack is looked at, in degrees from straight above. */
const PITCH = 56;
/** Left alone it still sways, by this many degrees, once in so many seconds. */
const SWAYS = [0.7, 1.1] as const;
const SWAY_SECONDS = [11, 15] as const;
/** How far a key stands up from its board for the pointer to find it. */
export const RISE = 21;

/** How far each part of it has come, and how high its boards are. */
export function stackMoment(t: number) {
  const flattened = easeSegment(t, K.flat);
  // First the camera rises until it looks straight down on the sheets, and then they close up into one.
  const stands = easeSegment(t, K.tilt) * (1 - flattened);
  const tilted = easeSegment(t, K.tilt) * (1 - easeSegment(t, K.above));
  const uiDrop = easeSegment(t, K.uiDrop);
  const moduleProgress = easeSegment(t, K.mods);
  const apiProgress = easeSegment(t, K.api);
  const matching = Math.min(easeSegment(t, K.matchIn), 1 - easeSegment(t, K.matchOut));
  // The camera lands on the matching card in the first part of the zoom and holds while the panel fades in.
  const zoom = segmentProgress(matching, 0, MATCH_ZOOM_END);
  const moduleDepth = lerp(0, MODULE_DEPTH, moduleProgress) * (1 - flattened);
  const apiDepth =
    lerp(moduleDepth, API_DEPTH * (1 - flattened), apiProgress) + API_OPENS * segmentProgress(zoom, 0, 0.4);
  const interfaceDepth = lerp(INTERFACE_DEPTH + INTERFACE_ENTRY_DEPTH, INTERFACE_DEPTH, uiDrop) * (1 - flattened) + 0.5;
  // As the camera goes in on the matching, what lies over it is gone first, and the modules round it last.
  const overMatching = 1 - segmentProgress(zoom, 0.06, 0.4);
  const aroundMatching = 1 - segmentProgress(zoom, 0.42, 0.9);
  return {
    flattened,
    stands,
    tilted,
    uiDrop,
    moduleProgress,
    apiProgress,
    matching,
    zoom,
    moduleDepth,
    apiDepth,
    interfaceDepth,
    overMatching,
    aroundMatching,
    /** How much of its height a key has. */
    standing: segmentProgress(tilted, 0.15, 0.8) * (1 - segmentProgress(zoom, 0, 0.5)),
    /** How far the routes' board has come, left to right. */
    apiReveal: easeSegment(t, [K.api[0] + 0.05, K.api[1]]),
    /** How far the key that the camera goes in on has gone dark. */
    enteredTone: segmentProgress(zoom, 0.08, 0.5)
  };
}
export type StackMoment = ReturnType<typeof stackMoment>;

/** For the requests (traffic.ts) the camera comes nearer to the routes, looks a little more from the side, and goes on
 * round them by so many degrees. */
const NEAR = { scale: 0.7, x: 96, y: 268, pitch: 60, roll: 15 } as const;

/** `turned` is how far it has been turned by hand, `time` the clock it sways by, and `near` how far the camera has come
 * to the routes. */
export function stackCamera(
  { stands, tilted, uiDrop, zoom, moduleDepth }: StackMoment,
  { t, pointer, reducedMotion }: HomeFrame,
  turned: Point,
  time: number,
  near: number
): StackCamera {
  const matchingModule = moduleByName.matching;
  const scale = lerp(lerp(1, lerp(STACK_SCALE, STACK_SCALE_FULL, uiDrop), stands), NEAR.scale, near);
  const parallax = reducedMotion ? 0 : segmentProgress(t, 0.95, 1.1) * (1 - segmentProgress(t, 8, 8.12)) * (1 - zoom);
  const sways = (i: 0 | 1) => Math.sin((time / SWAY_SECONDS[i]) * 2 * Math.PI);
  return {
    x: lerp(STACK_X, NEAR.x, near) * tilted * (1 - zoom),
    y:
      lerp(0, lerp(lerp(STACK_Y, STACK_Y_FULL, uiDrop), NEAR.y, near), tilted) * (1 - zoom) +
      STACK_Y_RISING * Math.sin(Math.PI * easeSegment(t, K.above)),
    scale: Math.exp(lerp(Math.log(scale), Math.log(WINDOW_WIDTH / TILE_WIDTH), zoom)),
    pitch:
      (lerp(PITCH, NEAR.pitch, near) + turned.y + SWAYS[0] * sways(0)) * tilted * (1 - zoom) -
      pointer.smoothed.y * lerp(...PITCH_GIVES, tilted) * parallax,
    yaw: (pointer.smoothed.x * lerp(...YAW_GIVES, tilted) + SWAYS[1] * sways(1) * tilted) * parallax,
    roll: (turned.x - 34 + NEAR.roll * near) * tilted * (1 - zoom),
    targetX: lerp(WINDOW_CX, matchingModule.centerX, zoom),
    targetY: lerp(WINDOW_CY, matchingModule.centerY, zoom),
    targetZ: moduleDepth * zoom
  };
}

export const stackTransform = (camera: StackCamera) =>
  [
    'translate(' + camera.x.toFixed(2) + 'px,' + camera.y.toFixed(2) + 'px)',
    'scale(' + camera.scale.toFixed(4) + ')',
    'rotateX(' + camera.pitch.toFixed(2) + 'deg)',
    'rotateY(' + camera.yaw.toFixed(2) + 'deg)',
    'rotateZ(' + camera.roll.toFixed(2) + 'deg)',
    'translate3d(' +
      (WINDOW_CX - camera.targetX).toFixed(2) +
      'px,' +
      (WINDOW_CY - camera.targetY).toFixed(2) +
      'px,' +
      (-camera.targetZ).toFixed(2) +
      'px)'
  ].join(' ');
