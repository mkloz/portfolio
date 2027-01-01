/**
 * What stands in the dark: the space behind the film's sections, drawn with WebGL. It draws four kinds of things, all of
 * them in the same light: dust, sheets of paper (a table, a picture, a dot, a shadow), blocks with round corners (the
 * boards and the keys of the build, and the requests that go through them), and a ring of words.
 */

import { createProgram, type Program } from '@/lib/cinematic/gl';

import {
  type Batch,
  BLOCKS_MOST,
  type Light,
  type Matrix,
  PICTURE,
  PICTURE_SIDE,
  PICTURES_MOST,
  type Pile,
  type PileKind,
  SHADOW,
  SHEETS_MOST,
  TABLE
} from './pile';

const SHEET_VERTEX = `
layout(location = 0) in vec2 aAt;
layout(location = 1) in vec3 iMiddle;
layout(location = 2) in vec3 iAcross;
layout(location = 3) in vec3 iDown;
layout(location = 4) in vec4 iBox;
layout(location = 5) in vec4 iLook;
layout(location = 6) in vec4 iMore;
uniform mat4 uView;
out vec2 vAt;
out float vShade;
flat out vec4 vBox;
flat out vec4 vLook;
flat out vec4 vMore;
void main() {
  // Room round it for a soft edge.
  vec2 at = aAt * (iBox.xy + iBox.w * 1.6 + 1.0) / iBox.xy;
  vec3 up = normalize(cross(iAcross, iDown));
  float curl = iLook.w;
  // A sheet of paper lifts at two opposite corners more than at the others.
  float along = at.x * 0.86 + at.y * 0.5;
  vec3 place = iMiddle + iAcross * at.x + iDown * at.y + up * curl * (along * along - 0.4);
  vShade = 1.0 - along * curl / max(iBox.x, 1.0) * 0.9;
  // A table that turns in the air is lighter as it faces the light, and as it was when it lies flat.
  if (int(iLook.z + 0.5) == ${TABLE}) vShade *= max(0.3, 0.24 + dot(up, vec3(-0.42, -0.5, 0.76)));
  vAt = at * iBox.xy;
  vBox = iBox;
  vLook = iLook;
  vMore = iMore;
  gl_Position = uView * vec4(place, 1.0);
}`;

const SHEET_FRAGMENT = `
in vec2 vAt;
in float vShade;
flat in vec4 vBox;
flat in vec4 vLook;
flat in vec4 vMore;
uniform highp sampler2DArray uPictures;
uniform sampler2D uTables;
uniform vec2 uGrid;
uniform float uFine;
out vec4 outColor;
float box(vec2 at, vec2 middle, vec2 size, float corner) {
  vec2 past = abs(at - middle) - size + corner;
  return length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - corner;
}
float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
void main() {
  float soft = vBox.w;
  float edge = box(vAt, vec2(0.0), vBox.xy, vBox.z);
  float pixel = max(fwidth(vAt.x), fwidth(vAt.y));
  int kind = int(vLook.z + 0.5);
  if (kind == ${SHADOW}) {
    float dark = 1.0 - smoothstep(-soft, soft, edge);
    outColor = vec4(0.0, 0.0, 0.0, dark * dark * vLook.y);
    return;
  }
  float width = max(pixel * 0.7, soft);
  float inside = 1.0 - smoothstep(-width, width, edge);
  vec3 colour = vec3(vLook.x);
  if (kind == ${TABLE}) {
    // The table as it is read, made small: a header with its name and how many fields it has, and a line for each row,
    // the field on the left and its type on the right. In the schema's own units, a quarter of the sheet's.
    float scale = 4.0 / vMore.w;
    vec2 at = (vAt + vBox.xy) * scale;
    vec2 size = vBox.xy * 2.0 * scale;
    float blur = max(pixel, soft) * scale;
    float lit = vMore.x;
    float head = 1.0 - smoothstep(-blur, blur, at.y - 28.0);
    vec2 cell = vec2(mod(vMore.y, uGrid.x), floor(vMore.y / uGrid.x));
    float level = log2(max(1.0, blur * uFine)) - 0.6;
    float name = head * textureLod(uTables, (cell + clamp(vec2(at.x / size.x, at.y / 28.0), 0.004, 0.996)) / uGrid, level).a;
    float row = floor((at.y - 31.0) / 18.0);
    float seed = vMore.y * 7.0 + row;
    float line = row * 18.0 + 40.0;
    float wide = 17.0 + 26.0 * hash(seed);
    float type = 11.0 + 18.0 * hash(seed + 0.37);
    float there = step(0.0, row) * step(row, vMore.z - 1.0) / (1.0 + blur * 0.05);
    float field = there * (1.0 - smoothstep(-blur, blur, box(at, vec2(12.0 + wide, line), vec2(wide, 3.0), 3.0)));
    float kinds = there * (1.0 - smoothstep(-blur, blur, box(at, vec2(size.x - 12.0 - type, line), vec2(type, 2.6), 2.6)));
    float base = vLook.x;
    float body = base * mix(1.16, 0.84, clamp(at.y / size.y, 0.0, 1.0));
    float dark = mix(body, base * 1.62 + 0.012, head);
    dark = mix(dark, min(base * 3.9, base + 0.4), field);
    dark = mix(dark, min(base * 2.3, base + 0.2), kinds);
    dark = mix(dark, min(base * 8.2, base + 0.72), name);
    float light = mix(1.0, 0.9, head);
    light = mix(light, 0.2, field);
    light = mix(light, 0.62, kinds);
    light = mix(light, 0.0, name);
    // Its upper edge catches the light.
    float line_ = max(pixel, soft * 0.6);
    float rim = smoothstep(-3.0 * line_, -line_, edge) * (1.0 - smoothstep(0.0, vBox.z + 2.0 * line_, vAt.y + vBox.y));
    colour = vec3(mix(dark + rim * (0.05 + base * 0.9), light, lit));
  } else if (kind == ${PICTURE}) {
    float level = log2(max(1.0, max(pixel, soft * 0.9) * 256.0 / vBox.x));
    vec2 at = vAt / vBox.xy * 0.5 + 0.5;
    colour = textureLod(uPictures, vec3(at, vMore.y), level).rgb;
    // Going by quickly, its red runs ahead and its blue comes after.
    if (vMore.w > 0.0) {
      float apart = vMore.w * 0.024;
      colour.r = textureLod(uPictures, vec3(at.x, at.y - apart, vMore.y), level).r;
      colour.b = textureLod(uPictures, vec3(at.x, at.y + apart, vMore.y), level).b;
    }
    colour = mix(vec3(dot(colour, vec3(0.2126, 0.7152, 0.0722))), colour, vMore.z) * vLook.x;
  }
  float alpha = inside * vLook.y;
  outColor = vec4(colour * clamp(vShade, 0.55, 1.35) * alpha, alpha);
}`;

const BLOCK_VERTEX = `
// corner, the way out from it, how far in from the edge, how high up, and whether the edge or the top faces the light
layout(location = 0) in vec4 aCorner;
layout(location = 1) in vec3 aRing;
layout(location = 2) in vec4 iPlace;
layout(location = 3) in vec4 iBox;
layout(location = 4) in vec4 iLook;
layout(location = 5) in vec4 iMore;
uniform mat4 uView;
out vec3 vNormal;
out vec2 vAt;
out float vHigh;
flat out vec4 vBox;
flat out vec4 vLook;
flat out vec4 vMore;
void main() {
  float corner = iBox.z;
  vec2 at = aCorner.xy * (iBox.xy - corner) + aCorner.zw * (corner - aRing.x * iBox.w);
  float z = aRing.y < 0.5 ? 0.0 : aRing.x > 0.5 ? iPlace.w : iPlace.w - iBox.w;
  vNormal = aRing.z > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(aCorner.zw, 0.0);
  vAt = at;
  vHigh = z / max(iPlace.w, 0.001);
  vBox = iBox;
  vLook = iLook;
  vMore = iMore;
  gl_Position = uView * vec4(iPlace.xy + at, iPlace.z + z, 1.0);
}`;

const BLOCK_FRAGMENT = `
in vec3 vNormal;
in vec2 vAt;
in float vHigh;
flat in vec4 vBox;
flat in vec4 vLook;
flat in vec4 vMore;
uniform sampler2D uNames;
uniform vec2 uCells;
uniform vec3 uLight;
out vec4 outColor;
void main() {
  vec3 normal = normalize(vNormal);
  float facing = max(dot(normal, uLight), 0.0);
  float tone = vLook.x * (0.42 + 0.76 * facing) * mix(0.55, 1.0, vHigh);
  // Its face is a little lighter toward the light.
  tone *= 1.0 + 0.1 * normal.z * (-vAt.x / vBox.x - vAt.y / vBox.y);
  // The edge of a dark board catches the light.
  tone += (1.0 - abs(normal.z * 2.0 - 1.0)) * 0.12;
  float label = vLook.z;
  if (label > -0.5 && normal.z > 0.9) {
    vec2 cell = vec2(mod(label, uCells.x), floor(label / uCells.x));
    float print = texture(uNames, (cell + clamp(vAt / vBox.xy * 0.5 + 0.5, 0.01, 0.99)) / uCells).a;
    tone = mix(tone, vLook.w, print * vMore.x);
  }
  outColor = vec4(vec3(tone) * vLook.y, vLook.y);
}`;

const DUST_COUNT = 190;
const DUST_VERTEX = `
uniform vec2 uSize;
uniform float uPixel;
uniform float uTime;
uniform float uTravel;
uniform vec2 uLook;
uniform vec3 uPointer;
uniform float uSpecks;
out float vAlpha;
out vec2 vRound;
vec4 chance(float n) {
  return fract(sin(vec4(n, n + 0.31, n + 0.57, n + 0.83) * vec4(127.1, 311.7, 74.7, 269.5)) * 43758.5453);
}
void main() {
  vec4 own = chance(float(gl_VertexID) + 1.0);
  vec4 more = chance(float(gl_VertexID) * 1.7 + 9.0);
  // One in nine is nearer than what is looked at; the rest go back into the dark.
  float deep = more.x < 0.11 ? mix(0.42, 0.72, more.y) : mix(1.0, 3.4, pow(more.y, 0.8));
  // The specks are all far off, fine and even.
  bool speck = gl_VertexID >= ${DUST_COUNT};
  if (speck) deep = mix(1.7, 3.4, more.y);
  vec2 way = vec2(sin(uTime * 0.11 * (0.6 + own.z) + own.w * 6.28) * 0.012, uTime * mix(0.0045, 0.011, own.z));
  vec2 at = fract(own.xy + (way + vec2(0.0, -uTravel)) / deep) * 2.0 - 1.0;
  at = at * 1.12 + uLook / deep;
  at.y = -at.y;
  // It gives way to the pointer as to a hand moved through it.
  vec2 off = (at - uPointer.xy) * uSize * 0.5;
  float near = length(off) / (150.0 * uPixel);
  at += off / uSize * 2.0 * uPointer.z * 0.34 * exp(-near * near) / deep;
  float size = mix(0.75, 1.75, own.w * own.w) * uPixel / mix(deep, 1.0, 0.35);
  float blur = abs(1.0 / deep - 0.8) * 5.2 * uPixel;
  blur *= deep < 1.0 ? 1.0 : 0.16;
  float whole = size + blur;
  vAlpha = min(0.85, 1.25 * size * size / (whole * whole) + (deep < 1.0 ? 0.12 : 0.0)) * mix(1.0, 0.34, smoothstep(1.0, 3.4, deep));
  if (speck) vAlpha *= uSpecks;
  vRound = vec2(size, blur);
  gl_PointSize = 2.0 * whole + 2.0;
  gl_Position = vec4(at, 0.0, 1.0);
}`;

const DUST_FRAGMENT = `
in float vAlpha;
in vec2 vRound;
uniform float uShown;
out vec4 outColor;
void main() {
  float whole = vRound.x + vRound.y;
  float at = length(gl_PointCoord * 2.0 - 1.0) * (whole + 1.0);
  float alpha = (1.0 - smoothstep(vRound.x - vRound.y * 0.7 - 0.6, whole + 0.6, at)) * vAlpha * uShown;
  outColor = vec4(alpha);
}`;

/** Round the viewer, a ring of words: far behind what is looked at, and nearer to the sides. */
const RING_STEPS = 96;
const RING_VERTEX = `
uniform mat4 uView;
uniform vec4 uRing;
out vec2 vUv;
out float vSide;
void main() {
  float across = float(gl_VertexID >> 1) / ${RING_STEPS}.0;
  float angle = (across - 0.5) * 3.3;
  vec3 place = vec3(sin(angle) * uRing.x, (float(gl_VertexID & 1) - 0.5) * uRing.y, uRing.z - cos(angle) * uRing.x);
  vUv = vec2(angle / 6.28318 + uRing.w, float(gl_VertexID & 1));
  vSide = abs(angle);
  gl_Position = uView * vec4(place, 1.0);
}`;
const RING_FRAGMENT = `
in vec2 vUv;
in float vSide;
uniform sampler2D uWords;
uniform float uTone;
uniform float uShown;
out vec4 outColor;
void main() {
  // In focus behind the middle, and softer as it comes round toward the viewer.
  float level = smoothstep(0.45, 1.3, vSide) * 4.2;
  float word = textureLod(uWords, vec2(fract(vUv.x), vUv.y), level).a;
  float alpha = word * uShown * (1.0 - smoothstep(1.15, 1.6, vSide));
  outColor = vec4(vec3(uTone) * alpha, alpha);
}`;

/** The round corners of a block, in this many steps each. */
const CORNER_STEPS = 7;
/** Across and down a sheet, so that it can bend. */
const BENDS = [12, 6] as const;

function blockMesh() {
  const round: [number, number, number, number][] = [];
  for (const [i, [sx, sy]] of (
    [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1]
    ] as const
  ).entries())
    for (let k = 0; k <= CORNER_STEPS; k++) {
      const angle = ((i + k / CORNER_STEPS) * Math.PI) / 2;
      round.push([sx, sy, Math.cos(angle), Math.sin(angle)]);
    }
  // From the foot to the middle of the top: in from the edge, high or low, and facing out or up.
  const rings = [
    [0, 0, 0],
    [0, 1, 0],
    [1, 1, 1]
  ] as const;
  const vertices = rings.flatMap((ring) => round.flatMap((corner) => [...corner, ...ring]));
  const n = round.length;
  const indices: number[] = [];
  for (let r = 0; r < rings.length - 1; r++)
    for (let k = 0; k < n; k++) {
      const [a, b] = [r * n + k, r * n + ((k + 1) % n)];
      indices.push(a, b, a + n, b, b + n, a + n);
    }
  const top = (rings.length - 1) * n;
  for (let k = 1; k < n - 1; k++) indices.push(top, top + k, top + k + 1);
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

function sheetMesh() {
  const [across, down] = BENDS;
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= down; j++)
    for (let i = 0; i <= across; i++) {
      vertices.push((2 * i) / across - 1, (2 * j) / down - 1);
      if (i === across || j === down) continue;
      const at = j * (across + 1) + i;
      indices.push(at, at + 1, at + across + 1, at + 1, at + across + 2, at + across + 1);
    }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

interface Dust {
  readonly time: number;
  /** How far the film has gone by, and where the viewer has moved, in halves of the window. */
  readonly travel: number;
  readonly look: readonly [number, number];
  /** Where the pointer is, -1 to 1, and how much it moves the dust. */
  readonly pointer: readonly [number, number, number];
  readonly shown: number;
}

/** Frames without a block, after which the room to draw them in is given back. */
const IDLE_FRAMES = 240;

/**
 * Blocks are solid: they hide what is behind them, and their edges have to be smoothed. That takes a depth and four
 * samples for each pixel of the window, over 100 MB on a dense screen, and most frames have no block. Everything else
 * is soft at its edges by itself. So a frame that has blocks is drawn in a room of its own and copied to the canvas.
 */
function createSolidRoom(gl: WebGL2RenderingContext) {
  const most = gl.getParameter(gl.MAX_SAMPLES);
  let room: { frame: WebGLFramebuffer; colour: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null;
  let size = '';
  let idle = 0;
  const parts = [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT];
  return {
    /** From here on it is drawn in there. */
    enter(width: number, height: number, samples: number) {
      idle = 0;
      if (!room) {
        room = { frame: gl.createFramebuffer(), colour: gl.createRenderbuffer(), depth: gl.createRenderbuffer() };
        size = '';
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, room.frame);
      const next = `${width} ${height} ${samples}`;
      if (size === next) return;
      size = next;
      for (const [buffer, format, part] of [
        [room.colour, gl.RGBA8, gl.COLOR_ATTACHMENT0],
        [room.depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]
      ] as const) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(samples, most), format, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, part, gl.RENDERBUFFER, buffer);
      }
    },
    /** It is made before it is needed, in a frame that has the time; otherwise only what is there is kept. */
    ahead(width: number, height: number, samples: number, time: boolean) {
      idle = 0;
      if (!time || (room && size === `${width} ${height} ${samples}`)) return;
      this.enter(width, height, samples);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    /** What was drawn in there goes to the canvas. */
    leave(width: number, height: number) {
      if (!room) return;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, parts);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    /** A frame went by without it. */
    skip() {
      if (!room || ++idle < IDLE_FRAMES) return;
      gl.deleteFramebuffer(room.frame);
      gl.deleteRenderbuffer(room.colour);
      gl.deleteRenderbuffer(room.depth);
      room = null;
    }
  };
}

interface Scene {
  readonly width: number;
  readonly height: number;
  /** The canvas's pixels to one of the stage's units. */
  readonly pixel: number;
  /** How many samples smooth the edge of a block. */
  readonly samples: number;
  /** Blocks are to come before long; and whether this frame has the time to make room for them. */
  readonly soon?: boolean;
  readonly time: boolean;
  readonly dust: Dust;
  /** The things of the scene, and how they are seen. */
  readonly pile: Pile;
}

export interface Space {
  readonly canvas: HTMLCanvasElement;
  /** Whether the shaders are ready. */
  ready(): boolean;
  /** Draws a little of each kind where nobody sees it. The first time takes the graphics card much longer than all the
   * others, and would fall in the middle of a movement. */
  rehearse(): void;
  /** The headers of the tables, in a grid of so many cells, each so many pixels to one of the schema's units. */
  setTables(tables: HTMLCanvasElement, grid: readonly [number, number], fine: number): void;
  /** The names printed on the blocks, in a grid of so many cells. */
  setNames(names: HTMLCanvasElement, cells: readonly [number, number]): void;
  setWords(words: HTMLCanvasElement): void;
  /** A picture of that size. It can be shown once its smaller copies are made too, which is done for all at once. */
  setPicture(index: number, picture: ImageBitmap): void;
  finishPictures(): void;
  draw(scene: Scene): void;
  dispose(): void;
}

export function createSpace(onLost: () => void): Space | null {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!context) return null;
  const gl = context;
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
  const programs = {
    sheets: createProgram(gl, SHEET_VERTEX, SHEET_FRAGMENT),
    blocks: createProgram(gl, BLOCK_VERTEX, BLOCK_FRAGMENT),
    dust: createProgram(gl, DUST_VERTEX, DUST_FRAGMENT),
    ring: createProgram(gl, RING_VERTEX, RING_FRAGMENT)
  };
  const solid = createSolidRoom(gl);
  let broken = false;
  const lost = (event: Event) => {
    event.preventDefault();
    broken = true;
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);

  const nothing = gl.createVertexArray();
  /** A mesh, drawn once for each instance of a batch whose numbers go to the attributes after the mesh's own. */
  const model = (
    mesh: { vertices: Float32Array; indices: Uint16Array },
    own: readonly number[],
    each: readonly number[],
    most: number
  ) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    const stride = own.reduce((sum, size) => sum + size, 0) * 4;
    own.reduce((offset, size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset);
      return offset + size * 4;
    }, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    const buffer = gl.createBuffer();
    const size = each.reduce((sum, part) => sum + part, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, size * most * 4, gl.DYNAMIC_DRAW);
    each.forEach((_, i) => {
      gl.enableVertexAttribArray(own.length + i);
      gl.vertexAttribDivisor(own.length + i, 1);
    });
    return {
      fill({ data, count }: Batch) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * size);
      },
      draw(from: number, to: number) {
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        each.reduce(
          (offset, part, i) => {
            gl.vertexAttribPointer(own.length + i, part, gl.FLOAT, false, size * 4, offset);
            return offset + part * 4;
          },
          from * size * 4
        );
        gl.drawElementsInstanced(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0, to - from);
      }
    };
  };
  const models = {
    sheets: model(sheetMesh(), [2], [3, 3, 3, 4, 4, 4], SHEETS_MOST),
    blocks: model(blockMesh(), [4, 3], [4, 4, 4, 4], BLOCKS_MOST)
  };

  const texture = (unit: number, target: GLenum) => {
    const made = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, made);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (sharper)
      gl.texParameterf(
        target,
        sharper.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8, gl.getParameter(sharper.MAX_TEXTURE_MAX_ANISOTROPY_EXT))
      );
    return made;
  };
  const blank = new Uint8Array(4);
  const NAMES = 0;
  const WORDS = 1;
  const PICTURES = 2;
  const TABLES = 3;
  for (const unit of [TABLES, NAMES, WORDS]) {
    texture(unit, gl.TEXTURE_2D);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  texture(PICTURES, gl.TEXTURE_2D_ARRAY);
  let stored = false;
  let cells: readonly [number, number] = [1, 1];
  let headers: { grid: readonly [number, number]; fine: number } = { grid: [1, 1], fine: 1 };

  const store = () => {
    if (stored) return;
    stored = true;
    const levels = Math.log2(PICTURE_SIDE) + 1;
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, PICTURE_SIDE, PICTURE_SIDE, PICTURES_MOST);
  };

  const print = (unit: number, source: HTMLCanvasElement) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  const paint = (kind: PileKind, view: Matrix, light: Light) => {
    const program: Program = programs[kind];
    program.begin();
    gl.uniformMatrix4fv(program.at('uView'), false, view);
    if (kind === 'sheets') {
      gl.uniform1i(program.at('uPictures'), PICTURES);
      gl.uniform1i(program.at('uTables'), TABLES);
      gl.uniform2f(program.at('uGrid'), ...headers.grid);
      gl.uniform1f(program.at('uFine'), headers.fine);
    }
    if (kind === 'blocks') {
      gl.uniform1i(program.at('uNames'), NAMES);
      gl.uniform2f(program.at('uCells'), ...cells);
      gl.uniform3f(program.at('uLight'), ...light);
    }
    // Blocks are solid and hide what is behind them; the rest is laid over what is there.
    gl.depthMask(kind === 'blocks');
  };

  return {
    canvas,
    ready: () => !broken && Object.values(programs).every((program) => program.ready()),
    setTables(tables, grid, fine) {
      headers = { grid, fine };
      print(TABLES, tables);
    },
    setNames(names, grid) {
      cells = grid;
      print(NAMES, names);
    },
    setWords: (words) => print(WORDS, words),
    setPicture(index, picture) {
      gl.activeTexture(gl.TEXTURE0 + PICTURES);
      store();
      gl.texSubImage3D(
        gl.TEXTURE_2D_ARRAY,
        0,
        0,
        0,
        index,
        PICTURE_SIDE,
        PICTURE_SIDE,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        picture
      );
    },
    finishPictures() {
      gl.activeTexture(gl.TEXTURE0 + PICTURES);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    },
    rehearse() {
      // The room for the pictures is only truly made, and emptied, once something goes into it.
      gl.activeTexture(gl.TEXTURE0 + PICTURES);
      store();
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, blank);
      const flat = new Float32Array(16);
      for (const inRoom of [false, true]) {
        if (inRoom) solid.enter(4, 4, 4);
        gl.viewport(0, 0, 4, 4);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthFunc(gl.LEQUAL);
        for (const program of [programs.ring, programs.dust]) {
          gl.disable(gl.DEPTH_TEST);
          program.begin();
          gl.bindVertexArray(nothing);
          gl.drawArrays(program === programs.dust ? gl.POINTS : gl.TRIANGLE_STRIP, 0, 4);
        }
        if (inRoom) gl.enable(gl.DEPTH_TEST);
        for (const kind of ['sheets', 'blocks'] as const) {
          paint(kind, flat, [0, 0, 1]);
          models[kind].draw(0, 1);
        }
        gl.bindVertexArray(null);
      }
      solid.leave(4, 4);
    },
    draw(scene) {
      const { width, height, pixel, dust, pile } = scene;
      const { ring, specks } = pile;
      const blocks = pile.blocks.count > 0;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      if (blocks) solid.enter(width, height, scene.samples);
      else if (scene.soon) solid.ahead(width, height, scene.samples, scene.time);
      else solid.skip();
      gl.viewport(0, 0, width, height);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);

      if (ring && ring.shown > 0.003) {
        const { at, begin } = programs.ring;
        begin();
        gl.bindVertexArray(nothing);
        gl.uniformMatrix4fv(at('uView'), false, ring.view);
        gl.uniform4f(at('uRing'), ring.radius, ring.height, ring.z, ring.turn);
        gl.uniform1i(at('uWords'), WORDS);
        gl.uniform1f(at('uTone'), ring.tone);
        gl.uniform1f(at('uShown'), ring.shown);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 2 * RING_STEPS + 2);
      }
      if (dust.shown > 0.003) {
        const { at, begin } = programs.dust;
        begin();
        gl.bindVertexArray(nothing);
        gl.uniform2f(at('uSize'), width, height);
        gl.uniform1f(at('uPixel'), pixel);
        gl.uniform1f(at('uTime'), dust.time);
        gl.uniform1f(at('uTravel'), dust.travel);
        gl.uniform2f(at('uLook'), ...dust.look);
        gl.uniform3f(at('uPointer'), ...dust.pointer);
        gl.uniform1f(at('uShown'), dust.shown);
        gl.uniform1f(at('uSpecks'), specks.shown);
        gl.drawArrays(gl.POINTS, 0, DUST_COUNT + (specks.shown > 0 ? specks.count : 0));
      }
      if (!pile.runs.length) return;
      if (blocks) gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      for (const kind of ['sheets', 'blocks'] as const) if (pile[kind].count) models[kind].fill(pile[kind]);
      // What is solid comes first, the nearest before the ones behind it: of all that lies under it nothing is worked
      // out then. The order is kept for the rest, which is laid over what is there.
      const solids = pile.runs.filter((run) => run.solid).reverse();
      for (const { kind, view, light, from, to } of [...solids, ...pile.runs.filter((run) => !run.solid)]) {
        paint(kind, view, light);
        models[kind].draw(from, to);
      }
      gl.bindVertexArray(null);
      if (blocks) solid.leave(width, height);
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    }
  };
}
