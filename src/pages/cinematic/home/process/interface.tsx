import './interface.css';

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { projectDetails } from '@/data/cinematic/findafew';
import { clamp, easeInOutCubic, easeOutCubic, easeSegment, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, Point } from '@/lib/cinematic/types';

import { all, attribute, content, opacity, required, style } from '../frame-dom';
import type { StackPaint } from './backend';
import { WINDOW_HEIGHT, WINDOW_WIDTH } from './geometry';
import { Icon } from './icons';
import { InterfaceArtwork } from './interface-art';
import { ARTFIELD_HEIGHT, chipPositions } from './interface-layout';

const URL_HOST = projectDetails.findafew.live.slice('https://'.length);
const COLOR_SWATCH = { button: [64, 141, 121], logo: [26, 156, 134], streets: [233, 167, 34] };
const rgb = (mono: number, color: readonly number[], phase: number) =>
  'rgb(' + color.map((value) => Math.round(lerp(mono, value, phase))).join(',') + ')';

function cacheInterface(root: HTMLDivElement) {
  const art = required<HTMLDivElement>(root, '.proc-ui');
  return {
    art,
    bar: required<HTMLDivElement>(root, '.proc-bar'),
    url: required<HTMLSpanElement>(root, '.proc-url span'),
    lock: required<SVGSVGElement>(root, '.proc-url svg'),
    live: required<HTMLDivElement>(root, '.proc-live'),
    outline: required<SVGRectElement>(root, '.proc-ui-outline rect'),
    sweep: required<HTMLDivElement>(root, '.proc-sweep'),
    glare: required<HTMLDivElement>(root, '.proc-glare'),
    vignette: required<HTMLDivElement>(root, '.vig'),
    logo: required<HTMLDivElement>(root, '.proc-ui-mark'),
    cursor: required<HTMLDivElement>(art, '.proc-cur'),
    ripple: required<HTMLDivElement>(art, '.proc-ripple'),
    wires: all<SVGGeometryElement>(art, '.proc-wires > *'),
    chips: all<SVGRectElement>(art, '[data-chip]'),
    placeholders: all<HTMLDivElement>(art, '.ph'),
    texts: all<HTMLDivElement>(art, '.tx'),
    fills: all<HTMLDivElement>(art, '[data-fill]'),
    icons: all<HTMLDivElement>(art, '[data-icon]'),
    tints: all<HTMLImageElement>(art, 'img.c'),
    buttons: all<HTMLDivElement>(art, '.btn').map((container) => ({
      container,
      fill: required<HTMLDivElement>(container, '.bf'),
      title: required<HTMLDivElement>(container, '.bt')
    }))
  };
}

function measureTextRelationships(dom: ReturnType<typeof cacheInterface>) {
  const texts = dom.texts.map((node) => ({ x: node.offsetLeft, y: node.offsetTop, width: node.offsetWidth }));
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
  return { ranks, icons, placeholders, chips };
}

export interface InterfacePaint {
  readonly stack: StackPaint;
  readonly rowProgress: number;
  readonly color: number;
  readonly glare: Point | null;
  readonly shipFlash: number;
  readonly selectable: boolean;
  readonly centred: boolean;
}

export interface InterfaceHandle {
  element(): HTMLDivElement | null;
  measure(): void;
  paint(frame: HomeFrame<unknown>, inputs: InterfacePaint): void;
}

export const Interface = forwardRef<InterfaceHandle, { onSelect?: () => void }>(function Interface({ onSelect }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const canSelect = useRef(false);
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
      paint({ t }, { stack, rowProgress, color, glare, shipFlash, selectable, centred }) {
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
        style(plane, 'backgroundColor', 'rgba(5,5,5,' + lerp(0.35, 1, segmentProgress(t, 4.92, 5.1)).toFixed(3) + ')');
        style(plane, 'borderColor', 'rgba(255,255,255,' + (0.11 * segmentProgress(t, 5, 5.2)).toFixed(3) + ')');
        style(plane, 'borderRadius', lerp(lerp(14, 2, stack.tilted), 0, rowProgress).toFixed(1) + 'px');
        style(
          plane,
          'boxShadow',
          shipFlash > 0
            ? 'inset 0 1px 0 rgba(255,255,255,.07),0 0 ' +
                (6 * shipFlash).toFixed(2) +
                'px rgba(255,255,255,' +
                (0.85 * shipFlash).toFixed(3) +
                '),0 0 ' +
                (140 * shipFlash).toFixed(1) +
                'px rgba(255,255,255,' +
                (0.35 * shipFlash).toFixed(3) +
                ')'
            : ''
        );
        attribute(
          view.outline,
          'stroke-dashoffset',
          (1 - easeInOutCubic(segmentProgress(t, K.uiDrop[0] + 0.04, K.uiDrop[1] + 0.04))).toFixed(3)
        );
        attribute(view.outline, 'opacity', (1 - segmentProgress(t, 5.1, 5.3)).toFixed(3));
        opacity(view.bar, easeSegment(t, K.bar) * (1 - easeSegment(t, [8.06, 8.26])));
        style(view.art, 'transform', 'translateY(' + (-30 * rowProgress).toFixed(1) + 'px) scale(1.0833)');
        const wire = segmentProgress(t, ...K.wires);
        const wireExit = 1 - segmentProgress(t, 5.7, 5.92);
        view.wires.forEach((element, i) => {
          attribute(
            element,
            'stroke-dashoffset',
            (1 - easeInOutCubic(clamp(wire * 1.8 - (i / view.wires.length) * 0.8))).toFixed(3)
          );
          attribute(element, 'opacity', wireExit.toFixed(3));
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
        const press = Math.sin(Math.PI * clamp(click * 3));
        view.buttons.forEach(({ container, fill, title }, i) => {
          opacity(container, segmentProgress(wire, 0.6, 1));
          style(container, 'transform', 'scale(' + (1 - 0.08 * (i === 0 ? press : 0)).toFixed(3) + ')');
          style(fill, 'transform', 'scaleX(' + easeInOutCubic(button).toFixed(3) + ')');
          opacity(title, segmentProgress(button, 0.6, 1));
          style(fill, 'background', rgb(242, COLOR_SWATCH.button, color));
          style(title, 'color', rgb(0, [255, 255, 255], color));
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
        opacity(view.cursor, segmentProgress(t, K.cursor[0], K.cursor[0] + 0.02) * (1 - segmentProgress(t, 6.1, 6.14)));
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
        opacity(view.ripple, click > 0 && click < 1 ? 1 - click : 0);
        style(view.ripple, 'transform', 'scale(' + (1 + click * 0.9).toFixed(3) + ')');
        const typed = Math.round(URL_HOST.length * segmentProgress(t, ...K.url));
        content(view.url, URL_HOST.slice(0, typed));
        opacity(view.lock, typed ? 1 : 0);
        style(view.lock, 'display', typed ? 'inline' : 'none');
        opacity(view.live, segmentProgress(t, K.live, K.live + 0.05));
        const sweep = segmentProgress(t, ...K.sweep);
        opacity(view.sweep, sweep > 0 && sweep < 1 ? 1 : 0);
        style(view.sweep, 'transform', 'translateX(' + lerp(-110, 110, easeInOutCubic(sweep)).toFixed(1) + '%)');
        view.tints.forEach((node) => opacity(node, color));
        opacity(view.vignette, color);
        style(view.logo, 'background', rgb(106, COLOR_SWATCH.logo, color));
        style(view.logo, 'color', rgb(208, COLOR_SWATCH.streets, color));
        plane.classList.toggle('hot', !!glare);
        if (glare)
          style(
            view.glare,
            'transform',
            'translate(' +
              (glare.x - WINDOW_WIDTH / 2).toFixed(1) +
              'px,' +
              (glare.y - WINDOW_HEIGHT / 2).toFixed(1) +
              'px)'
          );
      }
    }),
    []
  );

  return (
    <div
      className="plane proc-pUI"
      data-testid="cinematic-reel-image-0"
      ref={root}
      aria-hidden="true"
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
      <div className="proc-bar">
        <div className="proc-url">
          <Icon name="lock" size={10} color="#9a9a9a" weight={2.4} />
          <span />
        </div>
        <div className="proc-live">Live</div>
      </div>
      <div className="proc-ui">
        <InterfaceArtwork />
      </div>
      <div className="proc-sweep" />
      <div className="proc-glare" />
      <div className="vig" />
      <svg className="proc-ui-outline" width={WINDOW_WIDTH} height={WINDOW_HEIGHT}>
        <rect
          x={0.5}
          y={0.5}
          width={WINDOW_WIDTH - 1}
          height={WINDOW_HEIGHT - 1}
          rx={14}
          fill="none"
          stroke="#e6e6e6"
          strokeWidth={1.2}
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1}
        />
      </svg>
    </div>
  );
});
