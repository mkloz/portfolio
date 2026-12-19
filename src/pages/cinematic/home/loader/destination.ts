import type { CinematicImageAsset } from '@/assets/cinematic/images';
import { cinematicImages } from '@/assets/cinematic/images';
import {
  HOME_SCROLL_UNIT,
  HOME_TIMELINE,
  homeExternalTime,
  homeLogicalTime,
  homeSceneToScroll,
  homeScrollToScene
} from '@/lib/cinematic/timeline';
import type { StageGeometry } from '@/lib/cinematic/types';

export type LoaderDestinationKind = 'hero' | 'process' | 'reel' | 'skills' | 'footer' | 'findafew';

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
  readonly color?: boolean;
  readonly soft?: boolean;
  /** Where the page crops the picture, across and down from 0 to 1, when it is not the loader's own crop. */
  readonly focus?: readonly [number, number];
}

export interface ReelTarget {
  readonly rect: LoaderRect;
  readonly image: CinematicImageAsset;
  readonly color: boolean;
  readonly focus?: readonly [number, number];
}

export interface LoaderDestinationInputs {
  /** Outer (unwarped) time after restoring scroll or resolving a section fragment. */
  readonly scene: number;
  readonly geometry: StageGeometry;
  readonly hero?: { readonly rect: LoaderRect; readonly mark: LoaderRect };
  readonly reel?: ReelTarget;
  readonly footerPortrait?: { readonly width: number; readonly height: number };
  readonly projectMark?: LoaderRect;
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
/**
 * Two of each project's best pictures, each shown once, cropped to read as tall cards: a phone screen, a photo or
 * a whole headline rather than half a sentence. The six left of the middle card, then the six right of it.
 */
export const loaderRowPictures = [
  picture('citywheels/categories', 480, 212, 0.85),
  picture('uevent/map', 480, 226, 0.3),
  picture('webster/import-image', 480, 228, 0.5),
  picture('findafew/showcase-your-group', 480, 270, 0.2),
  picture('chronos/dashboard', 480, 228, 0.3),
  picture('usof/demo-mobile-preview', 480, 787, 0.5, 0.2),
  picture('findafew/showcase-on-the-day', 480, 270, 0.3),
  picture('uevent/demo-mobile-preview', 467, 823, 0.5, 0.45),
  picture('webster/webster-dark', 480, 255, 0.55),
  picture('citywheels/hero', 480, 268, 0.75),
  picture('chronos/chronos-dark', 480, 283, 0.75),
  picture('usof/dark-mode', 480, 227, 0.3)
] as const;
const SIDE = loaderRowPictures.length / 2;
/** The picture on the side card n places from the middle one: negative to the left, positive to the right. */
export const loaderRowPicture = (n: number): LoaderPicture => loaderRowPictures[n < 0 ? n + SIDE : n + SIDE - 1];

/** Outer time where the skills rest, as the page's Skills link leaves them. */
const SKILLS_REST = 15.3;

/**
 * A reload in the middle of the bridge from the projects to the skills lands on a section on either side of it
 * rather than on half a transition: back on the last project while the drop falls and the projects pass, on the
 * skills once the title card has opened. A reload while the footer portrait turns into the photo lands once it has,
 * as the loader's last picture is that photo. Any other place is kept.
 */
export function restingHomeScroll(scrollTop: number): number {
  const t = homeLogicalTime(homeScrollToScene(scrollTop / HOME_SCROLL_UNIT));
  if (t > HOME_TIMELINE.gather[1] && t < HOME_TIMELINE.toPhoto[1]) {
    return Math.round(homeSceneToScroll(homeExternalTime(HOME_TIMELINE.toPhoto[1])) * HOME_SCROLL_UNIT);
  }
  if (t <= HOME_TIMELINE.dropGather[0] || t >= HOME_TIMELINE.bridgeClose[1]) return scrollTop;
  const rest = t < HOME_TIMELINE.bridgeGrow[0] ? homeExternalTime(HOME_TIMELINE.dropGather[0]) : SKILLS_REST;
  return Math.round(homeSceneToScroll(rest) * HOME_SCROLL_UNIT);
}

/** Read only after the scene has committed, never in a scheduled paint. */
export function loaderRectOf(element: Element, radius = 0): LoaderRect {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, width, height, radius };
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

/** Resolve the source's six landing branches using snapshots of committed geometry. */
export function resolveLoaderDestination(inputs: LoaderDestinationInputs): LoaderDestination {
  const { scene, geometry, hero, reel, footerPortrait, projectMark } = inputs;
  const { scale, clientRect, viewport } = geometry;
  const stageRect = (x: number, y: number, width: number, height: number, radius: number) => ({
    x: clientRect.left + x * scale,
    y: clientRect.top + y * scale,
    width: width * scale,
    height: height * scale,
    radius: radius * scale
  });
  const softRect = stageRect(720, 450, 150, 184, 4);

  if (projectMark) {
    return {
      kind: 'findafew',
      rect: { ...projectMark, radius: (6 * viewport.width) / 1440 },
      image: cinematicImages.findafewLoader
    };
  }
  if (scene < 0.3) {
    return {
      kind: 'hero',
      rect: hero?.rect ?? stageRect(720, 817, 96, 118, 2),
      mark: hero?.mark ?? stageRect(720, 729, 96, 42, 0),
      image: cinematicImages.heroPortrait
    };
  }
  if (scene < 9) {
    return { kind: 'process', rect: stageRect(720, 450, 1040, 600, 14), image: cinematicImages.findafewCards[0] };
  }
  if (scene < 11.6) {
    return { kind: 'reel', ...(reel ?? { rect: softRect, image: cinematicImages.reel[0], soft: true }) };
  }
  if (homeLogicalTime(scene) < HOME_TIMELINE.gather[1]) {
    return { kind: 'skills', rect: softRect, image: cinematicImages.heroPortrait };
  }
  const { width, height } = footerPortrait ?? { width: 555, height: 600 };
  return {
    kind: 'footer',
    rect: stageRect(720, 900 - height / 2, width, height, 0),
    image: cinematicImages.footerPortrait
  };
}
