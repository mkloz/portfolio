/**
 * Sheets: pictures drawn as cloth in WebGL, after the loader on surya-aditya.com. A card that slides out bows
 * sideways along its height; a card in flight billows forward along its path like a sail, its middle ahead of its
 * edges, with a ripple running along its trailing half. Both are lit from the upper left, so the bend reads as a
 * surface and not a warp. A sheet at rest is drawn flat and matches the picture the page shows.
 */

const COLUMNS = 24;
const ROWS = 32;

const VERTEX = `#version 300 es
precision highp float;
in vec2 aUv;
uniform vec4 uRect;
uniform vec2 uView;
uniform vec4 uCloth;
uniform vec3 uReveal;
uniform vec4 uLift;
uniform float uDepth;
out vec2 vUv;
out vec3 vNormal;
const float PI = 3.14159265;

// A point of the sheet around its centre, in CSS pixels, y down; z comes towards the viewer and only lights it.
vec3 sheet(vec2 p) {
  vec3 rest = vec3((p.x - 0.5) * uRect.z, (p.y - 0.5) * uRect.w, 0.0);
  // Sliding out: the middle of its height runs ahead, sideways.
  float bend = uReveal.y * sin(p.y * PI);
  rest.x += uReveal.z * bend * uRect.z * 0.14;
  rest.z = bend * uRect.z * 0.06;
  // In flight: a billow forward along the path, widest in the middle, and a ripple along the trailing half.
  if (uCloth.z >= 0.0001) {
    vec2 flow = uCloth.xy;
    vec2 crossFlow = vec2(-flow.y, flow.x);
    float span = max(dot(abs(flow), uRect.zw), 0.001);
    float crossSpan = max(dot(abs(crossFlow), uRect.zw), 0.001);
    float along = clamp(dot(rest.xy, flow) / span + 0.5, 0.0, 1.0);
    float across = dot(rest.xy, crossFlow) / crossSpan;
    float widthWave = cos(across * PI);
    float billow = widthWave * (0.35 + 0.65 * sin(along * PI));
    float trailing = 1.0 - smoothstep(0.1, 0.9, along);
    float ripple = sin(along * 2.0 * PI - uCloth.w + across * 1.2) * trailing * widthWave;
    rest.xy += flow * uCloth.z * uRect.z * (billow * 0.13 + ripple * 0.022);
    rest.z += uCloth.z * uRect.z * (billow * 0.28 + ripple * 0.07);
  }
  // A lifted sheet: a soft dome under the pointer, for the pictures that answer it.
  if (uLift.x > 0.0001) {
    vec2 d = (p - uLift.yz) * vec2(uRect.z / max(uRect.w, 1.0), 1.0);
    rest.z += uLift.x * uRect.w * 0.12 * exp(-dot(d, d) * 4.0);
  }
  return rest;
}

void main() {
  vUv = aUv;
  vNormal = vec3(0.0, 0.0, 1.0);
  vec3 q = sheet(aUv);
  if (max(max(uReveal.y, uCloth.z), uLift.x) >= 0.0001) {
    vec3 dx = sheet(aUv + vec2(0.001, 0.0)) - q;
    vec3 dy = sheet(aUv + vec2(0.0, 0.001)) - q;
    vNormal = normalize(cross(dx, dy));
  }
  // Flat on the page; a lifted picture alone gets a gentle perspective, so the part that comes forward grows.
  float near = uDepth > 0.0 ? uDepth / (uDepth - q.z) : 1.0;
  vec2 pixel = uRect.xy + uRect.zw * 0.5 + q.xy * near;
  gl_Position = vec4(pixel.x / uView.x * 2.0 - 1.0, 1.0 - pixel.y / uView.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vNormal;
uniform sampler2D uTexture;
uniform vec4 uCrop;
uniform vec4 uRect;
uniform vec4 uBack;
uniform vec4 uLook;
uniform vec4 uOpen;
uniform vec4 uCloth;
uniform vec3 uReveal;
uniform vec4 uLift;
uniform float uMedia;
uniform float uOpacity;
out vec4 outColor;

vec3 reelTone(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 0.64);
  c = (c - 0.5) * 1.08 + 0.5;
  c *= 0.94;
  vec3 sepia = vec3(dot(c, vec3(0.393, 0.769, 0.189)), dot(c, vec3(0.349, 0.686, 0.168)), dot(c, vec3(0.272, 0.534, 0.131)));
  return mix(c, sepia, 0.1);
}

void main() {
  // The card opens from its middle, across or down.
  float reach = abs((uOpen.y < 0.5 ? vUv.x : vUv.y) - 0.5) * 2.0;
  float feather = max(fwidth(reach), 0.003);
  float open = 1.0 - smoothstep(uOpen.x - feather, uOpen.x + feather, reach);
  if (uOpen.x >= 1.0) open = 1.0;
  if (uOpen.x <= 0.0) open = 0.0;
  // Rounded corners, radius uOpen.z in pixels.
  vec2 pixel = vUv * uRect.zw;
  // Keep the distance signed inside the sheet. Clamping it to zero made the entire
  // picture translucent when the animated radius fell below the antialiasing width.
  vec2 corner = abs(pixel - uRect.zw * 0.5) - (uRect.zw * 0.5 - uOpen.z);
  float distanceToEdge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - uOpen.z;
  float round_ = 1.0 - smoothstep(-0.75, 0.25, distanceToEdge);
  if (uOpen.z <= 0.0) round_ = 1.0;

  // The picture sits a little closer while the card slides out, and settles to its own crop.
  vec2 uv = uCrop.xy + ((vUv - 0.5) / uMedia + 0.5) * uCrop.zw;
  vec4 picture = vec4(0.0);
  if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) picture = texture(uTexture, uv);
  vec3 c = picture.a > 0.0 ? picture.rgb / picture.a : vec3(0.0);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 grey = vec3((l - 0.5) * 1.04 + 0.5);
  // uLook: x tone (0 grey, 1 the reel's colour, 2 untouched), y picture opacity, z outline, w saturation boost.
  vec3 toned = uLook.x < 0.5 ? grey : uLook.x < 1.5 ? reelTone(c) : c;
  toned = mix(toned, c, uLook.w);
  float shown = picture.a * uLook.y;
  vec3 rgb = mix(uBack.rgb, toned, shown);
  float alpha = max(uBack.a, shown);
  float edge = min(min(pixel.x, uRect.z - pixel.x), min(pixel.y, uRect.w - pixel.y));
  rgb = mix(rgb, vec3(1.0), 0.11 * uLook.z * (1.0 - step(1.0, edge)));

  // Light from the upper left: a flat sheet stays as it was, folds turn towards or away from it, with a sheen.
  vec3 normal = normalize(vNormal);
  vec3 light = normalize(vec3(-0.25, -0.35, 1.0));
  vec3 halfway = normalize(light + vec3(0.0, 0.0, 1.0));
  float diffuse = max(dot(normal, light), 0.0);
  float sheen = pow(max(dot(normal, halfway), 0.0), 24.0) - pow(halfway.z, 24.0);
  float shade = (0.32 + 0.68 * diffuse) / (0.32 + 0.68 * light.z) + sheen * (uReveal.y * 0.12 + uCloth.z * 0.04 + uLift.x * 0.05);
  rgb *= shade;

  float a = alpha * open * round_ * uOpacity;
  outColor = vec4(rgb * a, a);
}`;

export interface Sheet {
  /** The picture; it is uploaded the first time it is drawn complete. */
  readonly image: HTMLImageElement;
  /** Top left and size in CSS pixels of the canvas. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Where the sheet's corners fall in the picture: offset and size in the picture's own 0..1. */
  readonly crop: readonly [number, number, number, number];
  /** In flight: the way it moves (unit vector, y down), how much it billows (0..1), and the ripple's angle. */
  readonly flow: readonly [number, number];
  readonly bend: number;
  readonly phase: number;
  readonly opacity: number;
  /** 0 grey, 1 the reel's muted colour, 2 untouched. */
  readonly tone: 0 | 1 | 2;
  readonly pictureOpacity?: number;
  /** Behind the picture: colour 0..1 and its opacity. */
  readonly back?: readonly [number, number, number, number];
  readonly outline?: number;
  /** Opening from the middle: share open, and whether across (0) or down (1). */
  readonly open?: number;
  readonly openDown?: boolean;
  readonly radius?: number;
  /** Sliding out: how far its height bows (0..1), and which way (-1 left, 1 right). */
  readonly curve?: number;
  readonly direction?: number;
  /** How much closer the picture sits inside the card: 1 is its own crop. */
  readonly media?: number;
  /** A dome under the pointer: height 0..1 and its place on the sheet, 0..1 across and down. */
  readonly lift?: number;
  readonly liftAt?: readonly [number, number];
  readonly saturate?: number;
  /** Viewing distance in CSS pixels for a perspective; flat when left out. */
  readonly depth?: number;
}

export interface SheetRenderer {
  readonly canvas: HTMLCanvasElement;
  /** Whether this picture can be drawn now, uploading it if it has just arrived. */
  ready(image: HTMLImageElement): boolean;
  draw(sheets: readonly Sheet[], width: number, height: number): void;
  dispose(): void;
}

const UNIFORMS = [
  'uRect',
  'uView',
  'uCloth',
  'uReveal',
  'uLift',
  'uDepth',
  'uTexture',
  'uCrop',
  'uBack',
  'uLook',
  'uOpen',
  'uMedia',
  'uOpacity'
] as const;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** A renderer on a new canvas, or null where WebGL 2 is not available. */
export function createSheetRenderer(): SheetRenderer | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true, alpha: true });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  // One grid, 24 by 32 cells, drawn as triangles and shared by every sheet.
  const points: number[] = [];
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLUMNS; x++) points.push(x / COLUMNS, y / ROWS);
  const indices: number[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      const i = y * (COLUMNS + 1) + x;
      indices.push(i, i + 1, i + COLUMNS + 1, i + 1, i + COLUMNS + 2, i + COLUMNS + 1);
    }
  }
  const vao = gl.createVertexArray();
  const pointBuffer = gl.createBuffer();
  const indexBuffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, 'aUv');
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  const textures = new Map<HTMLImageElement, { texture: WebGLTexture; src: string }>();
  let pixelRatio = 1;

  const ready = (image: HTMLImageElement) => {
    const known = textures.get(image);
    if (known && known.src === image.currentSrc) return true;
    if (!image.complete || !image.naturalWidth) return false;
    const texture = known?.texture ?? gl.createTexture();
    if (!texture) return false;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    textures.set(image, { texture, src: image.currentSrc });
    return true;
  };

  return {
    canvas,
    ready,
    draw(sheets, width, height) {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(width * ratio));
      const h = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== w || canvas.height !== h || pixelRatio !== ratio) {
        canvas.width = w;
        canvas.height = h;
        pixelRatio = ratio;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!sheets.length) return;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(uniforms.uView, width, height);
      gl.uniform1i(uniforms.uTexture, 0);
      gl.activeTexture(gl.TEXTURE0);
      for (const sheet of sheets) {
        const texture = textures.get(sheet.image)?.texture;
        if (!texture || sheet.opacity <= 0) continue;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform4f(uniforms.uRect, sheet.x, sheet.y, sheet.width, sheet.height);
        gl.uniform4f(uniforms.uCloth, sheet.flow[0], sheet.flow[1], sheet.bend, sheet.phase);
        gl.uniform3f(uniforms.uReveal, 0, sheet.curve ?? 0, sheet.direction ?? 0);
        gl.uniform4f(uniforms.uLift, sheet.lift ?? 0, sheet.liftAt?.[0] ?? 0.5, sheet.liftAt?.[1] ?? 0.5, 0);
        gl.uniform1f(uniforms.uDepth, sheet.depth ?? 0);
        gl.uniform4f(uniforms.uCrop, ...sheet.crop);
        gl.uniform4f(uniforms.uBack, ...(sheet.back ?? ([0, 0, 0, 0] as const)));
        gl.uniform4f(uniforms.uLook, sheet.tone, sheet.pictureOpacity ?? 1, sheet.outline ?? 0, sheet.saturate ?? 0);
        gl.uniform4f(uniforms.uOpen, sheet.open ?? 1, sheet.openDown ? 1 : 0, sheet.radius ?? 0, 0);
        gl.uniform1f(uniforms.uMedia, sheet.media ?? 1);
        gl.uniform1f(uniforms.uOpacity, sheet.opacity);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      for (const { texture } of textures.values()) gl.deleteTexture(texture);
      textures.clear();
      gl.deleteBuffer(pointBuffer);
      gl.deleteBuffer(indexBuffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    }
  };
}

/** How far round the ripple turns over a whole flight: five eighths of a turn. */
const RIPPLE_TURN = 3.9269908;

/**
 * A card's cloth on a flight from one place to another, as the reference times it: it billows in and out once
 * (sin² of the flight), lies flat over the last fifth of the eased path, and billows less on a short hop than on a
 * trip of its own height or more. The ripple's angle runs with the flight.
 */
export function flightCloth(
  progress: number,
  eased: number,
  dx: number,
  dy: number,
  height: number
): { flow: [number, number]; bend: number; phase: number } {
  const distance = Math.hypot(dx, dy);
  if (distance <= 0.001 || progress <= 0 || progress >= 1)
    return { flow: [0, 1], bend: 0, phase: progress * RIPPLE_TURN };
  const settle = Math.min(1, Math.max(0, (eased - 0.8) / 0.2));
  const bend =
    Math.sin(Math.PI * progress) ** 2 * (1 - settle * settle * (3 - 2 * settle)) * Math.min(1, distance / height);
  return { flow: [dx / distance, dy / distance], bend, phase: progress * RIPPLE_TURN };
}

/** Follows a picture's motion and turns it into a bend: direction, amount and the wave's place. */
export interface Drape {
  flow: [number, number];
  bend: number;
  phase: number;
  at: { x: number; y: number; now: number } | null;
}

export const createDrape = (): Drape => ({ flow: [0, 1], bend: 0, phase: 0, at: null });

/**
 * Moves the drape on to a picture now centred at x, y and `size` pixels across its motion. The bend rises with
 * speed and eases back without swinging past flat, so a picture that stops is flat when it lands.
 */
export function stepDrape(drape: Drape, x: number, y: number, size: number, now: number, still = false) {
  const previous = drape.at;
  drape.at = { x, y, now };
  if (!previous) return drape;
  const seconds = Math.min(0.05, Math.max(0, (now - previous.now) / 1000));
  if (seconds <= 0) return drape;
  const vx = (x - previous.x) / seconds;
  const vy = (y - previous.y) / seconds;
  const speed = Math.hypot(vx, vy) / Math.max(1, size);
  if (speed > 0.05) {
    const keep = Math.exp(-seconds * 10);
    const fx = drape.flow[0] * keep + (vx / Math.hypot(vx, vy)) * (1 - keep);
    const fy = drape.flow[1] * keep + (vy / Math.hypot(vx, vy)) * (1 - keep);
    const length = Math.hypot(fx, fy) || 1;
    drape.flow = [fx / length, fy / length];
  }
  const target = still ? 0 : Math.min(1, speed / 2.5);
  const rate = target > drape.bend ? 14 : 7;
  drape.bend += (target - drape.bend) * (1 - Math.exp(-seconds * rate));
  if (drape.bend < 0.002 && target === 0) drape.bend = 0;
  drape.phase += seconds * (4 + 8 * drape.bend);
  return drape;
}
