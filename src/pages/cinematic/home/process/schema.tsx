import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { schema } from '@/data/cinematic/home-schema';
import { clamp, easeInOutCubic, easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { intoGrown } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { all, attribute, content, opacity, required, style } from '../frame-dom';
import {
  coreTables,
  inRect,
  nodeCenter,
  nodeRect,
  SCHEMA_SCALE,
  SCHEMA_TABLE_TRIM,
  WINDOW_CX,
  WINDOW_CY,
  WINDOW_HEIGHT,
  WINDOW_LEFT,
  WINDOW_TOP,
  WINDOW_WIDTH
} from './geometry';

type CoreTable = (typeof schema.tables)[number];

// The data scene ends on the hover state over its busiest table, so every visitor sees its relations light up
// before the view pulls back; a pointer over another table takes over.
const FOCUS_TABLE = 'User';
const FOCUS_RING = '0 0 0 1px rgba(255,255,255,.6), 0 14px 30px rgba(0,0,0,.6)';

const nodes = schema.nodes.map(([name, , , rows, isCore, fieldCount], index) => ({
  name,
  rows,
  isCore,
  fieldCount,
  rect: nodeRect(index),
  center: nodeCenter(index)
}));

// The reference fixes this Park–Miller seed so every abstract field has the same line length.
let fieldSeed = 7;
const backdropCards = nodes
  .filter((node) => !node.isCore)
  .map((node) => ({
    ...node,
    lengths: Array.from({ length: node.rows }, () => {
      fieldSeed = (fieldSeed * 16807) % 2147483647;
      return 50 + (100 * fieldSeed) / 2147483647;
    })
  }));

function edgeGeometry(a: CoreTable, b: CoreTable) {
  const ac = [a.x + a.w / 2, a.y + (a.h - SCHEMA_TABLE_TRIM) / 2];
  const bc = [b.x + b.w / 2, b.y + (b.h - SCHEMA_TABLE_TRIM) / 2];
  const dx = bc[0] - ac[0];
  const dy = bc[1] - ac[1];
  const horizontal = Math.abs(dx) > Math.abs(dy) * 0.9;
  const p = horizontal
    ? [ac[0] + (Math.sign(dx) * a.w) / 2, ac[1]]
    : [ac[0], ac[1] + (Math.sign(dy) * (a.h - SCHEMA_TABLE_TRIM)) / 2];
  const q = horizontal
    ? [bc[0] - (Math.sign(dx) * b.w) / 2, bc[1]]
    : [bc[0], bc[1] - (Math.sign(dy) * (b.h - SCHEMA_TABLE_TRIM)) / 2];
  const mx = horizontal ? (q[0] - p[0]) / 2 : 0;
  const my = horizontal ? 0 : (q[1] - p[1]) / 2;
  return { p, q, path: 'M' + p.join(' ') + 'C' + [p[0] + mx, p[1] + my, q[0] - mx, q[1] - my, ...q].join(' ') };
}

const edges = schema.cedges.map(([a, b]) => {
  const source = coreTables.get(a);
  const target = coreTables.get(b);
  if (!source || !target) throw new Error('Schema relation references an unknown core table.');
  return { a, b, ...edgeGeometry(source, target) };
});

function SchemaMap() {
  return (
    <svg className="schema-map" viewBox="-1560 -900 4160 2400" width={4160} height={2400}>
      <g stroke="#262626" strokeWidth={1}>
        {schema.edges.map(
          ([a, b], i) =>
            a !== b && (
              <line
                key={i}
                x1={nodes[a].center[0]}
                y1={nodes[a].center[1]}
                x2={nodes[b].center[0]}
                y2={nodes[b].center[1]}
                vectorEffect="non-scaling-stroke"
              />
            )
        )}
      </g>
      <g>
        {backdropCards.map(({ name, rect: [x, y, width, height], lengths }) => (
          <g key={name}>
            <rect
              x={x}
              y={y}
              width={width}
              height={height}
              rx={6}
              fill="#0b0b0b"
              stroke="#4a4a4a"
              vectorEffect="non-scaling-stroke"
            />
            <rect x={x} y={y} width={width} height={28} rx={6} fill="#121212" />
            <rect x={x + 12} y={y + 9} width={Math.min(180, name.length * 7.5)} height={10} rx={2} fill="#5c5c5c" />
            {lengths.map((length, i) => (
              <rect key={i} x={x + 12} y={y + 34 + i * 18} width={length} height={7} rx={2} fill="#252525" />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}

function DetailedTable({ table }: { readonly table: CoreTable }) {
  const height = table.h - SCHEMA_TABLE_TRIM;
  const count = table.rows.length + table.more;
  const label = count + ' fields';
  return (
    <div className="tb" style={{ left: table.x, top: table.y, width: table.w, height }}>
      <div className="th">
        <span>{table.n}</span>
        <small>{table.n.length * 7.6 + label.length * 6.4 + 10 <= table.w - 20 ? label : count}</small>
      </div>
      {table.rows.map(([field, type, constraint], i) => (
        <div className="tr" style={{ top: 31 + i * 18 }} key={field}>
          <span>{field}</span>
          {constraint && <i>{constraint}</i>}
          <em>{type}</em>
        </div>
      ))}
      <svg width={table.w} height={height}>
        <rect
          x={0.5}
          y={0.5}
          width={table.w - 1}
          height={height - 1}
          rx={6}
          fill="none"
          stroke="#9a9a9a"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

export interface SchemaHandle {
  element(): HTMLDivElement | null;
  paint(frame: HomeFrame<unknown>, tilted: boolean): void;
  /** Work out the map's styles ahead of the zoom, while the page is idle. */
  prepare(): void;
}

function cacheSchema(plane: HTMLDivElement) {
  return {
    world: required<HTMLDivElement>(plane, '.world'),
    map: required<HTMLDivElement>(plane, '.schema-map-box'),
    tip: required<HTMLDivElement>(plane, '.proc-tip'),
    tables: all<HTMLDivElement>(plane, '.tb').map((element) => ({
      element,
      rect: required<SVGRectElement>(element, 'svg rect'),
      title: required<HTMLDivElement>(element, '.th'),
      rows: all<HTMLDivElement>(element, '.tr')
    })),
    edges: all<SVGElement>(plane, '.schema-relation').map((element) => ({
      path: required<SVGPathElement>(element, 'path'),
      endpoints: all<SVGCircleElement>(element, 'circle')
    }))
  };
}

export const Schema = forwardRef<SchemaHandle>(function Schema(_, ref) {
  const plane = useRef<HTMLDivElement>(null);
  const dom = useRef<ReturnType<typeof cacheSchema> | null>(null);
  useLayoutEffect(() => {
    if (plane.current) dom.current = cacheSchema(plane.current);
    return () => {
      dom.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      element: () => plane.current,
      prepare() {
        // The map is skipped until the zoom shows it, so its fifteen hundred shapes have no styles yet; worked out on
        // the frame the zoom starts, they would cost that frame. Shown for a moment here, they are worked out now and
        // kept while the map is skipped again.
        const map = dom.current?.map;
        if (!map || map.style.contentVisibility === 'visible') return;
        const before = map.style.contentVisibility;
        map.style.contentVisibility = 'visible';
        void map.getBoundingClientRect();
        map.style.contentVisibility = before;
      },
      paint({ t, pointer, scrollUnits, geometry }, tilted) {
        const data = dom.current;
        if (!data) return;
        const scale = lerp(1, SCHEMA_SCALE, easeSegment(t, K.zoom));
        const point = intoGrown(pointer.stage, geometry.grow);
        const x = point.x - WINDOW_LEFT - 1;
        const y = point.y - WINDOW_TOP - 1;
        const local = { x: WINDOW_CX + (x - WINDOW_CX) / scale, y: WINDOW_CY + (y - WINDOW_CY) / scale };
        const hit = pointer.on && !tilted && inRect([0, 0, WINDOW_WIDTH, WINDOW_HEIGHT], { x, y });
        const pointedCore =
          hit && t > 2 && t < 2.32
            ? schema.tables.find((table) => inRect([table.x, table.y, table.w, table.h - SCHEMA_TABLE_TRIM], local))?.n
            : undefined;
        const shownCore = !pointedCore && t >= K.edges[1] && t < K.zoom[0] ? FOCUS_TABLE : undefined;
        const nearbyCore = pointedCore ?? shownCore;
        const lit = new Set<string>(nearbyCore ? [nearbyCore] : []);
        edges.forEach(({ a, b }, i) => {
          if (nearbyCore === a) lit.add(b);
          if (nearbyCore === b) lit.add(a);
          const q = easeInOutCubic(clamp(segmentProgress(t, ...K.edges) * 1.6 - i * 0.04));
          const { path, endpoints } = data.edges[i];
          attribute(path, 'stroke-dashoffset', (1 - q).toFixed(3));
          attribute(path, 'stroke', nearbyCore === a || nearbyCore === b ? '#fff' : '#6a6a6a');
          attribute(endpoints[0], 'opacity', q > 0.02 ? 1 : 0);
          attribute(endpoints[1], 'opacity', q > 0.98 ? 1 : 0);
        });
        data.tables.forEach(({ element, rect, title, rows }, i) => {
          const start = K.tables[0] + i * 0.056;
          const q = segmentProgress(t, start, start + 0.24);
          attribute(rect, 'stroke-dashoffset', (1 - easeInOutCubic(segmentProgress(q, 0, 0.45))).toFixed(3));
          style(element, 'backgroundColor', 'rgba(11,11,11,' + segmentProgress(q, 0.2, 0.5).toFixed(2) + ')');
          opacity(title, segmentProgress(q, 0.3, 0.55));
          rows.forEach((row, j) => opacity(row, segmentProgress(q, 0.4 + j * 0.1, 0.55 + j * 0.1)));
          style(element, 'filter', !nearbyCore || lit.has(schema.tables[i].n) ? 'none' : 'brightness(.4)');
          style(element, 'boxShadow', shownCore === schema.tables[i].n ? FOCUS_RING : '');
        });
        style(data.world, 'transform', 'scale(' + scale.toFixed(4) + ')');
        // The map's fifteen hundred shapes are skipped while it is out of sight. Hiding them with visibility restyled
        // every one of them each time; the map keeps a visibility of its own, so the plane's stops at it too.
        const mapShown = Math.round(segmentProgress(t, K.zoom[0] + 0.04, K.zoom[1]) * 1000) / 1000;
        style(data.map, 'opacity', String(mapShown));
        style(data.map, 'contentVisibility', mapShown > 0.002 ? 'visible' : 'hidden');
        const table =
          hit && scrollUnits > 2.66 && scrollUnits < 2.95
            ? (backdropCards.find(({ rect }) => inRect(rect, local)) ??
              nodes.find(
                ({ isCore, rect }) => isCore && inRect([rect[0], rect[1], rect[2], rect[3] + SCHEMA_TABLE_TRIM], local)
              ))
            : undefined;
        const focus = !table && shownCore ? coreTables.get(shownCore) : undefined;
        opacity(data.tip, table || focus ? 1 : 0);
        if (table) {
          content(data.tip, table.name + ', ' + table.fieldCount + ' columns');
          style(data.tip, 'transform', 'translate(' + Math.min(x + 14, WINDOW_WIDTH - 260) + 'px,' + (y + 14) + 'px)');
        } else if (focus) {
          // The tip sits where a pointer at the table's middle would put it.
          const columns = nodes.find(({ name }) => name === focus.n)?.fieldCount;
          const cx = focus.x + focus.w / 2;
          const cy = focus.y + (focus.h - SCHEMA_TABLE_TRIM) / 2;
          content(data.tip, focus.n + ', ' + columns + ' columns');
          style(
            data.tip,
            'transform',
            'translate(' + Math.min(cx + 14, WINDOW_WIDTH - 260) + 'px,' + (cy + 14) + 'px)'
          );
        }
      }
    }),
    []
  );

  return (
    <div ref={plane} className="plane proc-pData" aria-hidden="true">
      <div className="world">
        <div className="schema-map-box">
          <SchemaMap />
        </div>
        <svg className="schema-edges" width={WINDOW_WIDTH} height={WINDOW_HEIGHT} viewBox="0 0 1040 600">
          {edges.map(({ a, b, p, q, path }, i) => (
            <g className="schema-relation" key={a + b + i}>
              <path
                d={path}
                fill="none"
                stroke="#6a6a6a"
                strokeWidth={1.2}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1}
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={p[0]} cy={p[1]} r={2.5} fill="#8a8a8a" />
              <circle cx={q[0]} cy={q[1]} r={2.5} fill="#8a8a8a" />
            </g>
          ))}
        </svg>
        {schema.tables.map((table) => (
          <DetailedTable table={table} key={table.n} />
        ))}
      </div>
      <div className="proc-tip" />
      <div className="sheen" />
    </div>
  );
});
