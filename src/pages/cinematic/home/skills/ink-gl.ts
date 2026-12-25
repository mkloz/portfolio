import { createProgram } from '@/lib/cinematic/gl';

/**
 * Prints the skills with WebGL: the ribbons, the tags on them, their letters, and the letters on their way into the
 * portrait. It takes flat pieces, each over the ones before it, and draws them all at once. As shapes on a plain canvas
 * the browser would work each of them out on the processor, in every frame.
 */

const VERTEX = `
layout(location = 0) in vec2 aAt;
layout(location = 1) in vec4 aPlace;
layout(location = 2) in vec2 aInk;
// from the stage to the canvas: scale, then its middle
uniform vec4 uView;
out vec4 vPlace;
out vec2 vInk;
void main() {
  vPlace = aPlace;
  vInk = aInk;
  gl_Position = vec4(aAt * uView.xy + uView.zw, 0.0, 1.0);
}`;

/** What a piece is, as the shader has it: its last number. */
const LETTER = 0;
const RIBBON = 1;
const TAG = 2;

const FRAGMENT = `
// A letter: where it is in the row of letters. A ribbon or a tag: how far from its middle line, half its height there,
// and how far in from its nearest end, in pixels.
in vec4 vPlace;
// how light it is, and how much of it shows
in vec2 vInk;
uniform sampler2D uLetters;
uniform float uClear;
out vec4 outColor;
void main() {
  // Drawn smaller than it is stored, a letter would be softer than it is on paper.
  float letter = texture(uLetters, vPlace.xy, -0.6).a;
  if (vPlace.w < 0.5) {
    outColor = vec4(vec3(vInk.x), 1.0) * letter * vInk.y;
  } else if (vPlace.w < 1.5) {
    // The dark it keeps clear round itself is part of it.
    float past = abs(vPlace.x) - vPlace.y;
    float face = clamp(0.5 - past, 0.0, 1.0);
    float whole = clamp(0.5 - past + uClear, 0.0, 1.0) * clamp(vPlace.z + 0.5, 0.0, 1.0);
    outColor = vec4(vec3(vInk.x * face), 1.0) * whole * vInk.y;
  } else {
    float past = length(vec2(max(-vPlace.z, 0.0), vPlace.x)) - vPlace.y;
    outColor = vec4(vec3(vInk.x), 1.0) * clamp(0.5 - past, 0.0, 1.0) * vInk.y;
  }
}`;

/** So many pieces go to the graphics card at once, each four corners of so many numbers. */
const MOST = 6000;
const NUMBERS = 8;
const PARTS = [2, 4, 2] as const;

/** One end of a piece of a ribbon or a tag: a place on its middle line, how it lies there, and the numbers of the
 * shader. */
export interface InkEnd {
  x: number;
  y: number;
  angle: number;
  /** Half its height there, and how far in from its nearest end it is; below 0 is past the end. In stage units. */
  half: number;
  within: number;
}

export interface Ink {
  readonly canvas: HTMLCanvasElement;
  /** Whether the shaders are ready; asking does not make the browser wait for them. */
  ready(): boolean;
  /** The letters in one row, white. */
  setLetters(row: HTMLCanvasElement): void;
  /** A new sheet: the canvas's size, and how the stage lies on it. */
  begin(width: number, height: number, fit: { readonly scale: number; readonly x: number; readonly y: number }): void;
  /** A piece of a ribbon, or of a tag on it, between two places. */
  piece(kind: 'ribbon' | 'tag', from: InkEnd, to: InkEnd, tone: number, shown: number): void;
  /** A letter round (x, y), from `left` in the row and so wide there, drawn at `scale`. */
  letter(
    x: number,
    y: number,
    angle: number,
    scale: number,
    left: number,
    width: number,
    tone: number,
    shown: number
  ): void;
  /** What is drawn so far shows only this much. */
  fade(shown: number): void;
  end(): void;
  dispose(): void;
}

/** Null where WebGL 2 is not to be had. The dark that a ribbon keeps clear round itself is `clear` wide, in stage units. */
export function createInk(clear: number, onLost: () => void): Ink | null {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!context) return null;
  const gl = context;
  const program = createProgram(gl, VERTEX, FRAGMENT);
  const { at } = program;
  let broken = false;
  const lost = (event: Event) => {
    event.preventDefault();
    broken = true;
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);

  const numbers = new Float32Array(MOST * 4 * NUMBERS);
  let used = 0;
  let scale = 1;
  let size = [1, 1];
  let middle = [0, 0];
  let row = [1, 1];

  const array = gl.createVertexArray();
  const corners = gl.createBuffer();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  const order = new Uint16Array(MOST * 6);
  for (let i = 0; i < MOST; i++)
    order.set(
      [0, 1, 2, 2, 1, 3].map((corner) => 4 * i + corner),
      6 * i
    );
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  PARTS.reduce((offset, part, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, part, gl.FLOAT, false, NUMBERS * 4, offset);
    return offset + part * 4;
  }, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const put = (x: number, y: number, a: number, b: number, c: number, kind: number, tone: number, shown: number) => {
    numbers[used++] = x;
    numbers[used++] = y;
    numbers[used++] = a;
    numbers[used++] = b;
    numbers[used++] = c;
    numbers[used++] = kind;
    numbers[used++] = tone;
    numbers[used++] = shown;
  };
  const flush = () => {
    if (!used) return;
    gl.bufferData(gl.ARRAY_BUFFER, numbers, gl.STREAM_DRAW, 0, used);
    gl.drawElements(gl.TRIANGLES, (used / (4 * NUMBERS)) * 6, gl.UNSIGNED_SHORT, 0);
    used = 0;
  };
  const room = () => {
    if (used === numbers.length) flush();
  };
  /** Both sides of a ribbon or a tag at one place along it. */
  const sides = ({ x, y, angle, half, within }: InkEnd, kind: number, tone: number, shown: number) => {
    const reach = half + (kind === RIBBON ? clear : 0) + 1 / scale;
    const across = -Math.sin(angle) * reach;
    const down = Math.cos(angle) * reach;
    put(x - across, y - down, -reach * scale, half * scale, within * scale, kind, tone, shown);
    put(x + across, y + down, reach * scale, half * scale, within * scale, kind, tone, shown);
  };

  return {
    canvas,
    ready: () => !broken && program.ready(),
    setLetters(letters) {
      row = [letters.width, letters.height];
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, letters);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    begin(width, height, fit) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      used = 0;
      scale = fit.scale;
      size = [width / 2 / scale, height / 2 / scale];
      middle = [size[0] - fit.x / scale, size[1] - fit.y / scale];
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      program.begin();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4f(at('uView'), 1 / size[0], -1 / size[1], -middle[0] / size[0], middle[1] / size[1]);
      gl.uniform1f(at('uClear'), clear * scale);
    },
    piece(kind, from, to, tone, shown) {
      room();
      const own = kind === 'ribbon' ? RIBBON : TAG;
      sides(from, own, tone, shown);
      sides(to, own, tone, shown);
    },
    letter(x, y, angle, size, left, width, tone, shown) {
      room();
      const cos = Math.cos(angle) * size;
      const sin = Math.sin(angle) * size;
      const [halfW, halfH] = [width / 2, row[1] / 2];
      const [u, v] = [left / row[0], (left + width) / row[0]];
      const [acrossX, acrossY, downX, downY] = [cos * halfW, sin * halfW, -sin * halfH, cos * halfH];
      put(x - acrossX - downX, y - acrossY - downY, u, 0, 0, LETTER, tone, shown);
      put(x + acrossX - downX, y + acrossY - downY, v, 0, 0, LETTER, tone, shown);
      put(x - acrossX + downX, y - acrossY + downY, u, 1, 0, LETTER, tone, shown);
      put(x + acrossX + downX, y + acrossY + downY, v, 1, 0, LETTER, tone, shown);
    },
    fade(shown) {
      flush();
      gl.blendFunc(gl.ZERO, gl.SRC_ALPHA);
      const [w, h] = size;
      for (const [x, y] of [
        [-w, -h],
        [w, -h],
        [-w, h],
        [w, h]
      ])
        put(middle[0] + x, middle[1] + y, 0, 1e4, 1e4, RIBBON, 1, shown);
      flush();
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    },
    end: flush,
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    }
  };
}
