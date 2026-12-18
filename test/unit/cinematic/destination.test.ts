import { describe, expect, it } from 'vitest';

import { cinematicImages } from '@/assets/cinematic/images';
import { createViewport, fitStage } from '@/lib/cinematic/stage';
import { HOME_SCROLL_UNIT, HOME_TIMELINE, homeExternalTime, homeSceneToScroll } from '@/lib/cinematic/timeline';
import {
  focusedLoaderReelTarget,
  resolveLoaderDestination,
  restingHomeScroll
} from '@/pages/cinematic/home/loader/destination';

const geometry = fitStage(createViewport(1920, 1080));
const elementRect = { x: 710, y: 790, width: 113, height: 139, radius: 2.4 };

describe('loader destinations', () => {
  it('uses the measured tilted hero portrait and MK at the opening threshold', () => {
    const mark = { ...elementRect, y: 729, height: 50, radius: 0 };
    expect(resolveLoaderDestination({ scene: 0.299, geometry, hero: { rect: elementRect, mark } })).toEqual({
      kind: 'hero',
      rect: elementRect,
      mark,
      image: cinematicImages.heroPortrait
    });
    const build = resolveLoaderDestination({ scene: 0.3, geometry });
    expect(build.kind).toBe('process');
    expect(build.rect).toEqual({ x: 960, y: 540, width: 1248, height: 720, radius: 16.8 });
  });

  it('flies to the nearest measurable reel row using the row color choice', () => {
    const hidden = { rect: { ...elementRect, width: 3, y: 540 }, image: cinematicImages.reel[0], color: false };
    const far = { rect: elementRect, image: cinematicImages.reel[2], color: false };
    const near = { rect: { ...elementRect, y: 535 }, image: cinematicImages.reel[1], color: true };
    const reel = focusedLoaderReelTarget([hidden, far, near], geometry.viewport.height);
    expect(resolveLoaderDestination({ scene: 9, geometry, reel })).toEqual({ kind: 'reel', ...near });
    expect(resolveLoaderDestination({ scene: 9, geometry })).toMatchObject({
      kind: 'reel',
      rect: { x: 960, y: 540 },
      soft: true
    });
  });

  it('uses the centered skills window until the warped gather deadline', () => {
    const skills = resolveLoaderDestination({ scene: 11.6, geometry });
    expect(skills).toMatchObject({
      kind: 'skills',
      rect: { x: 960, y: 540, width: 180, radius: 4.8 }
    });
    expect(skills.rect.height).toBeCloseTo(220.8);
    expect(resolveLoaderDestination({ scene: 16.699, geometry }).kind).toBe('skills');
    expect(resolveLoaderDestination({ scene: 16.7, geometry }).kind).toBe('footer');
  });

  it('uses the footer cutout dimensions and center at the bottom of the stage', () => {
    expect(resolveLoaderDestination({ scene: 17.35, geometry, footerPortrait: { width: 550, height: 590 } })).toEqual({
      kind: 'footer',
      rect: { x: 960, y: 726, width: 660, height: 708, radius: 0 },
      image: cinematicImages.footerPortrait
    });
  });

  it('lets a direct project mark take precedence over every restored home scene', () => {
    expect(resolveLoaderDestination({ scene: 17.35, geometry, projectMark: elementRect })).toEqual({
      kind: 'findafew',
      rect: { ...elementRect, radius: 8 },
      image: cinematicImages.findafewLoader
    });
  });
});

describe('restoring the home scroll', () => {
  const scrollAt = (logical: number) => homeSceneToScroll(homeExternalTime(logical)) * HOME_SCROLL_UNIT;
  const lastProject = Math.round(scrollAt(HOME_TIMELINE.dropGather[0]));
  const skills = Math.round(homeSceneToScroll(15.3) * HOME_SCROLL_UNIT);

  it('keeps every place outside the bridge from the projects to the skills', () => {
    for (const y of [0, 2400, 13400, 19000, lastProject, 24560, 27760, 32060]) expect(restingHomeScroll(y)).toBe(y);
  });

  it('moves a place inside the bridge to the section on the nearer side of the title card', () => {
    expect(restingHomeScroll(scrollAt(HOME_TIMELINE.dropFall[0]))).toBe(lastProject);
    expect(restingHomeScroll(scrollAt(HOME_TIMELINE.bridgeStrip[0] + 0.2))).toBe(lastProject);
    expect(restingHomeScroll(scrollAt(HOME_TIMELINE.bridgeGrow[0]))).toBe(skills);
    expect(restingHomeScroll(scrollAt(HOME_TIMELINE.bridgeClose[1] - 0.01))).toBe(skills);
  });

  it('moves a place where the footer portrait turns into the photo to where it has', () => {
    const formed = Math.round(scrollAt(HOME_TIMELINE.toPhoto[1]));
    expect(restingHomeScroll(scrollAt(HOME_TIMELINE.toPhoto[0] + 0.1))).toBe(formed);
    expect(restingHomeScroll(scrollAt(HOME_TIMELINE.toPhoto[1] - 0.01))).toBe(formed);
    expect(restingHomeScroll(scrollAt(HOME_TIMELINE.gather[1]))).toBe(scrollAt(HOME_TIMELINE.gather[1]));
  });
});
