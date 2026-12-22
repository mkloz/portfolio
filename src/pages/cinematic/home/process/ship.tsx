import './ship.css';

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { deploymentSteps, frontendTestCounts, pipelineCommands, pipelineGates } from '@/data/cinematic/home-process';
import { clamp, easeInOutCubic, easeOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { all, attribute, opacity, required, style } from '../frame-dom';
import { createOdometer } from '../odometer';

const BACKEND_TESTS = 1166;
const COUNTER = new Intl.NumberFormat('en-GB');
const LINK_SAMPLES = 128;
/**
 * The fastest a connection draws, in seconds for its whole length. A connection's share of the scroll is short,
 * so a single wheel step would otherwise snap it from nothing to done.
 */
const LINK_DRAW_SECONDS = 0.6;

const gates = pipelineGates.map(([name, duration], i) => {
  const y = 210 + i * 42;
  const start = K.ship0 + 0.12 + i * 0.015;
  return { name, y, center: y + 17, start, finish: start + duration };
});
const frontGates = frontendTestCounts.map(([name, count, start, finish], i) => {
  const y = 600 + i * 42;
  return { name, count, y, center: y + 17, start, finish };
});

// The cards in the order they are rendered, which is the order they come in.
const BACKEND_TRIGGER = 0;
const FRONTEND_TRIGGER = 1;
const gateCard = (i: number) => 2 + i;
const DEPLOY_CARD = 2 + gates.length;
const frontCard = (i: number) => DEPLOY_CARD + 1 + i;
const CLOUD_CARD = DEPLOY_CARD + 1 + frontGates.length;
/** The app window is already on screen when the pipeline comes in. */
const WINDOW = -1;

function curvedLink(
  [fromX, fromY, fromCard]: readonly [number, number, number],
  [toX, toY, toCard]: readonly [number, number, number],
  start: number,
  finish: number
) {
  const center = (fromX + toX) / 2;
  const path = 'M' + fromX + ' ' + fromY + 'C' + [center, fromY, center, toY, toX, toY].join(' ');
  return { path, start, finish, ends: [fromCard, toCard] as const };
}

const links = [
  ...gates.map(({ center }, i) =>
    curvedLink([228, 297, BACKEND_TRIGGER], [290, center, gateCard(i)], K.ship0 + 0.02, K.ship0 + 0.12)
  ),
  ...gates.map(({ center, finish }, i) =>
    curvedLink([530, center, gateCard(i)], [592, 362, DEPLOY_CARD], finish, finish + 0.05)
  ),
  curvedLink([842, 362, DEPLOY_CARD], [985, 412, WINDOW], 7.28, 7.34),
  ...frontGates.map(({ center }, i) =>
    curvedLink([228, 643, FRONTEND_TRIGGER], [290, center, frontCard(i)], K.ship0 + 0.04, K.ship0 + 0.12)
  ),
  ...frontGates.map(({ center, finish }, i) =>
    curvedLink([530, center, frontCard(i)], [592, 641, CLOUD_CARD], finish, finish + 0.05)
  ),
  curvedLink([842, 641, CLOUD_CARD], [985, 500, WINDOW], 7.05, 7.11)
];

function Status() {
  return (
    <svg className="sti" width={16} height={16} viewBox="0 0 16 16">
      <circle cx={8} cy={8} r={6.5} fill="none" stroke="#474747" strokeWidth={1.5} />
      <path
        className="arc"
        d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5"
        fill="none"
        stroke="#fff"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0}
      />
      <circle className="dn" cx={8} cy={8} r={7.3} fill="#fff" opacity={0} />
      <path
        className="ck"
        d="m5 8.3 2 2 4-4.3"
        fill="none"
        stroke="#000"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0}
      />
    </svg>
  );
}

function GithubLogo() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"
      />
    </svg>
  );
}

function statusNodes(root: ParentNode) {
  return {
    arc: required<SVGPathElement>(root, '.arc'),
    done: required<SVGCircleElement>(root, '.dn'),
    check: required<SVGPathElement>(root, '.ck')
  };
}
function paintStatus(nodes: ReturnType<typeof statusNodes>, progress: number) {
  style(nodes.arc, 'opacity', progress > 0 && progress < 1 ? '1' : '0');
  attribute(nodes.arc, 'transform', 'rotate(' + Math.round(progress * 900) + ' 8 8)');
  style(nodes.done, 'opacity', progress >= 1 ? '1' : '0');
  style(nodes.check, 'opacity', progress >= 1 ? '1' : '0');
}

function measureLink(path: SVGPathElement) {
  const length = path.getTotalLength();
  return Array.from({ length: LINK_SAMPLES + 1 }, (_, i) => path.getPointAtLength((i * length) / LINK_SAMPLES));
}

function cacheShip(root: HTMLDivElement) {
  const svg = required<SVGSVGElement>(root, '.pipeline-connectors');
  const cards = all<HTMLDivElement>(root, '.sc');
  const triggerCards = all<HTMLDivElement>(root, '.repo-trigger');
  const gateCards = all<HTMLDivElement>(root, '.backend-gate');
  const frontCards = all<HTMLDivElement>(root, '.frontend-gate');
  const deployment = required<HTMLDivElement>(root, '.dep');
  return {
    svg,
    cards,
    /** How far each card has come in this frame; a connection shows no more than its fainter end. */
    reveal: cards.map(() => 0),
    triggerCards,
    gateCards,
    frontCards,
    deployment,
    cloud: required<HTMLDivElement>(root, '.cloud-deploy'),
    counter: required<HTMLDivElement>(root, '.proc-tnum'),
    caption: required<HTMLDivElement>(root, '.proc-tlab'),
    gateStatus: gateCards.map(statusNodes),
    gateFills: gateCards.map((node) => required<HTMLDivElement>(node, '.fil')),
    deployStatus: statusNodes(deployment),
    deploySteps: all<HTMLDivElement>(deployment, '.step').map(statusNodes),
    frontStatus: frontCards.map(statusNodes),
    frontCounters: frontCards.map((node) => createOdometer(required<HTMLDivElement>(node, '.num'))),
    counterDigits: createOdometer(required<HTMLDivElement>(root, '.proc-tnum')),
    bases: all<SVGPathElement>(svg, '.pipeline-base path'),
    paths: all<SVGPathElement>(svg, '.pipeline-flow path'),
    dots: all<SVGCircleElement>(svg, '.pipeline-dots circle')
  };
}

export interface ShipHandle {
  /** Paints the pipeline; true while a connection is still catching up with the scroll. */
  paint(frame: HomeFrame<unknown>): boolean;
}

const border = (t: number) => (t > 0 && t < 1 ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.12)');

export const Ship = forwardRef<ShipHandle>(function Ship(_, ref) {
  const root = useRef<HTMLDivElement>(null);
  const dom = useRef<ReturnType<typeof cacheShip> | null>(null);
  const curves = useRef<DOMPoint[][]>([]);
  const drawn = useRef(links.map(() => 0));
  useLayoutEffect(() => {
    if (!root.current) return;
    dom.current = cacheShip(root.current);
    curves.current = dom.current.paths.map(measureLink);
    return () => {
      dom.current = null;
      curves.current = [];
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      paint({ t, dt, reducedMotion }) {
        const view = dom.current;
        if (!view) return false;
        const panel = 1 - segmentProgress(t, ...K.panelOut);
        view.cards.forEach((card, i) => {
          const input = segmentProgress(t, 6.16 + i * 0.01, 6.26 + i * 0.01);
          view.reveal[i] = input;
          opacity(card, input * panel);
          style(card, 'pointerEvents', input * panel > 0.6 ? 'auto' : 'none');
          style(card, 'transform', 'translateY(' + ((1 - easeOutCubic(input)) * 12).toFixed(1) + 'px)');
        });
        opacity(view.svg, easeInOutCubic(segmentProgress(t, ...K.shipIn)) * panel);
        const shown = t >= K.shipIn[0] && panel > 0;
        // Out of sight the connections take their place at once; in sight they draw at most this fast.
        const step = shown && !reducedMotion ? dt / LINK_DRAW_SECONDS : 1;
        let drawing = false;
        links.forEach(({ start, finish }, i) => {
          const target = segmentProgress(t, start, finish);
          drawn.current[i] += clamp(target - drawn.current[i], -step, step);
          if (drawn.current[i] !== target) drawing = true;
        });
        if (!shown) {
          // A chapter jump can skip the entire fade at the end of the build.
          opacity(view.counter, 0);
          opacity(view.caption, 0);
          return false;
        }
        const triggered =
          segmentProgress(t, K.ship0, K.ship0 + 0.04) * (1 - segmentProgress(t, K.ship0 + 0.12, K.ship0 + 0.22));
        view.triggerCards.forEach((card) =>
          style(card, 'borderColor', 'rgba(255,255,255,' + (0.12 + 0.5 * triggered).toFixed(3) + ')')
        );
        let backend = 0;
        gates.forEach(({ start, finish }, i) => {
          const progress = segmentProgress(t, start, finish);
          paintStatus(view.gateStatus[i], progress);
          style(view.gateFills[i], 'transform', 'scaleX(' + progress.toFixed(3) + ')');
          style(view.gateCards[i], 'borderColor', border(progress));
          if (i >= 3 && i <= 5) backend += progress / 3;
        });
        const deploy = segmentProgress(t, 7, 7.28);
        paintStatus(view.deployStatus, deploy);
        style(view.deployment, 'borderColor', border(deploy));
        view.deploySteps.forEach((nodes, i) =>
          paintStatus(nodes, segmentProgress(t, 7 + i * 0.056, 7 + (i + 1) * 0.056))
        );
        let frontend = 0;
        frontGates.forEach(({ start, finish, count }, i) => {
          const progress = segmentProgress(t, start, finish);
          paintStatus(view.frontStatus[i], progress);
          view.frontCounters[i].set(COUNTER.format(Math.round(count * progress)));
          style(view.frontCards[i], 'borderColor', border(progress));
          frontend += count * progress;
        });
        style(view.cloud, 'borderColor', border(segmentProgress(t, 6.95, 7.05)));
        const passed = Math.round(BACKEND_TESTS * backend + frontend);
        const counter = segmentProgress(passed, 0, 50) * panel;
        opacity(view.counter, counter);
        opacity(view.caption, counter);
        view.counterDigits.set(COUNTER.format(passed));
        links.forEach(({ ends }, i) => {
          const progress = easeInOutCubic(drawn.current[i]);
          const [from, to] = ends;
          const reveal = Math.min(view.reveal[from], to === WINDOW ? 1 : view.reveal[to]).toFixed(3);
          attribute(view.bases[i], 'opacity', reveal);
          attribute(view.paths[i], 'opacity', reveal);
          attribute(view.paths[i], 'stroke-dashoffset', (1 - progress).toFixed(3));
          const dot = view.dots[i];
          const moving = progress > 0 && progress < 1;
          attribute(dot, 'opacity', moving ? reveal : 0);
          if (!moving) return;
          const position = progress * LINK_SAMPLES;
          const sample = Math.floor(position);
          const [before, after] = [curves.current[i][sample], curves.current[i][sample + 1]];
          attribute(dot, 'cx', lerp(before.x, after.x, position - sample).toFixed(1));
          attribute(dot, 'cy', lerp(before.y, after.y, position - sample).toFixed(1));
        });
        return drawing;
      }
    }),
    []
  );

  return (
    <div className="proc-ship" ref={root} aria-hidden="true">
      <svg className="pipeline-connectors" width={1440} height={900} viewBox="0 0 1440 900">
        <g className="pipeline-base" fill="none" stroke="#2a2a2a" strokeWidth={1.2}>
          {links.map(({ path }) => (
            <path key={path} d={path} opacity={0} />
          ))}
        </g>
        <g className="pipeline-flow" fill="none" stroke="#fff" strokeWidth={1.4}>
          {links.map(({ path }) => (
            <path key={path} d={path} pathLength={1} strokeDasharray={1} strokeDashoffset={1} />
          ))}
        </g>
        <g className="pipeline-dots" fill="#fff" style={{ filter: 'drop-shadow(0 0 5px #fff)' }}>
          {links.map(({ path }) => (
            <circle key={path} r={3.2} opacity={0} />
          ))}
        </g>
      </svg>
      <div className="proc-tnum">0</div>
      <div className="proc-tlab">tests passed</div>
      {['backend', 'frontend'].map((kind, i) => (
        <div
          className="sc trig repo-trigger"
          key={kind}
          style={{ left: 48, top: i ? 614 : 268, width: 180, height: 58 }}
          data-tip={'mkloz/findafew-' + kind + ', private'}>
          <GithubLogo />
          <b>findafew-{kind}</b>
          <span>push to main</span>
        </div>
      ))}
      {gates.map(({ name, y }, i) => (
        <div
          className="sc gate backend-gate"
          key={name}
          style={{ left: 290, top: y, width: 240, height: 34 }}
          data-tip={pipelineCommands[i]}>
          <Status />
          <b>{name}</b>
          <i className="trk" />
          <i className="fil" />
        </div>
      ))}
      <div
        className="sc dep"
        style={{ left: 592, top: 252, width: 250, height: 220 }}
        data-tip=".github/workflows/production.yml">
        <Status />
        <b>Deploy production</b>
        <i className="hr" />
        <span className="ft">Oracle Cloud ARM, behind Nginx</span>
        {deploymentSteps.map((name, i) => (
          <div className="step" key={name} style={{ top: 50 + i * 28 }}>
            <Status />
            <i>{name}</i>
          </div>
        ))}
      </div>
      {frontGates.map(({ name, y }) => (
        <div className="sc gate frontend-gate" key={name} style={{ left: 290, top: y, width: 240, height: 34 }}>
          <Status />
          <b>{name}</b>
          <i className="num">0</i>
        </div>
      ))}
      <div
        className="sc trig cloud-deploy"
        style={{ left: 592, top: 612, width: 250, height: 58 }}
        data-tip="findafew.today">
        <svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round">
          <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z" />
        </svg>
        <b>Cloudflare Pages</b>
        <span>the PWA</span>
      </div>
    </div>
  );
});
