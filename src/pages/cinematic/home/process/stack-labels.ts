import { layers } from '@/data/cinematic/home-process';
import { schema } from '@/data/cinematic/home-schema';
import { clamp, easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { STAGE_WIDTH } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import { content } from '@/lib/content';

import { all, attribute, opacity, required, style } from '../frame-dom';
import {
  moduleByName,
  type ModuleFocus,
  modules,
  type ProjectStack,
  type StackHit,
  type StackModule,
  TILE_HEIGHT,
  TILE_WIDTH
} from './backend-geometry';
import { apiInfo, moduleInfo, tableInfo } from './backend-tags';
import {
  MATCH_HEADING_X,
  MATCH_HEADING_Y,
  READ_LOWER,
  READ_SCALE,
  WINDOW_CX,
  WINDOW_CY,
  WINDOW_HEIGHT,
  zoomedNodeRect
} from './geometry';
import { PAD } from './key-names';
import { nameLetters, riseName } from './rise-name';
import { MODULE_DEPTH, RISE, type StackMoment } from './stack-camera';
import { LIFTS } from './stack-scene';

/** The words round the build's stack: the names of its boards, the matching's, and a word about what is pointed at. */

/** From a sheet's corner to its name, which stands left of it in the stack, and above it where the sheet is seen from
 * the front. */
const BESIDE = [-40, -26] as const;
const ABOVE = -58;
/** The top left corner of the tables on the schema's sheet, while they are read and on the map: their name stands over
 * it. */
const READ_CORNER = [
  WINDOW_CX + (schema.tables[0].x - WINDOW_CX) * READ_SCALE,
  WINDOW_CY + (schema.tables[0].y - WINDOW_CY) * READ_SCALE + READ_LOWER
] as const;
const MAP_CORNER = [24, 34] as const;
/** The name of the key that the camera goes in on grows this much, and no more. */
const NAME_GROWS = 1.9;
/** Where a table lies on its board. */
const tableAt = (index: number) => {
  const [x, y, width, height] = zoomedNodeRect(index);
  return [x + width / 2, y + height / 2] as const;
};
export const cacheLabels = (labels: HTMLDivElement) => ({
  matchName: required<HTMLDivElement>(labels, '.proc-mname'),
  liveLetters: nameLetters(required(labels, '.proc-live-name')),
  since: required<HTMLElement>(labels, '.proc-live-name small'),
  matchLetters: nameLetters(required(labels, '.proc-mtitle')),
  tag: required<HTMLDivElement>(labels, '.proc-tag'),
  tagName: required<HTMLElement>(labels, '.proc-tag b'),
  tagFact: required<HTMLElement>(labels, '.proc-tag span'),
  labelsText: all<HTMLDivElement>(labels, '.lay'),
  letters: all<HTMLElement>(labels, '.lay').map(nameLetters),
  facts: all<HTMLElement>(labels, '.lay small')
});
type LabelsView = ReturnType<typeof cacheLabels>;

/** The name of the key that the camera goes in on, which becomes the matching's title. */
export function paintMatchName(
  view: LabelsView,
  { zoom, moduleDepth, standing, enteredTone }: StackMoment,
  project: ProjectStack,
  /** How far the matching has turned into what comes after it: its title goes with it. */
  turns: number
) {
  opacity(view.matchName, zoom > 0 ? 1 - segmentProgress(zoom, 0.72, 0.9) : 0);
  if (zoom > 0) {
    const matchingModule = moduleByName.matching;
    const left = matchingModule.centerX - TILE_WIDTH / 2;
    const top = matchingModule.centerY - TILE_HEIGHT / 2;
    const face = moduleDepth + RISE * standing;
    const [cx, cy] = project(left, top, face);
    const [rx, ry] = project(left + TILE_WIDTH, top, face);
    const [bx, by] = project(left, top + TILE_HEIGHT, face);
    const across = [(rx - cx) / TILE_WIDTH, (ry - cy) / TILE_WIDTH];
    const down = [(bx - cx) / TILE_HEIGHT, (by - cy) / TILE_HEIGHT];
    const spread = Math.hypot(across[0], across[1]);
    // It grows with its key until it is as large as a title.
    const size = Math.min(1, NAME_GROWS / spread);
    const offsetX = lerp(PAD[0], MATCH_HEADING_X / spread, zoom);
    const offsetY = lerp(PAD[1], MATCH_HEADING_Y / spread, zoom);
    style(
      view.matchName,
      'transform',
      'matrix(' +
        [
          across[0] * size,
          across[1] * size,
          down[0] * size,
          down[1] * size,
          cx + across[0] * offsetX + down[0] * offsetY,
          cy + across[1] * offsetX + down[1] * offsetY
        ]
          .map((value) => value.toFixed(4))
          .join(',') +
        ')'
    );
    // The key goes dark as the camera goes in, and its name with it to the other tone.
    style(view.matchName, 'color', enteredTone < 0.5 ? '#000' : '#fff');
  }
  riseName(view.matchLetters, segmentProgress(zoom, 0.9, 1) * (1 - segmentProgress(turns, 0, 0.2)));
}

/** A word about the key, the routes or the table under the pointer, or else about the module that is told of. */
export function paintTip(
  view: LabelsView,
  { moduleDepth, apiDepth }: StackMoment,
  project: ProjectStack,
  {
    focus: pointed,
    hit,
    told
  }: { readonly focus: ModuleFocus | null; readonly hit: StackHit | null; readonly told: StackModule | null },
  lifts: readonly number[]
) {
  const focus = pointed ?? (told && !hit ? { module: told, api: true } : null);
  const facts = focus
    ? (focus.api ? apiInfo : moduleInfo)(focus.module)
    : hit?.kind === 'table'
      ? tableInfo(hit.index)
      : null;
  opacity(view.tag, facts ? 1 : 0);
  if (facts) {
    const { centerX, centerY } = focus?.module ?? { centerX: 0, centerY: 0 };
    const table = hit?.kind === 'table' ? tableAt(hit.index) : null;
    const lift = focus ? RISE + LIFTS * lifts[modules.indexOf(focus.module)] : 0;
    const [x, y] = table
      ? project(...table, 0)
      : project(centerX, centerY - TILE_HEIGHT / 2, focus?.api ? apiDepth : moduleDepth + lift);
    content(view.tagName, facts[0]);
    content(view.tagFact, facts[1]);
    style(
      view.tag,
      'transform',
      `translate(${clamp(x, 130, STAGE_WIDTH - 130).toFixed(1)}px,${(y - 12).toFixed(1)}px) translate(-50%,-100%)`
    );
  }
}

/** The names of the boards, and the app's once it is live. `hovered` is the one under the pointer, or -1. */
export function paintNames(
  view: LabelsView,
  t: number,
  { flattened, tilted, uiDrop, moduleProgress, apiProgress, zoom, moduleDepth, apiDepth }: StackMoment,
  project: ProjectStack,
  depths: readonly number[],
  visibility: readonly number[],
  hovered: number,
  made: number,
  /** How many routes have been counted, while they are. */
  counted: number | null
) {
  /** Closed and finished, the window has the name of what it has become. */
  const closed = segmentProgress(t, 5.28, 5.42) * segmentProgress(made, ...K.shipIn);
  // The names stand at what they name: over the tables, then at the corners of the sheets, and the interface's over
  // the window that its sheet becomes.
  const inStack = 1 - segmentProgress(t, K.above[0] - 0.02, K.above[0] + 0.1);
  const beforeMatching = 1 - segmentProgress(zoom, 0, 0.16);
  const [drawsBack, drawnBack] = K.zoom;
  const named = [
    // While the tables draw back, they pass where their name stands.
    (segmentProgress(t, 1.02, 1.14) * (1 - segmentProgress(t, drawsBack, drawsBack + 0.06)) +
      segmentProgress(t, drawnBack - 0.08, drawnBack + 0.04)) *
      inStack,
    // A sheet rising from the one below says its name once it is clear of the other's.
    moduleProgress * segmentProgress(moduleDepth, 0.3 * MODULE_DEPTH, 0.7 * MODULE_DEPTH) * inStack,
    apiProgress * segmentProgress(apiDepth - moduleDepth, 0.3 * MODULE_DEPTH, 0.7 * MODULE_DEPTH) * inStack,
    segmentProgress(uiDrop, 0.5, 0.98) * (1 - segmentProgress(closed, 0, 0.45))
  ];
  layers.forEach((_, i) => {
    const shown = named[i] * beforeMatching;
    const label = view.labelsText[i];
    const beside = i === 0 ? easeSegment(t, K.tilt) : i === 3 ? 1 - flattened : 1;
    opacity(label, shown > 0 ? (hovered < 0 || hovered === i ? 1 : 0.3) : 0);
    attribute(label, 'data-lit', String(hovered === i));
    style(label, 'pointerEvents', shown > 0.4 && beside === 1 && tilted > 0 ? 'auto' : 'none');
    if (shown <= 0) return;
    const corner = t < (drawsBack + drawnBack) / 2 ? READ_CORNER : MAP_CORNER;
    const [cornerX, cornerY] = i === 0 ? corner.map((at) => at * (1 - beside)) : [0, 0];
    const [at, y] = project(cornerX, cornerY, depths[i]);
    // Turned by hand, another corner of its sheet or of one over it can come out farther to the left.
    const lefts = depths.filter((_, j) => j >= i && visibility[j] > 0).map((z) => project(0, WINDOW_HEIGHT, z)[0]);
    const x = beside === 1 ? Math.min(at, ...lefts) : at;
    style(
      label,
      'transform',
      `translate(calc(${(x + BESIDE[0] * beside).toFixed(1)}px - ${(100 * beside).toFixed(1)}%),${(y + lerp(ABOVE, BESIDE[1], beside)).toFixed(1)}px)`
    );
    riseName(view.letters[i], shown);
    // The fact goes from beside the name to under it while it cannot be seen.
    const fact = view.facts[i];
    if (i === 2) content(fact, counted === null ? layers[i][1] : `${counted} routes`);
    if (fact.classList.contains('is-beside') !== beside < 0.5) fact.classList.toggle('is-beside', beside < 0.5);
    const known = i === 0 ? segmentProgress(t, drawnBack - 0.02, drawnBack + 0.06) : segmentProgress(shown, 0.5, 1);
    opacity(fact, known * segmentProgress(Math.abs(beside - 0.5), 0.3, 0.5));
  });
  // Live, the window has the name of what it has become.
  const isLive =
    segmentProgress(closed, 0.55, 1) *
    segmentProgress(made, K.live + 0.03, K.live + 0.16) *
    (1 - segmentProgress(made, 8.02, 8.11));
  riseName(view.liveLetters, isLive);
  opacity(view.since, segmentProgress(isLive, 0.5, 1));
}
