import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { lookAgain } from '@/components/motion/look-again';
import { schema } from '@/data/cinematic/home-schema';
import { clamp, easeInOutCubic, easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { onGrab } from '@/lib/cinematic/grab';
import { createPulled } from '@/lib/cinematic/pulled';
import { intoGrown } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';
import { content } from '@/lib/content';
import { learnHint } from '@/lib/hints';
import { findSecret } from '@/lib/secrets';

import { all, attribute, opacity, required, style } from '../frame-dom';
import {
  coreTables,
  inRect,
  nodeRect,
  READ_LOWER,
  READ_SCALE,
  SCHEMA_SCALE,
  SCHEMA_TABLE_TRIM,
  WINDOW_CX,
  WINDOW_CY,
  WINDOW_HEIGHT,
  WINDOW_LEFT,
  WINDOW_TOP,
  WINDOW_WIDTH
} from './geometry';
import { drawRelation, nearness, relate, tablePose } from './hang';

type CoreTable = (typeof schema.tables)[number];

// The data scene ends on the hover state over its busiest table, so every visitor sees its relations light up
// before the view pulls back; a pointer over another table takes over.
const FOCUS_TABLE = 'User';
const STILL = { x: 0, y: 0 };
/** A relation the scroll has not drawn yet draws itself, in this many seconds, from the table pointed at. */
const REACH_SECONDS = 0.45;
/** Once the view has pulled back this far the rest of the map answers too, and a tip gives the names. */
const MAP_ANSWERS_FROM = lerp(...K.zoom, 0.96);
const tableStart = (i: number) => K.tables[0] + i * 0.056;
const TABLE_DRAWS_FOR = 0.24;
/** Let go, a table that was drawn away swings back to its place. */
const HANGS_BACK = [9.5, 0.42] as const;
const PULL_HINT = 'Pull it';
/** Let go faster than this, in the window's pixels a second, or this far out, it is thrown out of the data. */
const DROPPED = { speed: 1100, away: 300 } as const;
/** One that is only pressed hops at this speed, in the schema's own units a second. */
const HOP = { x: 110, y: -420 } as const;

const nodes = schema.nodes.map(([name, , , , , fieldCount], index) => ({ name, fieldCount, rect: nodeRect(index) }));

const edges = schema.cedges.map(([a, b]) => {
  const source = coreTables.get(a);
  const target = coreTables.get(b);
  if (!source || !target) throw new Error('Schema relation references an unknown core table.');
  return { a, b, source, target, relation: relate(source, target) };
});

// Two foreign keys are not named after the table they point to.
const KEY_TABLES: Record<string, string> = { senderId: 'User', proposalId: 'GroupProposal' };
const pointsTo = (field: string, constraint: string, table: string) =>
  constraint === 'FK' && (KEY_TABLES[field] === table || field.toLowerCase().endsWith(table.toLowerCase() + 'id'));
/** Whether a field is one end of the relation between its table and `other`: a key to it, or the id it holds. */
const isKeyBetween = (table: CoreTable, [field, , constraint]: readonly [string, string, string], other: CoreTable) =>
  pointsTo(field, constraint, other.n) ||
  (constraint === 'PK' && other.rows.some(([key, , kind]) => pointsTo(key, kind, table.n)));

const tableIndex = (name: string) => schema.tables.findIndex(({ n }) => n === name);

/** Which rows light when a table is pointed at, by `table,row,pointed table`: its own keys, and the keys to it. */
const keyRows = new Map<string, string>();
for (const table of schema.tables) {
  const related = edges.flatMap(({ a, b }) => (a === table.n ? [b] : b === table.n ? [a] : []));
  table.rows.forEach((row, j) => {
    for (const name of related) {
      const other = coreTables.get(name);
      if (!other || !isKeyBetween(table, row, other)) continue;
      keyRows.set(table.n + ',' + j + ',' + name, 'on');
      keyRows.set(table.n + ',' + j + ',' + table.n, 'on');
    }
  });
}

interface DetailedTableProps {
  readonly table: CoreTable;
  readonly onPoint: (name: string, on: boolean) => void;
}

function DetailedTable({ table, onPoint }: DetailedTableProps) {
  const height = table.h - SCHEMA_TABLE_TRIM;
  const count = table.rows.length + table.more;
  const label = count + ' fields';
  return (
    <div
      className="tb"
      data-hint={PULL_HINT}
      data-secret="table"
      style={{ left: table.x, top: table.y, width: table.w, height }}
      onPointerEnter={() => onPoint(table.n, true)}
      onPointerLeave={() => onPoint(table.n, false)}>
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
    </div>
  );
}

export interface SchemaHandle {
  element(): HTMLDivElement | null;
  /** Paints the tables; true while a relation is still drawing itself to the pointer. */
  paint(frame: HomeFrame, tilted: boolean): boolean;
  /** The table of the whole map that the pointer is on, or -1. */
  pointed(): number;
}

function cacheSchema(plane: HTMLDivElement) {
  return {
    world: required<HTMLDivElement>(plane, '.world'),
    tip: required<HTMLDivElement>(plane, '.proc-tip'),
    tables: all<HTMLDivElement>(plane, '.tb').map((element) => ({
      element,
      rows: all<HTMLDivElement>(element, '.tr')
    })),
    edges: all<SVGElement>(plane, '.schema-relation').map((element) => ({
      path: required<SVGPathElement>(element, 'path'),
      endpoints: all<SVGCircleElement>(element, 'circle')
    }))
  };
}

export const Schema = forwardRef<SchemaHandle, { invalidate: () => void }>(function Schema({ invalidate }, ref) {
  const plane = useRef<HTMLDivElement>(null);
  const dom = useRef<ReturnType<typeof cacheSchema> | null>(null);
  /** How far each relation has drawn itself for the pointer, and whether from its far end. */
  const reaches = useRef(edges.map(() => ({ q: 0, backwards: false })));
  /** How far each table has been drawn from its place, and the one that is held, in the schema's own units. */
  const pulls = useRef(schema.tables.map(() => createPulled(HANGS_BACK, 0.05)));
  const held = useRef(-1);
  const mapped = useRef(-1);
  /** How large they are drawn now, in the window's pixels, and whether they can be taken. */
  const reach = useRef({ size: 1, live: false });
  /** The table the pointer is on. The tables say it themselves: they turn and hang in space. */
  const under = useRef('');
  const onPoint = (name: string, on: boolean) => {
    if (on) under.current = name;
    else if (under.current === name) under.current = '';
    invalidate();
  };
  useLayoutEffect(() => {
    if (plane.current) dom.current = cacheSchema(plane.current);
    return () => {
      dom.current = null;
    };
  }, []);

  useEffect(
    () =>
      onGrab<{ index: number; from: Point }>({
        take({ target }) {
          const table = target instanceof Element && target.closest<HTMLElement>('.tb');
          const index = table ? (dom.current?.tables.findIndex(({ element }) => element === table) ?? -1) : -1;
          return reach.current.live && index >= 0 ? { index, from: pulls.current[index].at() } : null;
        },
        move({ index, from }, by) {
          const { size } = reach.current;
          held.current = index;
          pulls.current[index].hold({ x: from.x + by.x / size, y: from.y + by.y / size });
          learnHint(PULL_HINT);
          invalidate();
        },
        // Only pressed, it hops off its place and swings back.
        press({ index }) {
          pulls.current[index].release({ x: HOP.x * (index % 2 ? 1 : -1), y: HOP.y });
          invalidate();
        },
        drop({ index }, by, speed) {
          const { size } = reach.current;
          held.current = -1;
          pulls.current[index].release({ x: speed.x / size, y: speed.y / size });
          if (Math.hypot(speed.x, speed.y) > DROPPED.speed || Math.hypot(by.x, by.y) > DROPPED.away)
            findSecret('table');
          invalidate();
        }
      }),
    [invalidate]
  );

  useImperativeHandle(
    ref,
    () => ({
      element: () => plane.current,
      pointed: () => mapped.current,
      paint({ t, dt, reducedMotion, pointer, geometry }, tilted) {
        const data = dom.current;
        if (!data) return false;
        const zoom = easeSegment(t, K.zoom);
        const scale = lerp(READ_SCALE, SCHEMA_SCALE, zoom);
        const lower = READ_LOWER * (1 - zoom);
        const whole = (i: number) => t >= tableStart(i) + TABLE_DRAWS_FOR;
        const taken = held.current >= 0 ? schema.tables[held.current].n : under.current;
        const pointedCore = pointer.on && !tilted && whole(tableIndex(taken)) ? taken || undefined : undefined;
        const shownCore = !pointedCore && t >= K.edges[1] && t < K.zoom[0] ? FOCUS_TABLE : undefined;
        const nearbyCore = pointedCore ?? shownCore;
        const lit = new Set<string>(nearbyCore ? [nearbyCore] : []);
        const gives = reducedMotion ? STILL : pointer.smoothed;
        // They can be taken from the moment they are there until the view pulls back, and their relations follow them.
        const live = t >= K.tables[0] && zoom === 0;
        attribute(data.world, 'data-live', String(live));
        reach.current = { size: scale * geometry.scale * geometry.grow, live };
        if (!live && held.current >= 0) {
          pulls.current[held.current].release(STILL);
          held.current = -1;
        }
        let reaching = false;
        const poses = schema.tables.map((_, i) => {
          const pose = tablePose(
            i,
            segmentProgress(t, tableStart(i), tableStart(i) + TABLE_DRAWS_FOR),
            1 - zoom,
            gives
          );
          if (pulls.current[i].step(dt, reducedMotion)) {
            reaching = true;
            lookAgain();
          }
          const { x, y } = pulls.current[i].at();
          const away = 1 - zoom;
          return { ...pose, x: pose.x + x * away, y: pose.y + y * away };
        });
        edges.forEach(({ a, b, source, target, relation }, i) => {
          const related = nearbyCore === a || nearbyCore === b;
          if (nearbyCore === a) lit.add(b);
          if (nearbyCore === b) lit.add(a);
          const drawn = easeInOutCubic(clamp(segmentProgress(t, ...K.edges) * 1.6 - i * 0.04));
          const reach = reaches.current[i];
          const pulled = !!pointedCore && related && whole(tableIndex(a)) && whole(tableIndex(b));
          if (pulled && reach.q === 0) reach.backwards = drawn === 0 && pointedCore === b;
          const step = reducedMotion ? 1 : dt / REACH_SECONDS;
          reach.q = clamp(reach.q + (pulled ? step : -step));
          if (reach.q !== Number(pulled)) reaching = true;
          const q = Math.max(drawn, easeInOutCubic(reach.q));
          const { path, endpoints } = data.edges[i];
          if (q > 0) {
            const line = drawRelation(relation, source, poses[tableIndex(a)], target, poses[tableIndex(b)]);
            attribute(path, 'd', line.path);
            const [there, whole] = [(line.length * q).toFixed(1), Math.ceil(line.length * 2)];
            const drawing = reach.backwards
              ? `0 ${(line.length * (1 - q)).toFixed(1)} ${there} ${whole}`
              : `${there} ${whole}`;
            attribute(path, 'stroke-dasharray', q < 1 ? drawing : 'none');
            [line.p, line.q].forEach((end, j) => {
              attribute(endpoints[j], 'cx', end.x.toFixed(1));
              attribute(endpoints[j], 'cy', end.y.toFixed(1));
            });
          }
          attribute(path, 'visibility', q > 0 ? 'visible' : 'hidden');
          const tone = related ? '#fff' : nearbyCore ? '#2e2e2e' : '#6c6c6c';
          attribute(path, 'stroke', tone);
          attribute(path, 'stroke-width', related ? 1.8 : 1.3);
          const [near, far] = reach.backwards ? [1, 0] : [0, 1];
          attribute(endpoints[near], 'opacity', q > 0.02 ? 1 : 0);
          attribute(endpoints[far], 'opacity', q > 0.98 ? 1 : 0);
          endpoints.forEach((dot) => attribute(dot, 'fill', tone));
        });
        data.tables.forEach(({ element, rows }, i) => {
          const table = schema.tables[i];
          const { x, y, scale: size, turn, pitch, yaw } = poses[i];
          opacity(element, segmentProgress(t, tableStart(i), tableStart(i) + 0.05));
          const turned =
            turn || pitch || yaw
              ? ` perspective(1000px) rotateX(${pitch.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg) rotate(${turn.toFixed(2)}deg)`
              : '';
          style(element, 'zIndex', String(held.current === i ? 20 : 1 + Math.round(nearness(i) * 9)));
          style(
            element,
            'transform',
            `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)${turned} scale(${size.toFixed(4)})`
          );
          attribute(
            element,
            'data-light',
            !nearbyCore ? '' : nearbyCore === table.n ? 'full' : lit.has(table.n) ? 'half' : 'low'
          );
          // The keys that make the relation: the pointed table's own, and the ones that hold it elsewhere.
          rows.forEach((row, j) => attribute(row, 'data-key', keyRows.get(table.n + ',' + j + ',' + nearbyCore) ?? ''));
        });
        style(data.world, 'transform', 'translateY(' + lower.toFixed(2) + 'px) scale(' + scale.toFixed(4) + ')');
        // On the map a table is too small to read: the one under the pointer turns white and says its name.
        const point = intoGrown(pointer.stage, geometry.grow);
        const x = point.x - WINDOW_LEFT;
        const y = point.y - WINDOW_TOP;
        const local = { x: WINDOW_CX + (x - WINDOW_CX) / scale, y: WINDOW_CY + (y - WINDOW_CY) / scale };
        const index =
          pointer.on && !tilted && t >= MAP_ANSWERS_FROM && t < K.tilt[0]
            ? nodes.findIndex(({ rect }) => inRect(rect, local))
            : -1;
        mapped.current = index;
        opacity(data.tip, index >= 0 ? 1 : 0);
        if (index >= 0) {
          content(data.tip, nodes[index].name + ', ' + nodes[index].fieldCount + ' columns');
          style(
            data.tip,
            'transform',
            'translate(' + Math.min(x + 18, WINDOW_WIDTH - 260).toFixed(1) + 'px,' + (y + 18).toFixed(1) + 'px)'
          );
        }
        return reaching;
      }
    }),
    []
  );

  return (
    <div ref={plane} className="plane proc-pData" aria-hidden="true">
      <div className="world">
        <svg className="schema-edges" width={WINDOW_WIDTH} height={WINDOW_HEIGHT} viewBox="0 0 1040 600">
          {edges.map(({ a, b }, i) => (
            <g className="schema-relation" key={a + b + i}>
              <path fill="none" visibility="hidden" />
              <circle r={3.4} opacity={0} />
              <circle r={3.4} opacity={0} />
            </g>
          ))}
        </svg>
        {schema.tables.map((table) => (
          <DetailedTable table={table} key={table.n} onPoint={onPoint} />
        ))}
      </div>
      <div className="proc-tip" />
    </div>
  );
});
