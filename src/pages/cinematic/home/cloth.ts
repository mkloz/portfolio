/**
 * Cloth: pictures that bend with their motion. An SVG displacement filter bows a moving picture, its middle
 * leading and its edges lagging, and the caller stretches it along the way it travels; a spring drives both
 * from the speed, so a picture that stops swings back past flat before it settles. The filter is only
 * applied while there is any bend, so a still page pays nothing for it.
 */

import { clamp } from '@/lib/cinematic/easing';

const SVG = 'http://www.w3.org/2000/svg';
const MAP_SIZE = 64;
/** Spring stiffness and damping, per second: a light, slightly under-damped swing. */
const STIFFNESS = 150;
const DAMPING = 13;
const REST = 0.0004;
/** How far past the picture the filter reaches, as a share of its size, so the bowed edges have room. */
const ROOM = 0.25;

export type ClothAxis = 'vertical' | 'horizontal';

export interface Cloth {
  /** The CSS filter value to set on a moving picture: 'none' when it hangs straight. */
  readonly filter: string;
  /** The bend, -1 to 1: positive while the picture moves down or right. */
  readonly amount: number;
  /** Follow `speed`, in the picture's own sizes per second along its axis; returns whether it is still moving. */
  step(speed: number, dt: number, reducedMotion: boolean): boolean;
  /** Takes the filter out of the page. */
  dispose(): void;
}

/**
 * The bow, as a picture over the filter region: red is level (half) in the middle across the motion and falls to
 * nothing at the edges, the same all along it. The other channels are level.
 */
function bowMap(axis: ClothAxis) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = MAP_SIZE;
  const context = canvas.getContext('2d');
  if (!context) return '';
  const image = context.createImageData(MAP_SIZE, MAP_SIZE);
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const step = (axis === 'vertical' ? x : y) / (MAP_SIZE - 1);
      const across = clamp(2 * (-ROOM + (1 + 2 * ROOM) * step) - 1, -1, 1);
      const i = (y * MAP_SIZE + x) * 4;
      image.data[i] = Math.round(255 * (0.5 - 0.5 * across * across));
      image.data[i + 1] = 128;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

function svgElement<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string>) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

/** Adds the filter to `host` (an element that stays mounted) and returns its driver. `bow` is a share of size. */
export function createCloth(host: Element, id: string, axis: ClothAxis, bow: number): Cloth {
  const vertical = axis === 'vertical';
  const region = { x: String(-ROOM), y: String(-ROOM), width: String(1 + 2 * ROOM), height: String(1 + 2 * ROOM) };
  const svg = svgElement('svg', { width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute' });
  const filter = svgElement('filter', {
    id,
    ...region,
    primitiveUnits: 'objectBoundingBox',
    'color-interpolation-filters': 'sRGB'
  });
  const map = svgElement('feImage', { href: bowMap(axis), ...region, preserveAspectRatio: 'none', result: 'map' });
  const bend = svgElement('feDisplacementMap', {
    in: 'SourceGraphic',
    in2: 'map',
    scale: '0',
    xChannelSelector: vertical ? 'G' : 'R',
    yChannelSelector: vertical ? 'R' : 'G'
  });
  filter.append(map, bend);
  svg.append(filter);
  host.append(svg);

  const state = { value: 0, velocity: 0, filter: 'none' };
  return {
    get filter() {
      return state.filter;
    },
    get amount() {
      return state.value;
    },
    step(speed, dt, reducedMotion) {
      if (reducedMotion) {
        state.value = state.velocity = 0;
      } else if (dt > 0) {
        const target = clamp(speed / 3, -1, 1);
        state.velocity += (STIFFNESS * (target - state.value) - DAMPING * state.velocity) * dt;
        state.value += state.velocity * dt;
        if (Math.abs(state.value) < REST && Math.abs(state.velocity) < REST * 10 && Math.abs(target) < REST) {
          state.value = state.velocity = 0;
        }
      }
      // The middle holds; the edges are drawn from behind where they are going, so they trail the motion.
      bend.setAttribute('scale', (-2 * state.value * bow).toFixed(4));
      state.filter = state.value === 0 ? 'none' : `url(#${id})`;
      return state.value !== 0;
    },
    dispose() {
      svg.remove();
    }
  };
}
