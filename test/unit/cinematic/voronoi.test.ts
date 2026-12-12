import { describe, expect, it } from 'vitest';

import { buildVoronoiEdges } from '@/lib/cinematic/geometry/voronoi';

const point = (x: number, y: number) => ({ x, y });

function streetSites() {
  // Findafew's street grid uses Mulberry32 with seed 11.
  let seed = 11;
  function random() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const sites = [];
  for (let y = -5; y < 15; y++) {
    for (let x = -8; x < 24; x++) {
      sites.push(point(x * 96 + random() * 70, y * 96 + random() * 70));
    }
  }
  return sites;
}

describe('street Voronoi edges', () => {
  it('preserves the reference street count, endpoint precision, draw order and site pairs', () => {
    const edges = buildVoronoiEdges(streetSites());
    expect(edges).toHaveLength(1861);
    expect([edges[0], edges[416], edges[1860]]).toEqual([
      {
        start: point(-620.4671239986045, -1911.9734532569569),
        end: point(-610.7324693037328, -5627.064202312581),
        sites: [0, 2]
      },
      {
        start: point(-101.05915159630894, -31.217305290240528),
        end: point(-31.06326553839368, 2.101981493813847),
        sites: [135, 167]
      },
      {
        start: point(2130.8523529547965, 1689.495575657701),
        end: point(2135.031086478824, 1656.1687296486882),
        sites: [637, 639]
      }
    ]);
  });

  it('keeps the first site index for duplicates and preserves the cocircular diagonal', () => {
    const sites = [point(0, 0), point(4, 0), point(4, 4), point(0, 4)];
    const expected = [{ start: point(2, 2), end: point(2, 2), sites: [0, 2] }];
    expect(buildVoronoiEdges(sites)).toEqual(expected);
    expect(buildVoronoiEdges([...sites, point(4, 4), point(0, 0)])).toEqual(expected);
  });

  it('has no finite dual edges for collinear or insufficient sites', () => {
    expect(buildVoronoiEdges([point(-5, 7), point(0, 7), point(5, 7), point(10, 7)])).toEqual([]);
    expect(buildVoronoiEdges([point(0, 0), point(0, 1), point(1, 0)])).toEqual([]);
    expect(buildVoronoiEdges([])).toEqual([]);
  });
});
