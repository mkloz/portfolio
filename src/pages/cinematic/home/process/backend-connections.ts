import { interfaceConnections } from '@/data/cinematic/home-process';
import { schema } from '@/data/cinematic/home-schema';
import { clamp, easeInOutCubic as io, lerp, segmentProgress as seg } from '@/lib/cinematic/easing';
import { STAGE_HEIGHT, STAGE_WIDTH } from '@/lib/cinematic/stage';

import {
  moduleByName,
  type ModuleFocus,
  modules,
  type ProjectStack,
  quadCorners,
  SLAB_DEPTH,
  type StackHit,
  type StackModule,
  tableUsers,
  TILE_HEIGHT,
  TILE_WIDTH
} from './backend-geometry';
import { WINDOW_HEIGHT, WINDOW_WIDTH, zoomedNodeRect } from './geometry';

const plural = (count: number, name: string) => count + ' ' + name + (count === 1 ? '' : 's');
const titleFont = "600 14px 'Cinematic DM Sans', sans-serif";
const detailFont = "400 12px 'Cinematic DM Sans', sans-serif";
const textWidths = new Map<string, number>();

export function measureBackendFonts(context: CanvasRenderingContext2D) {
  textWidths.clear();
  modules.forEach((module) => {
    measureTag(context, moduleInfo(module));
    measureTag(context, apiInfo(module));
  });
  schema.nodes.forEach((_, i) => measureTag(context, tableInfo(i)));
}

function measuredWidth(context: CanvasRenderingContext2D, font: string, text: string) {
  const key = font + text;
  const cached = textWidths.get(key);
  if (cached !== undefined) return cached;
  context.font = font;
  const width = context.measureText(text).width;
  textWidths.set(key, width);
  return width;
}

function measureTag(context: CanvasRenderingContext2D, text: string) {
  const [title, detail] = text.split(': ');
  measuredWidth(context, titleFont, title);
  if (detail) measuredWidth(context, detailFont, detail);
}

function drawTag(c: CanvasRenderingContext2D, x: number, y: number, text: string) {
  const [title, detail] = text.split(': ');
  c.save();
  c.strokeStyle = 'rgba(255,255,255,.85)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x, y - 3);
  c.lineTo(x, y - 20);
  c.stroke();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(x, y - 2, 2, 0, 7);
  c.fill();
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(0,0,0,.9)';
  c.lineWidth = 5;
  c.font = titleFont;
  const titleX = x - measuredWidth(c, titleFont, title) / 2;
  c.strokeText(title, titleX, y - 44);
  c.fillText(title, titleX, y - 44);
  if (detail) {
    c.font = detailFont;
    const detailX = x - measuredWidth(c, detailFont, detail) / 2;
    c.strokeText(detail, detailX, y - 27);
    c.fillStyle = 'rgba(255,255,255,.66)';
    c.fillText(detail, detailX, y - 27);
  }
  c.restore();
}

function moduleInfo(module: StackModule) {
  if (module.name === 'matching') return 'matching: used by 4 modules';
  if (module.name === 'realtime') return 'realtime: the Socket.IO gateway';
  return (
    module.name.replace(/-/g, ' ') +
    ': ' +
    plural(module.routes, 'route') +
    ', ' +
    (module.tableCenters.length ? plural(module.tableCenters.length, 'table') : 'no tables')
  );
}

function apiInfo(module: StackModule) {
  return module.name === 'realtime'
    ? 'Socket.IO gateway: chat, typing, presence and notifications'
    : module.name.replace(/-/g, ' ') + ' API: ' + plural(module.routes, 'route');
}

function tableInfo(index: number) {
  const users = tableUsers[index];
  const detail = users.length === 1 ? users[0].replace(/-/g, ' ') : plural(users.length, 'module');
  return schema.nodes[index][0] + ': ' + (users.length ? 'used by ' + detail : 'no module uses it directly');
}

interface ConnectionFrame {
  readonly now: number;
  readonly visible: number;
  readonly moduleDepth: number;
  readonly apiDepth: number;
  readonly interfaceDepth: number;
  readonly apiProgress: number;
  readonly interfaceProgress: number;
  readonly matchingProgress: number;
  readonly focus: ModuleFocus | null;
  readonly reducedMotion: boolean;
  readonly density: number;
  readonly railVisibility: readonly number[];
  readonly railDepths: readonly number[];
  readonly weights: readonly number[];
  readonly hit: StackHit | null;
  readonly project: ProjectStack;
}

export function drawConnections(c: CanvasRenderingContext2D, frame: ConnectionFrame) {
  const {
    now,
    visible,
    moduleDepth,
    apiDepth,
    interfaceDepth,
    apiProgress,
    interfaceProgress,
    matchingProgress,
    focus,
    reducedMotion,
    density,
    railVisibility,
    railDepths,
    weights,
    hit,
    project
  } = frame;
  c.setTransform(density, 0, 0, density, 0, 0);
  c.globalAlpha = 1;
  c.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  if (visible <= 0.01) return;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.save();
  c.setLineDash([2, 5]);
  c.lineWidth = 0.9;
  for (let i = 0; i < 3; i++) {
    const v = Math.min(railVisibility[i], railVisibility[i + 1]) * visible * Math.max(weights[i], weights[i + 1]);
    if (v <= 0.01 || railDepths[i + 1] - railDepths[i] < SLAB_DEPTH * 2) continue;
    c.strokeStyle = `rgba(255,255,255,${(0.38 * v).toFixed(3)})`;
    c.beginPath();
    for (const [x, y] of [
      [0, 0],
      [0, WINDOW_HEIGHT],
      [WINDOW_WIDTH, WINDOW_HEIGHT]
    ]) {
      const a = project(x, y, railDepths[i]),
        b = project(x, y, railDepths[i + 1] - SLAB_DEPTH);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
    }
    c.stroke();
  }
  c.restore();
  c.globalAlpha = 0.3 + 0.7 * Math.min(...weights);
  const quad = (x: number, y: number, w: number, hh: number, z: number) => {
    const q = quadCorners(project, x, y, w, hh, z);
    c.beginPath();
    c.moveTo(q[0][0], q[0][1]);
    for (let k = 1; k < 4; k++) c.lineTo(q[k][0], q[k][1]);
    c.closePath();
  };
  // calm base: one thin pillar from each API block to its module
  if (apiProgress > 0) {
    c.lineWidth = 0.8;
    c.strokeStyle = `rgba(255,255,255,${(0.15 * apiProgress * visible).toFixed(3)})`;
    c.beginPath();
    for (const m of modules) {
      if (!m.routes && m.name !== 'realtime') continue;
      const a = project(m.centerX, m.centerY, apiDepth),
        b = project(m.centerX, m.centerY, moduleDepth);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
    }
    c.stroke();
  }
  // one module at a time: a request goes down its pillar and fans out to the tables it uses
  if (focus) {
    const m = focus.module,
      u = focus.progress,
      fade = Math.max(0, Math.min(1, u / 0.1, (1 - u) / 0.1)) * visible,
      beamToModule = io(seg(u, 0.06, 0.3)),
      beamToData = io(seg(u, 0.3, 0.44)),
      beamToTables = io(seg(u, 0.44, 0.74));
    const a = project(m.centerX, m.centerY, apiDepth),
      b = project(m.centerX, m.centerY, moduleDepth),
      f0 = project(m.centerX, m.centerY, 0);
    c.save();
    c.shadowColor = 'rgba(255,255,255,.85)';
    c.shadowBlur = 12;
    c.strokeStyle = `rgba(255,255,255,${fade.toFixed(3)})`;
    c.lineWidth = 1.5;
    quad(m.centerX - TILE_WIDTH / 2, m.centerY - TILE_HEIGHT / 2, TILE_WIDTH, TILE_HEIGHT, apiDepth);
    c.stroke();
    if (beamToModule > 0.98) {
      quad(m.centerX - TILE_WIDTH / 2, m.centerY - TILE_HEIGHT / 2, TILE_WIDTH, TILE_HEIGHT, moduleDepth);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(lerp(a[0], b[0], beamToModule), lerp(a[1], b[1], beamToModule));
    c.stroke();
    if (beamToData > 0) {
      c.setLineDash([3, 4]);
      c.beginPath();
      c.moveTo(b[0], b[1]);
      c.lineTo(lerp(b[0], f0[0], beamToData), lerp(b[1], f0[1], beamToData));
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(f0[0], f0[1], 3.5 * beamToData, 0, 7);
      c.fillStyle = `rgba(255,255,255,${fade.toFixed(3)})`;
      c.fill();
    }
    if (beamToTables > 0) {
      c.lineWidth = 1.1;
      c.strokeStyle = `rgba(255,255,255,${(0.8 * fade).toFixed(3)})`;
      m.tableCenters.forEach((q, j) => {
        const e = project(q[0], q[1], 0),
          kk = io(clamp(beamToTables * 1.6 - (j / m.tableCenters.length) * 0.6));
        if (kk <= 0) return;
        c.beginPath();
        c.moveTo(f0[0], f0[1]);
        c.lineTo(lerp(f0[0], e[0], kk), lerp(f0[1], e[1], kk));
        c.stroke();
        if (kk >= 1) {
          const r = m.tableRects[j];
          quad(r[0], r[1], r[2], r[3], 0);
          c.fillStyle = `rgba(255,255,255,${(0.22 * fade).toFixed(3)})`;
          c.fill();
          c.stroke();
        }
      });
    }
    c.restore();
    if (!reducedMotion && beamToModule > 0) {
      c.save();
      c.fillStyle = '#fff';
      c.shadowColor = '#fff';
      c.shadowBlur = 12;
      for (let j = 0; j < 4; j++) {
        const ph = (now / 1500 + j / 4) % 1,
          tq = m.tableCenters[j % Math.max(1, m.tableCenters.length)];
        let x, y;
        if (ph < 0.34) {
          const k = (ph / 0.34) * beamToModule;
          x = lerp(a[0], b[0], k);
          y = lerp(a[1], b[1], k);
        } else if (ph < 0.5) {
          if (beamToData <= 0) continue;
          const k = ((ph - 0.34) / 0.16) * beamToData;
          x = lerp(b[0], f0[0], k);
          y = lerp(b[1], f0[1], k);
        } else {
          if (!tq || beamToTables <= 0) continue;
          const e = project(tq[0], tq[1], 0),
            k = ((ph - 0.5) / 0.5) * beamToTables;
          x = lerp(f0[0], e[0], k);
          y = lerp(f0[1], e[1], k);
        }
        c.globalAlpha = fade;
        c.beginPath();
        c.arc(x, y, 2.4, 0, 7);
        c.fill();
      }
      c.restore();
    }
  }
  if (focus?.hover) {
    const m = focus.module,
      q = project(m.centerX, m.centerY - TILE_HEIGHT / 2, focus.api ? apiDepth : moduleDepth),
      txt = focus.api ? apiInfo(m) : moduleInfo(m);
    drawTag(c, q[0], q[1], txt);
  }
  // a table under the pointer: lit, with a line up to every module that uses it
  if (hit?.kind === 'table') {
    const i = hit.index,
      r = zoomedNodeRect(i),
      users = tableUsers[i],
      ct = [r[0] + r[2] / 2, r[1] + r[3] / 2],
      e = project(ct[0], ct[1], 0);
    c.save();
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.lineWidth = 1.3;
    c.shadowColor = 'rgba(255,255,255,.8)';
    c.shadowBlur = 10;
    quad(r[0], r[1], r[2], r[3], 0);
    c.fillStyle = 'rgba(255,255,255,.3)';
    c.fill();
    c.stroke();
    c.setLineDash([3, 4]);
    c.lineWidth = 1;
    c.beginPath();
    for (const n of users) {
      const m = moduleByName[n],
        b = project(m.centerX, m.centerY, moduleDepth);
      c.moveTo(e[0], e[1]);
      c.lineTo(b[0], b[1]);
    }
    c.stroke();
    c.setLineDash([]);
    for (const n of users) {
      const m = moduleByName[n];
      quad(m.centerX - TILE_WIDTH / 2, m.centerY - TILE_HEIGHT / 2, TILE_WIDTH, TILE_HEIGHT, moduleDepth);
      c.stroke();
    }
    c.restore();
    const txt = tableInfo(i);
    drawTag(c, e[0], e[1], txt);
  }
  // matching, and the four modules that call it
  if (matchingProgress > 0) {
    const a = project(moduleByName.matching.centerX, moduleByName.matching.centerY, moduleDepth);
    c.save();
    c.setLineDash([4, 5]);
    c.lineWidth = 1.3;
    c.strokeStyle = `rgba(255,255,255,${(0.95 * matchingProgress * visible).toFixed(3)})`;
    c.shadowColor = 'rgba(255,255,255,.7)';
    c.shadowBlur = 8;
    c.beginPath();
    for (const n of schema.usedBy) {
      const m = moduleByName[n],
        b = project(m.centerX, m.centerY, moduleDepth);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
    }
    c.stroke();
    c.restore();
  }
  // the interface plugs into the API
  if (interfaceProgress > 0) {
    c.lineWidth = 1;
    c.strokeStyle = `rgba(255,255,255,${(0.4 * interfaceProgress * visible).toFixed(3)})`;
    c.beginPath();
    for (const [x, y, n] of interfaceConnections) {
      const m = moduleByName[n],
        a = project(x, y, interfaceDepth),
        b = project(m.centerX, m.centerY, apiDepth);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
    }
    c.stroke();
  }
}
