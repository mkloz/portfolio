/**
 * Sheets: pictures drawn as cloth in WebGL. Each picture is a finely divided sheet whose middle runs ahead of its
 * edges along the way it moves, with a wave travelling down its trailing half; the folds are lit, so the bend
 * reads as a surface and not a warp. A sheet at rest is drawn flat and matches the picture the page shows.
 */

const GRID = 28;

const VERTEX = `#version 300 es
precision highp float;
in vec2 aUv;
uniform vec4 uRect;
uniform vec2 uView;
uniform vec4 uCloth;
uniform vec4 uLift;
out vec2 vUv;
out vec3 vNormal;
const float PI = 3.14159265;

// A point of the sheet around its centre, in CSS pixels, y down; z comes towards the viewer.
vec3 drape(vec2 p) {
  vec3 q = vec3((p.x - 0.5) * uRect.z, (p.y - 0.5) * uRect.w, 0.0);
  float amount = uCloth.z;
  if (amount > 0.0001) {
    vec2 flow = uCloth.xy;
    vec2 side = vec2(-flow.y, flow.x);
    float length_ = max(dot(abs(flow), uRect.zw), 1.0);
    float width_ = max(dot(abs(side), uRect.zw), 1.0);
    float along = clamp(dot(q.xy, flow) / length_ + 0.5, 0.0, 1.0);
    float across = dot(q.xy, side) / width_;
    float belly = cos(across * PI);
    float sail = belly * (0.3 + 0.7 * sin(along * PI));
    float tail = 1.0 - smoothstep(0.05, 0.85, along);
    float wave = sin(along * 2.0 * PI - uCloth.w + across * 1.3) * tail * belly;
    q.xy += flow * amount * length_ * (sail * 0.2 + wave * 0.035);
    q.z += amount * length_ * (sail * 0.38 + wave * 0.09);
  }
  // A lifted sheet: a soft dome under the pointer, for the pictures that answer it.
  if (uLift.x > 0.0001) {
    vec2 d = (p - uLift.yz) * vec2(uRect.z / max(uRect.w, 1.0), 1.0);
    q.z += uLift.x * uRect.w * 0.12 * exp(-dot(d, d) * 4.0);
  }
  return q;
}

void main() {
  vUv = aUv;
  vec3 q = drape(aUv);
  vec3 dx = drape(aUv + vec2(0.002, 0.0)) - q;
  vec3 dy = drape(aUv + vec2(0.0, 0.002)) - q;
  vNormal = normalize(cross(dx, dy));
  // A gentle perspective, so the part that comes forward also grows.
  float near = 1400.0 / (1400.0 - q.z);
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
  float open = 1.0 - smoothstep(uOpen.x - 0.004, uOpen.x, reach);
  if (uOpen.x >= 1.0) open = 1.0;
  // Rounded corners, radius uOpen.z in pixels.
  vec2 pixel = vUv * uRect.zw;
  vec2 corner = max(abs(pixel - uRect.zw * 0.5) - (uRect.zw * 0.5 - uOpen.z), 0.0);
  float round_ = 1.0 - smoothstep(uOpen.z - 0.75, uOpen.z + 0.25, length(corner));
  if (uOpen.z <= 0.0) round_ = 1.0;

  vec2 uv = uCrop.xy + vUv * uCrop.zw;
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

  // Light from the upper left: flat stays as it was, folds turn towards or away from it.
  vec3 light = normalize(vec3(-0.35, -0.45, 1.0));
  float flat_ = light.z;
  float diffuse = max(dot(normalize(vNormal), light), 0.0);
  float shade = (0.3 + 0.7 * diffuse) / (0.3 + 0.7 * flat_);
  vec3 halfway = normalize(light + vec3(0.0, 0.0, 1.0));
  float sheen = pow(max(dot(normalize(vNormal), halfway), 0.0), 28.0) - pow(halfway.z, 28.0);
  rgb = rgb * shade + sheen * 0.05;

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
  /** The way it moves (unit vector), how much it bends (0..1), and where the wave is. */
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
  /** A dome under the pointer: height 0..1 and its place on the sheet, 0..1 across and down. */
  readonly lift?: number;
  readonly liftAt?: readonly [number, number];
  readonly saturate?: number;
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
  'uLift',
  'uTexture',
  'uCrop',
  'uBack',
  'uLook',
  'uOpen',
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

  // One grid, drawn as triangles, shared by every sheet.
  const points: number[] = [];
  for (let y = 0; y <= GRID; y++) for (let x = 0; x <= GRID; x++) points.push(x / GRID, y / GRID);
  const indices: number[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const i = y * (GRID + 1) + x;
      indices.push(i, i + 1, i + GRID + 1, i + 1, i + GRID + 2, i + GRID + 1);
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
        gl.uniform4f(uniforms.uLift, sheet.lift ?? 0, sheet.liftAt?.[0] ?? 0.5, sheet.liftAt?.[1] ?? 0.5, 0);
        gl.uniform4f(uniforms.uCrop, ...sheet.crop);
        gl.uniform4f(uniforms.uBack, ...(sheet.back ?? ([0, 0, 0, 0] as const)));
        gl.uniform4f(uniforms.uLook, sheet.tone, sheet.pictureOpacity ?? 1, sheet.outline ?? 0, sheet.saturate ?? 0);
        gl.uniform4f(uniforms.uOpen, sheet.open ?? 1, sheet.openDown ? 1 : 0, sheet.radius ?? 0, 0);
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
