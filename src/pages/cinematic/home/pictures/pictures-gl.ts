/**
 * Draws the projects' pictures, with WebGL: they float round the name, and then hang in the list of projects. Each is
 * one flat card with round corners, hung in space. Its light is gathered along a line, and every point of the line gives
 * its own colour of the spectrum: where the picture is still and near they fall together and make it up whole, and the
 * farther or the faster it is, the more they come apart, as white light does in a prism. The part of a card that is
 * turned away comes apart more. The one pointed at has a sheet of clear glass on it, which spreads from where it was
 * touched. It is drawn on the card itself, so it turns and drifts with it.
 *
 * One context serves both sides of the name: the cards before it are drawn first and copied to a plain canvas that
 * lies over the letters, and then the cards behind it are drawn on the canvas that lies under them.
 */

import { createProgram } from '@/lib/cinematic/gl';
import type { Point } from '@/lib/cinematic/types';

import { CENTRE, EYE, nearness, type Place } from './place';

const VERTEX = `
uniform vec3 uMiddle;
uniform vec3 uAcross;
uniform vec3 uDown;
uniform vec2 uHalf;
// room round the card for it to be soft in
uniform float uRoom;
// from the stage to the canvas: scale, then the eye's own place
uniform vec4 uView;
out vec2 vAt;
out float vBehind;
void main() {
  vAt = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0) * (uHalf + uRoom);
  vec3 place = uMiddle + uAcross * vAt.x + uDown * vAt.y;
  vBehind = uMiddle.z - place.z;
  float w = max(0.02, 1.0 - place.z / ${EYE}.0);
  gl_Position = vec4(place.xy * uView.xy + uView.zw * w, 0.0, w);
}`;

/** In the part of a card that lies this much deeper than its middle the light comes twice as far apart. */
const DEEPER = 46;
const MOST_APART = 1.9;
/** How far in from its edge the glass on a card bends, in the card's own units, and how much. */
const GLASS_DEPTH = 34;
const GLASS_BENDS = 14;

const FRAGMENT = `
in vec2 vAt;
in float vBehind;
uniform sampler2D uPicture;
uniform vec2 uHalf;
// the part of the picture that fills the card, from its top, and which part that is across, 0 to 1
uniform vec2 uFit;
uniform float uFocus;
uniform float uCorner;
// how far a wave down the card pushes it sideways, where the wave is, and how tight
uniform vec3 uWave;
uniform vec2 uSmear;
uniform float uBlur;
// the size of a pixel, and of a texel, on the card
uniform float uPixel;
uniform float uTexel;
uniform int uSamples;
uniform float uColour;
// how far the colours part: 0 is a plain blur
uniform float uPrism;
uniform float uLight;
uniform float uShown;
// where the glass spreads from, on the card, and how far it has come
uniform vec3 uGlass;
out vec4 outColor;
// A colour of the spectrum, red to violet; the weights over 0 to 1 add up to white.
vec3 spectrum(float w) {
  vec3 d = (vec3(w) - vec3(0.15, 0.5, 0.85)) / vec3(0.2, 0.19, 0.2);
  return exp(-d * d);
}
void main() {
  // The glass bends the picture more and more toward its edge, which shows what lies farther in. Its corners are as
  // round as it is deep, so that it bends round them in one sweep (glass.ts).
  vec2 rim = max(abs(vAt) - uHalf + ${GLASS_DEPTH}.0, 0.0);
  float deep = min(length(rim) / ${GLASS_DEPTH}.0, 1.0);
  float glass = 1.0 - smoothstep(uGlass.z * 0.6, max(uGlass.z, 1e-3), distance(vAt, uGlass.xy));
  vec2 bent = rim * sign(vAt) * deep / ${GLASS_DEPTH}.0 * ${GLASS_BENDS}.0 * glass;
  float apart = clamp(1.0 + vBehind / ${DEEPER}.0, 0.06, ${MOST_APART});
  vec2 smear = uSmear * apart;
  float blur = uBlur * apart;
  float stride = length(smear) / float(uSamples);
  float soft = max(blur * 1.5, stride * 0.7);
  float level = log2(max(1.0, max(uPixel, max(blur * 0.8, stride * 0.9)) / uTexel));
  float edge = max(uPixel * 0.75, soft);
  vec3 light = vec3(0.0);
  vec3 cover = vec3(0.0);
  vec3 whole = vec3(0.0);
  for (int i = 0; i < uSamples; i++) {
    float w = (float(i) + 0.5) / float(uSamples);
    // Along the line for the colours, and a little round it for the blur.
    float spin = float(i) * 2.39996;
    vec2 at = vAt + smear * (w - 0.5) + vec2(cos(spin), sin(spin)) * blur * sqrt(fract(w * 7.0 + 0.3));
    at.x -= uWave.x * sin(uWave.y + at.y * uWave.z);
    vec2 past = abs(at) - uHalf + uCorner;
    float beyond = length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - uCorner;
    float inside = smoothstep(edge, -edge, beyond);
    vec2 uv = (at - bent) / uHalf * 0.5 + 0.5;
    vec3 colour = textureLod(uPicture, vec2(uv.x * uFit.x + uFocus * (1.0 - uFit.x), uv.y * uFit.y), level).rgb;
    colour = mix(vec3(dot(colour, vec3(0.2126, 0.7152, 0.0722))), colour, uColour);
    // Light adds up as light, not as the numbers a screen is given for it.
    vec3 weight = mix(vec3(0.6), spectrum(w), uPrism);
    light += weight * colour * colour * inside;
    cover += weight * inside;
    whole += weight;
  }
  vec3 shown = sqrt(light / whole) * uLight;
  cover = sqrt(cover / whole);
  // The edge of the glass, a little lighter all the way round.
  vec2 near = abs(vAt) - uHalf + uCorner;
  float within = uCorner - length(max(near, 0.0)) - min(max(near.x, near.y), 0.0);
  float lit = 0.2 * (1.0 - smoothstep(0.0, 1.6, within)) + 0.15 * exp(-max(within, 0.0) / 4.0);
  // Each colour covers what is behind it only where it falls itself; the widest of them stands for the three.
  outColor = vec4(shown + (cover - shown) * lit * glass, max(cover.r, max(cover.g, cover.b))) * uShown;
}`;

interface CardsView {
  /** The canvas in pixels, and where the stage lies on it. */
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
  /** How many points of the line the light is gathered from, each with a colour of its own. */
  readonly samples: number;
}

export interface DrawnCard {
  /** Its picture in public/project-media, without the size and the ending. */
  readonly picture: string;
  readonly place: Place;
  readonly smear: Point;
  /** How much of its own colours it has: 0 is black and white. */
  readonly colour: number;
  readonly light: number;
  /** Where the glass on it spreads from, from the card's middle, and how much of the card it covers, 0 to 1. */
  readonly touch: Point;
  readonly glass: number;
  /** How far its colours part where it is drawn out, 0 to 1; at 0 it is only blurred. */
  readonly prism?: number;
  /** Which part of it a card that is narrower shows, across from 0 to 1. */
  readonly focus?: number;
  /** How round its corners are, as a share of its width. */
  readonly corner?: number;
  /** The wave that runs down it: how far it pushes, in stage units, and where it is, in waves. */
  readonly wave?: { readonly push: number; readonly run: number };
}

export interface CardsRenderer {
  /** Under the letters, and over them. */
  readonly behind: HTMLCanvasElement;
  readonly before: HTMLCanvasElement;
  /** Whether the shaders are ready; asking does not make the browser wait for them. */
  ready(): boolean;
  has(picture: string): boolean;
  setPicture(name: string, picture: ImageBitmap): void;
  /** Cards from the far one to the near one. */
  draw(view: CardsView, behind: readonly DrawnCard[], before: readonly DrawnCard[]): void;
  dispose(): void;
}

export const CORNER = 11 / 280;
/** The colours of the cards round the name part this far. */
export const PRISM = 0.72;
/** Half a wave goes down a card at once, and a little more. */
const WAVES = 0.62;
/** Hardly drawn out or soft at all, a card needs its light from one point only: the colours all fall there. */
const WHOLE = 0.5;

/** A renderer on canvases of its own, or null where WebGL 2 is not available. */
export function createCards(onLost: () => void): CardsRenderer | null {
  const behindCanvas = document.createElement('canvas');
  const beforeCanvas = document.createElement('canvas');
  const context = behindCanvas.getContext('webgl2', { antialias: false, depth: false });
  const over = beforeCanvas.getContext('2d');
  if (!context || !over) return null;
  const gl = context;
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic');

  const program = createProgram(gl, VERTEX, FRAGMENT);
  const { at } = program;
  const pictures = new Map<string, { texture: WebGLTexture; width: number; ratio: number }>();
  const corners = gl.createVertexArray();
  let broken = false;
  /** What is on the canvas over the letters, to be wiped. */
  let copied: readonly [number, number, number, number] | null = null;

  const lost = (event: Event) => {
    event.preventDefault();
    broken = true;
    onLost();
  };
  behindCanvas.addEventListener('webglcontextlost', lost);

  /** Draws one card; returns how far from its middle it may reach, in stage units. */
  const drawCard = (view: CardsView, { picture: name, place, ...card }: DrawnCard) => {
    const { smear, colour, light, touch, glass, corner = CORNER, wave, prism = PRISM, focus = 0.5 } = card;
    const picture = pictures.get(name);
    if (!picture) return 0;
    const near = nearness(place.z);
    const { across, down } = place;
    // The line its light is gathered along, from the stage into the card's own plane.
    const turned = across[0] * down[1] - across[1] * down[0];
    const side = (Math.abs(turned) < 0.2 ? 0.2 : Math.abs(turned)) * (turned < 0 ? -1 : 1) * near;
    const smearX = (smear.x * down[1] - smear.y * down[0]) / side;
    const smearY = (smear.y * across[0] - smear.x * across[1]) / side;
    const pixel = 1 / (view.scale * near);
    const blur = place.blur / near;
    const push = (wave?.push ?? 0) / near;
    const room = (Math.hypot(smearX, smearY) / 2 + blur * 2.6) * MOST_APART + pixel * 2 + Math.abs(push);
    const width = place.width / near;
    const height = place.height / near;
    const fit = height / width / picture.ratio;
    const soft = Math.hypot(smear.x, smear.y);
    gl.bindTexture(gl.TEXTURE_2D, picture.texture);
    gl.uniform3f(at('uMiddle'), (place.x - CENTRE.x) / near, (place.y - CENTRE.y) / near, place.z);
    gl.uniform3f(at('uAcross'), ...across);
    gl.uniform3f(at('uDown'), ...down);
    gl.uniform2f(at('uHalf'), width / 2, height / 2);
    gl.uniform2f(at('uFit'), Math.min(1, 1 / fit), Math.min(1, fit));
    gl.uniform1f(at('uFocus'), focus);
    gl.uniform3f(at('uWave'), push, (wave?.run ?? 0) * 2 * Math.PI, (WAVES * 2 * Math.PI) / height);
    gl.uniform1f(at('uRoom'), room);
    gl.uniform1f(at('uCorner'), corner * width);
    gl.uniform2f(at('uSmear'), smearX, smearY);
    gl.uniform1f(at('uBlur'), blur);
    gl.uniform1f(at('uPixel'), pixel);
    gl.uniform1f(at('uTexel'), (width * Math.max(1, fit)) / picture.width);
    gl.uniform1i(
      at('uSamples'),
      soft < WHOLE && place.blur < WHOLE / 2 ? 1 : soft < 9 ? Math.min(12, view.samples) : view.samples
    );
    gl.uniform1f(at('uColour'), colour);
    gl.uniform1f(at('uPrism'), prism);
    gl.uniform1f(at('uLight'), light);
    gl.uniform1f(at('uShown'), place.shown);
    const [touchX, touchY] = [touch.x / near, touch.y / near];
    const reach = Math.hypot(width / 2 + Math.abs(touchX), height / 2 + Math.abs(touchY));
    gl.uniform3f(at('uGlass'), touchX, touchY, (glass * reach) / 0.6);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return (Math.hypot(place.width, place.height) / 2 + room * near) * 1.3;
  };

  return {
    behind: behindCanvas,
    before: beforeCanvas,
    ready() {
      if (broken) return false;
      try {
        return program.ready();
      } catch {
        broken = true;
        onLost();
        return false;
      }
    },
    has: (name) => pictures.has(name),
    setPicture(name, picture) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      pictures.set(name, { texture, width: picture.width, ratio: picture.height / picture.width });
    },
    draw(view, behind, before) {
      const { width, height, scale, offsetX, offsetY } = view;
      for (const canvas of [behindCanvas, beforeCanvas]) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      program.begin();
      gl.bindVertexArray(corners);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(at('uPicture'), 0);
      gl.uniform4f(
        at('uView'),
        (2 * scale) / width,
        (-2 * scale) / height,
        (2 * (offsetX + CENTRE.x * scale)) / width - 1,
        1 - (2 * (offsetY + CENTRE.y * scale)) / height
      );

      if (copied) over.clearRect(...copied);
      copied = null;
      if (before.length > 0) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        let [left, top, right, bottom] = [width, height, 0, 0];
        for (const card of before) {
          const reach = drawCard(view, card) * scale;
          const x = offsetX + card.place.x * scale;
          const y = offsetY + card.place.y * scale;
          left = Math.min(left, x - reach);
          right = Math.max(right, x + reach);
          top = Math.min(top, y - reach);
          bottom = Math.max(bottom, y + reach);
        }
        left = Math.max(0, Math.floor(left));
        top = Math.max(0, Math.floor(top));
        const box = [left, top, Math.min(width, Math.ceil(right)) - left, Math.min(height, Math.ceil(bottom)) - top];
        if (box[2] > 0 && box[3] > 0) {
          copied = [box[0], box[1], box[2], box[3]];
          over.drawImage(behindCanvas, ...copied, ...copied);
        }
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const card of behind) drawCard(view, card);
    },
    dispose() {
      behindCanvas.removeEventListener('webglcontextlost', lost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      behindCanvas.remove();
      beforeCanvas.remove();
    }
  };
}
