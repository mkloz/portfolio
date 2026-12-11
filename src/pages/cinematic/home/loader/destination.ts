import type { CinematicImageAsset } from '@/assets/cinematic/images';
import { cinematicImages } from '@/assets/cinematic/images';
import { HOME_TIMELINE, homeLogicalTime } from '@/lib/cinematic/timeline';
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
}

interface ReelTarget {
  readonly rect: LoaderRect;
  readonly image: CinematicImageAsset;
  readonly color: boolean;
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

export const loaderRowAssets = [
  cinematicImages.reel[0],
  cinematicImages.findafewCards[2],
  cinematicImages.reel[2],
  cinematicImages.reel[4],
  cinematicImages.findafewCards[0],
  cinematicImages.reel[6],
  cinematicImages.reel[8]
] as const;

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
