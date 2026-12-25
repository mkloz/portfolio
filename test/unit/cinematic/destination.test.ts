import { describe, expect, it } from 'vitest';

import { cinematicImages } from '@/assets/cinematic/images';
import { beatAt, unitsAt } from '@/lib/cinematic/score';
import { createViewport, fitStage } from '@/lib/cinematic/stage';
import { HOME_SCROLL_UNIT, HOME_TIMELINE } from '@/lib/cinematic/timeline';
import {
  focusedLoaderReelTarget,
  resolveLoaderDestination,
  restingHomeScroll
} from '@/pages/cinematic/home/loader/destination';

const geometry = fitStage(createViewport(1920, 1080));
const elementRect = { x: 710, y: 790, width: 113, height: 139, radius: 2.4 };

describe('loader destinations', () => {
  it('uses the measured portrait and mark while the hero stands', () => {
    const mark = { ...elementRect, y: 729, height: 50, radius: 0 };
    expect(resolveLoaderDestination({ t: 0.299, geometry, hero: { rect: elementRect, mark } })).toEqual({
      kind: 'hero',
      rect: elementRect,
      mark,
      image: cinematicImages.heroPortrait
    });
    expect(resolveLoaderDestination({ t: 0.3, geometry }).kind).toBe('scene');
  });

  it('flies to the project nearest the middle', () => {
    const image = cinematicImages.heroPortrait;
    const hidden = { rect: { ...elementRect, width: 3, y: 540 }, image };
    const far = { rect: elementRect, image };
    const near = { rect: { ...elementRect, y: 535 }, image };
    const reel = focusedLoaderReelTarget([hidden, far, near], geometry.viewport.height);
    expect(resolveLoaderDestination({ t: 9, geometry, reel })).toEqual({ kind: 'reel', ...near });
    expect(resolveLoaderDestination({ t: 9, geometry }).kind).toBe('scene');
  });

  it('lets its picture go in the middle of a scene without one', () => {
    for (const t of [2.55, 3.25, 4.43, 12.3, 14.8])
      expect(
        resolveLoaderDestination({ t, geometry, reel: { rect: elementRect, image: cinematicImages.grain } })
      ).toEqual(
        expect.objectContaining({ kind: 'scene', rect: expect.objectContaining({ x: 960, y: 540, width: 180 }) })
      );
  });

  it('stands the footer cutout on the foot of the stage', () => {
    expect(resolveLoaderDestination({ t: 16.9, geometry })).toEqual({
      kind: 'footer',
      rect: { x: 960, y: 720, width: 666, height: 720, radius: 0 },
      image: cinematicImages.footerPortrait
    });
  });
});

describe('restoring the home scroll', () => {
  const scrollAt = (t: number) => Math.round(unitsAt(t) * HOME_SCROLL_UNIT);

  it('keeps every place where something stands', () => {
    const names = ['top', 'work', 'read', 'arrive', 'layers', 'match', 'word', 'skills'];
    for (const y of names.map((name) => Math.round((beatAt(name) + 0.1) * 1000))) expect(restingHomeScroll(y)).toBe(y);
  });

  it('moves a place in the middle of a transition to what stands beside it', () => {
    const { dropFall, bridgeSplash, gather, toPhoto } = HOME_TIMELINE;
    for (const t of [dropFall[0], bridgeSplash[1]]) expect(restingHomeScroll(scrollAt(t))).toBe(scrollAt(11.23));
    expect(restingHomeScroll((beatAt('turns') + 0.4) * 1000)).toBe(scrollAt(4.43));
    expect(restingHomeScroll(scrollAt(toPhoto[0] + 0.1))).toBe(scrollAt(toPhoto[1]));
    expect(restingHomeScroll(scrollAt(gather[1]) - 1)).toBe(scrollAt(gather[1]) - 1);
  });
});
