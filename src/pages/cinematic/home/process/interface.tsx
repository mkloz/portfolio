import './interface.css';

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { projectDetails } from '@/data/cinematic/findafew';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeSegment,
  lerp,
  segmentProgress,
  smoothstep
} from '@/lib/cinematic/easing';
import { buildProgress, HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';

import { all, attribute, content, opacity, required, setInert, style } from '../frame-dom';
import type { StackPaint } from './backend';
import { FRONT_EDGE, measureTint, paintTint } from './color-front';
import { REEL_CROP, WINDOW_HEIGHT, WINDOW_WIDTH } from './geometry';
import { Icon } from './icons';
import { InterfaceArtwork } from './interface-art';
import { ARTFIELD_HEIGHT, chipPositions } from './interface-layout';

const URL_HOST = projectDetails.findafew.live.slice('https://'.length);
/** The Live dot's middle in the window: colour spreads from it. */
const LIVE_DOT: Point = { x: 988, y: 18 };
/** The interface is drawn 960 wide and shown at the window's width, under its bar. */
const ART_SCALE = 1.0833;
const BAR_HEIGHT = 36;
const ART_SOURCE: Point = { x: LIVE_DOT.x / ART_SCALE, y: (LIVE_DOT.y - BAR_HEIGHT) / ART_SCALE };
/** Far enough for the front's soft edge to have left the far corner. */
const FRONT_REACH = Math.hypot(ART_SOURCE.x, ARTFIELD_HEIGHT - ART_SOURCE.y) + FRONT_EDGE;
/** The part of the film in which the app is whole and at its own size, so its buttons can be pressed. */
const inHand = (t: number) => (t >= K.btn[1] && t < K.shipIn[0]) || (t >= K.shipOut[1] && t < K.toRow[0]);

function cacheInterface(root: HTMLDivElement) {
  const art = required<HTMLDivElement>(root, '.proc-ui');
  return {
    art,
    bar: required<HTMLDivElement>(root, '.proc-bar'),
    url: required<HTMLSpanElement>(root, '.proc-url span'),
    loaded: required<HTMLElement>(root, '.proc-url i'),
    lock: required<SVGSVGElement>(root, '.proc-url svg'),
    live: required<HTMLDivElement>(root, '.proc-live'),
    dot: required<HTMLElement>(root, '.proc-live .c'),
    cursor: required<HTMLDivElement>(art, '.proc-cur'),
    ripple: required<HTMLDivElement>(art, '.proc-ripple'),
    blanks: all<SVGGeometryElement>(art, '.proc-blanks > *'),
    chips: all<SVGRectElement>(art, '[data-chip]'),
    placeholders: all<HTMLDivElement>(art, '.ph'),
    texts: all<HTMLDivElement>(art, '.tx'),
    fills: all<HTMLDivElement>(art, '[data-fill]'),
    icons: all<HTMLDivElement>(art, '[data-icon]'),
    tints: all<HTMLElement>(art, '.c'),
    buttons: all<HTMLButtonElement>(art, '.btn').map((container) => ({
      container,
      fills: all<HTMLElement>(container, '.bf'),
      title: required<HTMLElement>(container, '.bt')
    }))
  };
}

function measureTextRelationships(dom: ReturnType<typeof cacheInterface>) {
  // Text that ends at its place is moved back by its own width, which its offset does not show.
  const texts = dom.texts.map((node) => ({
    x: node.offsetLeft - (node.style.translate ? node.offsetWidth : 0),
    y: node.offsetTop,
    width: node.offsetWidth
  }));
  const order = texts.map((_, i) => i).sort((a, b) => texts[a].y - texts[b].y || texts[a].x - texts[b].x);
  const ranks: number[] = [];
  order.forEach((i, rank) => {
    ranks[i] = rank / order.length;
  });
  const nearest = (distance: (text: (typeof texts)[number]) => number) => {
    let best = -1;
    let minimum = Infinity;
    texts.forEach((text, i) => {
      const delta = distance(text);
      if (delta < minimum) {
        minimum = delta;
        best = i;
      }
    });
    return best;
  };
  const icons = dom.icons.map((icon) => {
    const x = icon.offsetLeft;
    const y = icon.offsetTop;
    const center = y + icon.offsetHeight / 2;
    const index = nearest((text) => {
      if (Math.abs(text.y + 5 - center) > 9) return Infinity;
      const distance = text.x >= x ? text.x - x : x - (text.x + text.width);
      return distance > -2 && distance < 46 ? distance : Infinity;
    });
    return { x, y, index };
  });
  const placeholders = dom.placeholders.map((node) => {
    const x = node.offsetLeft;
    const y = node.offsetTop;
    return nearest((text) => {
      const dy = Math.abs(text.y - y);
      return dy > 14 ? Infinity : dy + Math.abs(text.x - x) * 0.3;
    });
  });
  const chips = chipPositions.map(([x, width]) =>
    texts.findIndex((text) => Math.abs(text.y - 84) < 4 && text.x >= x && text.x < x + width)
  );
  const tints = dom.tints.map((node) => measureTint(node, dom.art, ART_SOURCE));
  return { ranks, icons, placeholders, chips, tints };
}

interface InterfacePaint {
  readonly stack: StackPaint;
  readonly rowProgress: number;
  /** How much of its colour the app keeps once it is live: all of it, until its row in the reel moves on. */
  readonly color: number;
  readonly selectable: boolean;
  readonly centred: boolean;
}

export interface InterfaceHandle {
  element(): HTMLDivElement | null;
  measure(): void;
  paint(frame: HomeFrame, inputs: InterfacePaint): void;
}

export const Interface = forwardRef<InterfaceHandle, { onSelect?: () => void }>(function Interface({ onSelect }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const canSelect = useRef(false);
  /** Once the visitor has pressed a button, the film's own pointer does not come to press it for them. */
  const pressed = useRef(false);
  const dom = useRef<ReturnType<typeof cacheInterface> | null>(null);
  const layout = useRef<ReturnType<typeof measureTextRelationships> | null>(null);

  useLayoutEffect(() => {
    if (!root.current) return;
    dom.current = cacheInterface(root.current);
    layout.current = measureTextRelationships(dom.current);
    return () => {
      layout.current = null;
      dom.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      element: () => root.current,
      measure() {
        if (dom.current) layout.current = measureTextRelationships(dom.current);
      },
      paint({ t, reducedMotion }, { stack, rowProgress, color, selectable, centred }) {
        const plane = root.current;
        const view = dom.current;
        const measured = layout.current;
        if (!plane || !view || !measured) return;
        opacity(plane, stack.interfaceOpacity);
        canSelect.current = selectable;
        if (selectable) {
          const label = centred ? 'Open' : 'View';
          if (plane.dataset.cursor !== label) plane.dataset.cursor = label;
        } else if (plane.hasAttribute('data-cursor')) plane.removeAttribute('data-cursor');
        style(
          plane,
          'pointerEvents',
          stack.interfaceOpacity > 0.6 && stack.flattened === 1 && (rowProgress < 1 || selectable) ? 'auto' : 'none'
        );
        if (stack.interfaceOpacity <= 0.002) return;
        style(plane, 'transform', 'translateZ(' + stack.interfaceDepth.toFixed(1) + 'px)');
        style(plane, 'borderRadius', lerp(lerp(14, 2, stack.tilted), 0, rowProgress).toFixed(1) + 'px');
        opacity(view.bar, easeSegment(t, K.bar) * (1 - easeSegment(t, [8.06, 8.26])));
        style(view.art, 'transform', 'translateY(' + (-30 * rowProgress).toFixed(1) + 'px) scale(' + ART_SCALE + ')');
        const wire = segmentProgress(t, ...K.wires);
        const wireExit = 1 - segmentProgress(t, 5.7, 5.92);
        // Until its words and pictures come, the screen is made of blank ones: they come down the page one after the other.
        view.blanks.forEach((node, i) => {
          const drawn = easeOutCubic(clamp(wire * 2 - i / view.blanks.length));
          style(node, 'opacity', (drawn * wireExit).toFixed(3));
          style(node, 'transform', drawn < 1 ? `translateY(${(26 * (1 - drawn)).toFixed(1)}px)` : 'none');
        });
        const text = segmentProgress(t, ...K.texts);
        const textProgress = measured.ranks.map((rank) => clamp(text * 1.6 - rank * 0.6));
        view.placeholders.forEach((node, i) => {
          const j = measured.placeholders[i];
          opacity(
            node,
            segmentProgress(wire, 0.3, 0.7) *
              (1 -
                (j >= 0
                  ? segmentProgress(textProgress[j], 0, 0.6)
                  : clamp(text * 1.6 - (i / view.placeholders.length) * 0.6)))
          );
        });
        view.chips.forEach((node, i) => {
          const j = measured.chips[i];
          if (j >= 0)
            attribute(node, 'opacity', (wireExit * (1 - segmentProgress(textProgress[j], 0, 0.45))).toFixed(3));
        });
        view.texts.forEach((node, i) => {
          const q = textProgress[i];
          const entrance = easeOutCubic(q);
          opacity(node, segmentProgress(q, 0, 0.3));
          style(node, 'clipPath', q >= 1 ? 'none' : 'inset(-3px ' + ((1 - entrance) * 100).toFixed(1) + '% -3px -3px)');
        });
        const fills = segmentProgress(t, ...K.fills);
        view.fills.forEach((node, i) => opacity(node, clamp(fills * 1.5 - (i / view.fills.length) * 0.5)));
        const button = segmentProgress(t, ...K.btn);
        const click = segmentProgress(t, ...K.click);
        const press = pressed.current ? 0 : Math.sin(Math.PI * clamp(click * 3));
        const alive = inHand(t);
        view.art.classList.toggle('is-alive', alive);
        view.buttons.forEach(({ container, fills: layers, title }, i) => {
          setInert(container, !alive);
          opacity(container, segmentProgress(wire, 0.6, 1));
          style(container, 'transform', 'scale(' + (1 - 0.08 * (i === 0 ? press : 0)).toFixed(3) + ')');
          layers.forEach((fill) => style(fill, 'transform', 'scaleX(' + easeInOutCubic(button).toFixed(3) + ')'));
          opacity(title, segmentProgress(button, 0.6, 1));
        });
        view.icons.forEach((node, i) => {
          const { x, y, index } = measured.icons[i];
          const q =
            index >= 0
              ? clamp(textProgress[index] * 1.35 + 0.05)
              : x < 30
                ? clamp(text * 1.6 - (y / ARTFIELD_HEIGHT) * 0.6)
                : segmentProgress(button, 0.2, 1);
          opacity(node, segmentProgress(q, 0, 0.5));
          style(node, 'transform', 'scale(' + (0.45 + 0.55 * easeOutCubic(q)).toFixed(3) + ')');
        });
        const cursor = easeSegment(t, K.cursor);
        opacity(
          view.cursor,
          pressed.current
            ? 0
            : segmentProgress(t, K.cursor[0], K.cursor[0] + 0.02) * (1 - segmentProgress(t, 6.1, 6.14))
        );
        style(
          view.cursor,
          'transform',
          'translate(' +
            lerp(700, 512, cursor).toFixed(1) +
            'px,' +
            (lerp(300, 466, cursor) - 60 * Math.sin(Math.PI * cursor)).toFixed(1) +
            'px) scale(' +
            (1 - 0.15 * press).toFixed(3) +
            ')'
        );
        opacity(view.ripple, click > 0 && click < 1 && !pressed.current ? 1 - click : 0);
        style(view.ripple, 'transform', 'scale(' + (1 + click * 0.9).toFixed(3) + ')');
        const typed = Math.round(URL_HOST.length * segmentProgress(t, ...K.url));
        // Until it has an address, the bar says how much of the app there is.
        const built = buildProgress(t);
        content(view.url, typed ? URL_HOST.slice(0, typed) : `${Math.round(100 * built)}%`);
        style(view.loaded, 'transform', `scaleX(${built.toFixed(3)})`);
        opacity(view.loaded, 1 - segmentProgress(t, ...K.url));
        opacity(view.lock, typed ? 1 : 0);
        style(view.lock, 'display', typed ? 'inline' : 'none');
        opacity(view.live, segmentProgress(t, K.live, K.live + 0.05));
        // Live turns the colour on: it starts at the dot and crosses the app as a front.
        const front = reducedMotion ? Number(t >= K.live) : segmentProgress(t, ...K.sweep);
        const reach = FRONT_REACH * smoothstep(front);
        measured.tints.forEach((tint) => paintTint(tint, reach, color));
        opacity(view.dot, segmentProgress(front, 0, 0.12) * color);
      }
    }),
    []
  );

  return (
    <div
      className="plane proc-pUI"
      data-testid="cinematic-reel-image-0"
      ref={root}
      onClick={(event) => {
        if (
          canSelect.current &&
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.shiftKey
        ) {
          onSelect?.();
        }
      }}>
      <div className="proc-bar" aria-hidden="true">
        <div className="proc-url">
          <i />
          <Icon name="lock" size={10} color="#9a9a9a" weight={2.4} />
          <span />
        </div>
        <div className="proc-live">
          <i>
            <i className="c" />
          </i>
          Live
        </div>
      </div>
      <div className="proc-ui">
        <InterfaceArtwork
          onPress={() => {
            pressed.current = true;
          }}
        />
      </div>
      {/* What the reel shows of it: in the middle and still, it gives the pointer's glass its shape. */}
      <i
        data-crop
        style={{
          position: 'absolute',
          pointerEvents: 'none',
          left: REEL_CROP,
          top: 0,
          width: WINDOW_WIDTH - 2 * REEL_CROP,
          height: WINDOW_HEIGHT
        }}
      />
    </div>
  );
});
