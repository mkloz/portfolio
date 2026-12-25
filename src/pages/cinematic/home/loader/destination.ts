import type { CinematicImageAsset } from '@/assets/cinematic/images';
import { cinematicImages } from '@/assets/cinematic/images';
import { timeAt, unitsAt } from '@/lib/cinematic/score';
import { HOME_SCROLL_UNIT, HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { StageGeometry } from '@/lib/cinematic/types';

import { CARDS } from '../hero/cards-motion';

/** What the loader's middle picture becomes. In a scene that has no picture to land on, it is let go on the way there. */
type LoaderDestinationKind = 'hero' | 'reel' | 'footer' | 'scene';

export interface LoaderRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
}

export interface LoaderDestination {
  readonly kind: LoaderDestinationKind;
  readonly rect: LoaderRect;
  readonly mark?: LoaderRect;
  readonly image: CinematicImageAsset;
  /** Where the page crops the picture, across and down from 0 to 1, when it is not the loader's own crop. */
  readonly focus?: readonly [number, number];
}

export interface ReelTarget {
  readonly rect: LoaderRect;
  readonly image: CinematicImageAsset;
  readonly focus?: readonly [number, number];
}

export interface LoaderDestinationInputs {
  /** The film's own time where the page opens. */
  readonly t: number;
  readonly geometry: StageGeometry;
  readonly hero?: { readonly rect: LoaderRect; readonly mark: LoaderRect };
  readonly reel?: ReelTarget;
}

/** A picture on one of the loader's side cards: its file, its size, and the point its crop sits around. */
export interface LoaderPicture {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  /** From 0 to 1, across and down: the cards are taller than most of these pictures, so only a part shows. */
  readonly focus: readonly [number, number];
}
const picture = (path: string, width: number, height: number, x: number, y = 0.22): LoaderPicture => ({
  src: `/project-media/${path}-480.webp`,
  width,
  height,
  focus: [x, y]
});
/** Past the six that float round the name (cards-motion.ts) come six more, cropped to read as tall cards: a phone
 * screen, a photo or a whole headline rather than half a sentence. From the fourth place out, left and right. */
const OUTER = {
  left: [
    picture('usof/demo-mobile-preview', 480, 787, 0.5, 0.2),
    picture('findafew/showcase-your-group', 480, 270, 0.2),
    picture('uevent/map', 480, 226, 0.3)
  ],
  right: [
    picture('webster/import-image', 480, 228, 0.5),
    picture('citywheels/categories', 480, 212, 0.85),
    picture('chronos/dashboard', 480, 228, 0.3)
  ]
} as const;
const INNER = new Map(
  CARDS.map(({ slot, picture: path, ratio, focus }) => [slot, picture(path, 480, Math.round(480 * ratio), focus)])
);
/** The picture on the side card n places from the middle one: negative to the left, positive to the right. */
export const loaderRowPicture = (n: number): LoaderPicture =>
  INNER.get(n) ?? OUTER[n < 0 ? 'left' : 'right'][Math.abs(n) - INNER.size / 2 - 1];
export const loaderRowPictures = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].map(loaderRowPicture);

/** The hero's own picture is still in its place. */
const HERO_UNTIL = 0.3;
/** The last project stands in the middle, and has not begun to gather into the drop. */
const LAST_STANDS = 11.23;
/** The matching has found its group, which has not begun to turn into the next word. */
const GROUP_STANDS = 4.43;

/**
 * A reload in the middle of a transition lands on what stands beside it: on the last project while the drop falls and
 * the pictures splash out of it, on the group before it becomes a word, and on the photo that the footer's portrait
 * turns into, which is the loader's last picture. Any other place is kept.
 */
export function restingHomeScroll(scrollTop: number): number {
  const t = timeAt(scrollTop / HOME_SCROLL_UNIT);
  const rests: readonly (readonly [from: number, to: number, rest: number])[] = [
    [LAST_STANDS, K.bridgeTextIn[1], LAST_STANDS],
    [GROUP_STANDS, K.matchOut[1], GROUP_STANDS],
    [K.gather[1], K.toPhoto[1], K.toPhoto[1]]
  ];
  const between = rests.find(([from, to]) => t > from && t < to);
  return between ? Math.round(unitsAt(between[2]) * HOME_SCROLL_UNIT) : scrollTop;
}

/** The focus row is the measurable image closest to the client viewport center. */
export function focusedLoaderReelTarget(targets: readonly ReelTarget[], height: number): ReelTarget | undefined {
  let nearest: ReelTarget | undefined;
  for (const target of targets) {
    if (
      target.rect.width >= 4 &&
      (!nearest || Math.abs(target.rect.y - height / 2) < Math.abs(nearest.rect.y - height / 2))
    ) {
      nearest = target;
    }
  }
  return nearest;
}

/** Where the loader lands at this moment of the film, from snapshots of committed geometry. */
export function resolveLoaderDestination({ t, geometry, hero, reel }: LoaderDestinationInputs): LoaderDestination {
  const { scale, clientRect } = geometry;
  const stageRect = (x: number, y: number, width: number, height: number, radius: number) => ({
    x: clientRect.left + x * scale,
    y: clientRect.top + y * scale,
    width: width * scale,
    height: height * scale,
    radius: radius * scale
  });

  if (t < HERO_UNTIL)
    return {
      kind: 'hero',
      rect: hero?.rect ?? stageRect(720, 805, 116, 142, 2),
      mark: hero?.mark ?? stageRect(720, 705, 96, 42, 0),
      image: cinematicImages.heroPortrait
    };
  if (reel && t >= K.workIn[1] && t <= K.dropGather[0]) return { kind: 'reel', ...reel };
  if (t >= K.gather[1])
    return { kind: 'footer', rect: stageRect(720, 600, 555, 600, 0), image: cinematicImages.footerPortrait };
  return { kind: 'scene', rect: stageRect(720, 450, 150, 184, 4), image: cinematicImages.heroPortrait };
}
