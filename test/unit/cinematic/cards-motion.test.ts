import { describe, expect, it } from 'vitest';

import { HOME_TIMELINE } from '@/lib/cinematic/timeline';
import {
  ALL_GONE,
  arrivedAt,
  CARDS,
  CENTRE,
  GATHER_SECONDS,
  gatherAt,
  layOut,
  type Moment,
  nearness,
  type Place,
  placeCard,
  smearOf,
  throwCard,
  thrownAt,
  touchPoint,
  UNTOUCHED
} from '@/pages/cinematic/home/hero/cards-motion';

const REST: Moment = { time: 40, t: 0, pointer: { x: 0, y: 0 }, gather: gatherAt(0) };

const placed = (bleed: number, moment: Partial<Moment> = {}, arrived = 1) => {
  const { homes, ring } = layOut(CARDS, bleed);
  return CARDS.map((card, i) => placeCard(card, homes[i], ring, { ...REST, ...moment }, UNTOUCHED, arrived));
};

/** A card's corners as they are seen on the stage. */
const corners = ({ x, y, z, width, height, across, down }: Place) => {
  const near = nearness(z);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ].map(([a, b]) => {
    const at = [0, 1, 2].map((i) => (across[i] * a * width + down[i] * b * height) / 2 / near);
    const seen = nearness(z + at[2]);
    return {
      x: CENTRE.x + ((x - CENTRE.x) / near + at[0]) * seen,
      y: CENTRE.y + ((y - CENTRE.y) / near + at[1]) * seen
    };
  });
};
const box = (place: Place) => {
  const points = corners(place);
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};

describe('the pictures round the name', () => {
  it.each([0, 180, 330])('leave the words, the photo and the chapter marks clear with %i units to spare', (bleed) => {
    const grown = 1 + (2 * bleed) / 1392;
    const row = { top: 38 + 238 * grown + 14, bottom: 38 + 238 * grown + 32 };
    const words = [
      { left: 24 - bleed, right: 344 - bleed, ...row },
      { left: 866 + bleed - Math.min(bleed, 44), right: 1416 + bleed, ...row },
      { left: 640, right: 800, top: 708, bottom: 876 },
      { left: 486, right: 986, top: 805, bottom: 876 },
      { left: 1390 + bleed, right: 1440 + bleed, top: 380, bottom: 520 }
    ];
    for (const x of [-1, 1]) {
      placed(bleed, { pointer: { x, y: x } }).forEach((place, i) => {
        const card = box(place);
        for (const word of words) {
          const apart =
            card.right < word.left || card.left > word.right || card.bottom < word.top || card.top > word.bottom;
          expect(apart, `${CARDS[i].picture} at ${bleed}`).toBe(true);
        }
      });
    }
  });

  it('are gone past the eye before the first tables come, and stand where they did on the way back', () => {
    expect(ALL_GONE).toBeLessThan(HOME_TIMELINE.tables[0]);
    for (const place of placed(330, { t: ALL_GONE - 0.01 })) {
      const { left, right, top, bottom } = box(place);
      expect(right < -330 || left > 1770 || bottom < 0 || top > 900).toBe(true);
    }
    expect(placed(0, { t: 0.3 })).toEqual(placed(0, { t: 0.3 }));
    expect(placed(0, { t: 0.01 })).toEqual(placed(0));
  });

  it('come from the depths, small and in the middle', () => {
    expect(arrivedAt(-1)).toBe(0);
    expect(arrivedAt(5000)).toBe(1);
    const rest = placed(0);
    placed(0, {}, 0).forEach((place, i) => {
      expect(place.shown).toBe(0);
      expect(place.width).toBeLessThan(rest[i].width / 2);
      expect(Math.abs(place.x - CENTRE.x)).toBeLessThan(Math.abs(rest[i].x - CENTRE.x));
    });
  });

  it('gather and drift back in one gesture', () => {
    expect(GATHER_SECONDS).toBeLessThan(2);
    expect(gatherAt(0.8).amount).toBe(1);
    expect(gatherAt(-1).amount).toBe(0);
    expect(gatherAt(GATHER_SECONDS).amount).toBe(0);
    expect(gatherAt(GATHER_SECONDS - 0.02).amount).toBeLessThan(0.01);
  });
});

describe('a card that is thrown', () => {
  const thrown = throwCard({ x: 100, y: -40 }, { x: 1500, y: 0 }, { x: 0, y: 60 }, 0.1);

  it('leaves the hand where it was let go, at its speed, and comes home without swinging past', () => {
    expect(thrownAt(thrown, 0)).toEqual({ x: 100, y: -40, turn: 0.1 });
    expect((thrownAt(thrown, 0.001).x - 100) / 0.001).toBeCloseTo(1500, -1);
    let far = 0;
    for (let seconds = 0; seconds < 8; seconds += 0.05) {
      const { x, y } = thrownAt(thrown, seconds);
      far = Math.max(far, x);
      expect(x).toBeGreaterThan(0);
      expect(y).toBeLessThan(0);
    }
    expect(far).toBeGreaterThan(300);
    expect(Math.abs(thrownAt(thrown, 8).x)).toBeLessThan(0.2);
  });

  it('is never thrown so hard that it is lost, and spins only when it is thrown by its edge', () => {
    const hard = throwCard({ x: 0, y: 0 }, { x: 40_000, y: 0 }, { x: 0, y: 0 }, 0);
    expect(Math.max(...Array.from({ length: 80 }, (_, i) => thrownAt(hard, i / 10).x))).toBeLessThan(900);
    expect(hard.spin).toBeCloseTo(0);
    expect(thrown.spin).toBeLessThan(0);
  });

  it('is drawn apart by its speed, and a drift is not', () => {
    expect(smearOf({ x: 40, y: 0 })).toEqual({ x: 0, y: 0 });
    const slow = smearOf({ x: 0, y: 600 }).y;
    const fast = smearOf({ x: 0, y: 3000 }).y;
    expect(slow).toBeGreaterThan(5);
    expect(fast).toBeGreaterThan(slow * 2);
    expect(smearOf({ x: 1e6, y: 0 }).x).toBeLessThan(200);
  });
});

describe('the pointer on a card', () => {
  it('finds the point of a turned card it is over, and nothing beside it', () => {
    for (const place of placed(180)) {
      const middle = touchPoint(place, place);
      expect(middle?.x).toBeCloseTo(0);
      expect(middle?.y).toBeCloseTo(0);
      for (const corner of corners(place)) {
        const inside = { x: place.x + (corner.x - place.x) * 0.98, y: place.y + (corner.y - place.y) * 0.98 };
        const beside = { x: place.x + (corner.x - place.x) * 1.03, y: place.y + (corner.y - place.y) * 1.03 };
        const found = touchPoint(place, inside);
        expect(Math.abs(found?.x ?? 0)).toBeGreaterThan(place.width * 0.47);
        expect(touchPoint(place, beside)).toBeNull();
      }
    }
  });
});
