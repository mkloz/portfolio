import { describe, expect, it } from 'vitest';

import {
  findPowerCellJunctions,
  findPowerCellNeighbors,
  getPowerCell,
  getPowerCells,
  growPowerCellWeight,
  polygonCentroid
} from '@/lib/cinematic/geometry/power-diagram';
import type { Bounds } from '@/lib/cinematic/geometry/types';

const point = (x: number, y: number) => ({ x, y });
const bounds: Bounds = { minX: 0, minY: 0, maxX: 10, maxY: 10 };

describe('bounded power cells', () => {
  it('preserves clipping order and shrinks a cell as its weight decreases', () => {
    const sites = [point(2, 5), point(8, 5)];
    expect(getPowerCells(sites, bounds, [0, -12])).toEqual([
      [point(0, 0), point(6, 0), point(6, 10), point(0, 10)],
      [point(6, 0), point(10, 0), point(10, 10), point(6, 10)]
    ]);

    const start = growPowerCellWeight(sites, bounds, 0);
    const middle = growPowerCellWeight(sites, bounds, 0.5);
    const end = growPowerCellWeight(sites, bounds, 1);
    expect([start, middle, end]).toEqual([-60.01171875, -30.005859375, -0]);
    expect(getPowerCell(1, sites, bounds, [0, start])).toEqual([]);
    expect(getPowerCell(1, sites, bounds, [0, end])).toEqual([point(5, 0), point(10, 0), point(10, 10), point(5, 10)]);
  });

  it('matches the growing Findafew cell at 2.65 screens and 1200 ms in the 1440×900 viewport', () => {
    const sites = [
      point(759.8439298563651, 458.3737968803158),
      point(448.7471435453586, 473.8690752994486),
      point(648.471312558678, 734.1397286535633),
      point(594.6364976558943, 146.54216419230994)
    ];
    const stageBounds = { ...bounds, maxX: 1440, maxY: 900 };
    const weight = growPowerCellWeight(sites, stageBounds, 0.49999999999999734);
    expect(weight).toBe(-110242.84914787256);

    const cells = getPowerCells(sites, stageBounds, [0, 0, 0, weight]);
    expect(cells[3]).toEqual([
      point(203.52451477796075, 0),
      point(914.4846330547646, 0),
      point(589.6505615866536, 172.09608395362443)
    ]);
    expect(polygonCentroid(cells[3])).toEqual(point(569.219903139793, 57.36536131787482));
    expect(findPowerCellJunctions(cells)).toEqual([point(609, 558), point(589.5, 172)]);
  });

  it('handles coincident and collinear sites with empty and degenerate bounds', () => {
    const sites = [point(2, 5), point(2, 5), point(8, 5)];
    const [first, duplicate, right] = getPowerCells(sites, bounds);
    expect(first).toEqual([point(0, 0), point(5, 0), point(5, 10), point(0, 10)]);
    expect(duplicate).toEqual(first);
    expect(polygonCentroid(right)).toEqual(point(7.5, 5));
    expect(getPowerCell(1, sites, bounds, [0, -1, 0])).toEqual([]);
    expect(getPowerCells(sites, { ...bounds, maxX: 0 })).toEqual([[], [], []]);
    expect(getPowerCell(0, sites, { ...bounds, maxY: -1 })).toEqual([]);
    expect(getPowerCells([], bounds)).toEqual([]);
  });

  it('uses the first vertex at the source area tolerance and handles empty cells', () => {
    const first = point(2, 3);
    expect(polygonCentroid([first, point(5, 3), point(2, 3.0000001)])).toBe(first);
    expect(polygonCentroid([first, point(5, 3), point(2, 5)])).toEqual(point(3, 11 / 3));
    expect(polygonCentroid([])).toBeUndefined();
  });

  it('identifies neighbours on rounded shared corners in cell order', () => {
    const cells = getPowerCells([point(1, 1), point(9, 1), point(1, 9), point(9, 9)], bounds);
    expect([...findPowerCellNeighbors(cells, 0)]).toEqual([1, 2, 3]);
    expect(findPowerCellNeighbors(cells, 3).has(0)).toBe(true);
    // The same whole-pixel corner can land on different half-pixel junctions.
    expect([...findPowerCellNeighbors([[point(4.6, 5)], [point(5.4, 5)], [], [point(5.6, 5)]], 0)]).toEqual([1]);
    expect([...findPowerCellNeighbors(cells, -1)]).toEqual([]);
  });
});
