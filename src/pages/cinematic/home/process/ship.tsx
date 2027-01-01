import './ship.css';

import { forwardRef, type Ref, type RefObject, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import { GithubMark } from '@/components/icons/github-mark';
import type { Pile } from '@/components/space/pile';
import { deploymentSteps, frontendTestCounts, pipelineCommands, pipelineGates } from '@/data/cinematic/home-process';
import { clamp, easeInOutCubic, easeOutCubic, lerp, segmentProgress } from '@/lib/cinematic/easing';
import type { Task } from '@/lib/cinematic/pieces';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';
import { content } from '@/lib/content';

import { all, attribute, opacity, required, style } from '../frame-dom';
import { createOdometer } from '../odometer';
import { PartName } from './part-name';
import { nameLetters, riseName } from './rise-name';
import { BACKEND_TESTS } from './test-counts';

const COUNTER = new Intl.NumberFormat('en-GB');
const LINK_SAMPLES = 128;
/**
 * The fastest a connection draws, in seconds for its whole length. A connection's share of the scroll is short,
 * so a single wheel step would otherwise snap it from nothing to done.
 */
const LINK_DRAW_SECONDS = 0.6;

const GATE_HEIGHT = 42;
const GATE_STEP = 53;
/** Where the two pipelines run: the middles of the backend's checks and of the frontend's. */
const GATES_Y = [172, 614] as const;
const LANES = [
  GATES_Y[0] + ((pipelineGates.length - 1) * GATE_STEP + GATE_HEIGHT) / 2,
  GATES_Y[1] + ((frontendTestCounts.length - 1) * GATE_STEP + GATE_HEIGHT) / 2
] as const;
/** When the two pushes come, and when the checks are over and it deploys: a press on their cards plays from there. */
const PUSHED = K.ship0;
const DEPLOYS = 6.92;
const DEPLOY_HEIGHT = 228;
const REPO_HEIGHT = 60;
const gates = pipelineGates.map(([name, duration], i) => {
  const y = GATES_Y[0] + i * GATE_STEP;
  const start = K.ship0 + 0.12 + i * 0.015;
  return { name, y, center: y + GATE_HEIGHT / 2, start, finish: start + duration };
});
const frontGates = frontendTestCounts.map(([name, count, start, finish], i) => {
  const y = GATES_Y[1] + i * GATE_STEP;
  return { name, count, y, center: y + GATE_HEIGHT / 2, start, finish };
});

// The cards in the order they are rendered, which is the order they come in.
const BACKEND_TRIGGER = 0;
const FRONTEND_TRIGGER = 1;
const gateCard = (i: number) => 2 + i;
const DEPLOY_CARD = 2 + gates.length;
const frontCard = (i: number) => DEPLOY_CARD + 1 + i;
/** The backend's test suites among its checks, which share its count of tests. */
const isSuite = (gate: number) => gate >= 3 && gate <= 5;
const CLOUD_CARD = DEPLOY_CARD + 1 + frontGates.length;
/** The app window is already on screen when the pipeline comes in. */
const WINDOW = -1;
/** Where its left edge hangs. It stands at a slant and sways, so what leads to it goes on this far behind it. */
const WINDOW_EDGE = 962;
const GOES_BEHIND = 70;

function curvedLink(
  [fromX, fromY, fromCard]: readonly [number, number, number],
  [toX, toY, toCard]: readonly [number, number, number],
  start: number,
  finish: number
) {
  const center = (fromX + toX) / 2;
  const curve = 'M' + fromX + ' ' + fromY + 'C' + [center, fromY, center, toY, toX, toY].join(' ');
  const path = toCard === WINDOW ? curve + 'h' + GOES_BEHIND : curve;
  return { path, start, finish, ends: [fromCard, toCard] as const };
}

const links = [
  ...gates.map(({ center }, i) =>
    curvedLink([228, LANES[0], BACKEND_TRIGGER], [290, center, gateCard(i)], K.ship0 + 0.02, K.ship0 + 0.12)
  ),
  ...gates.map(({ center, finish }, i) =>
    curvedLink([530, center, gateCard(i)], [592, LANES[0], DEPLOY_CARD], finish, finish + 0.05)
  ),
  curvedLink([842, LANES[0], DEPLOY_CARD], [WINDOW_EDGE, 412, WINDOW], 7.28, 7.34),
  ...frontGates.map(({ center }, i) =>
    curvedLink([228, LANES[1], FRONTEND_TRIGGER], [290, center, frontCard(i)], K.ship0 + 0.04, K.ship0 + 0.12)
  ),
  ...frontGates.map(({ center, finish }, i) =>
    curvedLink([530, center, frontCard(i)], [592, LANES[1], CLOUD_CARD], finish, finish + 0.05)
  ),
  curvedLink([842, LANES[1], CLOUD_CARD], [WINDOW_EDGE, 500, WINDOW], 7.05, 7.11)
];

const toWindow = links.map(({ ends }) => ends[1] === WINDOW);
/** The links as they are drawn: first those among the cards, then those behind the window. */
const order = [false, true].flatMap((side) => links.flatMap((_, i) => (toWindow[i] === side ? [i] : [])));

function Connectors({ toWindow: side }: { readonly toWindow: boolean }) {
  const own = links.filter((_, i) => toWindow[i] === side);
  return (
    <svg className="pipeline-connectors" aria-hidden="true" width={1440} height={900} viewBox="0 0 1440 900">
      <g className="pipeline-base" fill="none" stroke="#383838" strokeWidth={2}>
        {own.map(({ path }) => (
          <path key={path} d={path} opacity={0} />
        ))}
      </g>
      <g className="pipeline-flow" fill="none" stroke="#fff" strokeWidth={2.5}>
        {own.map(({ path }) => (
          <path key={path} d={path} pathLength={1} strokeDasharray={1} strokeDashoffset={1} />
        ))}
      </g>
      <g className="pipeline-dots" fill="#fff">
        {own.map(({ path }) => (
          <circle key={path} r={5} opacity={0} />
        ))}
      </g>
    </svg>
  );
}

/** The links that lead to the app's window, which hangs over their ends. */
export const ShipBehind = ({ ref }: { readonly ref: Ref<HTMLDivElement> }) => (
  <div className="proc-ship" ref={ref}>
    <Connectors toWindow />
  </div>
);

function Status() {
  return (
    <svg className="sti" width={16} height={16} viewBox="0 0 16 16">
      <circle cx={8} cy={8} r={6.5} fill="none" stroke="#5e5e5e" strokeWidth={1.8} />
      <path
        className="arc"
        d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5"
        fill="none"
        stroke="#fff"
        strokeWidth={2}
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

function cacheShip(root: HTMLDivElement, tests: HTMLDivElement, behind: HTMLDivElement) {
  const lines = [root, behind].map((side) => required<SVGSVGElement>(side, '.pipeline-connectors'));
  /** One for each link, on whichever side of the window it is. */
  const each = <T extends SVGElement>(kind: string) => {
    const found = lines.flatMap((svg) => all<T>(svg, `.pipeline-${kind} > *`));
    return links.map((_, i) => found[order.indexOf(i)]);
  };
  const cards = all<HTMLDivElement>(root, '.sc');
  const triggerCards = all<HTMLDivElement>(root, '.repo-trigger');
  const gateCards = all<HTMLDivElement>(root, '.backend-gate');
  const frontCards = all<HTMLDivElement>(root, '.frontend-gate');
  const deployment = required<HTMLDivElement>(root, '.dep');
  return {
    lines,
    cards,
    /** The pipeline was out of sight in the last frame. */
    away: false,
    /** How far each card has come in this frame; a connection shows no more than its fainter end. */
    reveal: cards.map(() => 0),
    triggerCards,
    gateCards,
    frontCards,
    deployment,
    cloud: required<HTMLDivElement>(root, '.cloud-deploy'),
    name: nameLetters(tests),
    counter: required<HTMLSpanElement>(tests, '.proc-tnum'),
    caption: required<HTMLSpanElement>(tests, '.proc-tlab'),
    gateStatus: gateCards.map(statusNodes),
    gateFills: gateCards.map((node) => required<HTMLDivElement>(node, '.fil')),
    deployStatus: statusNodes(deployment),
    deploySteps: all<HTMLDivElement>(deployment, '.step').map(statusNodes),
    frontStatus: frontCards.map(statusNodes),
    frontCounters: frontCards.map((node) => createOdometer(required<HTMLDivElement>(node, '.num'))),
    bases: each<SVGPathElement>('base'),
    paths: each<SVGPathElement>('flow'),
    dots: each<SVGCircleElement>('dots')
  };
}

export interface ShipHandle {
  /** Paints the pipeline; true while a connection is still catching up with the scroll. */
  paint(frame: HomeFrame, pile: Pile): boolean;
  /** Measure the links ahead of time, while the page is idle. */
  prepare(): readonly Task[];
}

/** What waits is dark, what runs is grey, and what has passed is a white key, as a module is. */
const paintStage = (card: Element, progress: number) => {
  card.classList.toggle('is-running', progress > 0 && progress < 1);
  card.classList.toggle('is-passed', progress >= 1);
};

interface ShipProps {
  /** What of it is behind the window (ShipBehind). */
  readonly behind: RefObject<HTMLDivElement | null>;
  /** Something in it is to run again, from this moment of the build. */
  readonly onAgain: (from: number) => void;
}

export const Ship = forwardRef<ShipHandle, ShipProps>(function Ship({ behind, onAgain }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const tests = useRef<HTMLDivElement>(null);
  const dom = useRef<ReturnType<typeof cacheShip> | null>(null);
  /** Points along each link, for its dot. */
  const curves = useRef<DOMPoint[][]>([]);
  const drawn = useRef(links.map(() => 0));
  useLayoutEffect(() => {
    if (!root.current || !tests.current || !behind.current) return;
    dom.current = cacheShip(root.current, tests.current, behind.current);
    return () => {
      dom.current = null;
      curves.current = [];
    };
  }, [behind]);

  const curveOf = (path: SVGPathElement, link: number) => (curves.current[link] ??= measureLink(path));
  useImperativeHandle(
    ref,
    () => ({
      prepare: () => (dom.current?.paths ?? []).map((path, link) => () => void curveOf(path, link)),
      paint({ t, dt, reducedMotion }, pile) {
        const view = dom.current;
        if (!view) return false;
        const panel = 1 - segmentProgress(t, ...K.panelOut);
        const shown = t >= K.shipIn[0] && panel > 0;
        // Out of sight they are written once, as a jump away skips their way out.
        if (shown || !view.away) {
          view.cards.forEach((card, i) => {
            const input = segmentProgress(t, 6.16 + i * 0.01, 6.26 + i * 0.01);
            view.reveal[i] = input;
            opacity(card, input * panel);
            style(card, 'pointerEvents', input * panel > 0.6 ? 'auto' : 'none');
            style(card, 'transform', 'translateY(' + ((1 - easeOutCubic(input)) * 12).toFixed(1) + 'px)');
          });
          for (const svg of view.lines) opacity(svg, easeInOutCubic(segmentProgress(t, ...K.shipIn)) * panel);
        }
        view.away = !shown;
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
          riseName(view.name, 0);
          opacity(view.counter, 0);
          opacity(view.caption, 0);
          return false;
        }
        const triggered = segmentProgress(t, K.ship0, K.ship0 + 0.2);
        view.triggerCards.forEach((card) => paintStage(card, triggered));
        let backend = 0;
        gates.forEach(({ start, finish }, i) => {
          const progress = segmentProgress(t, start, finish);
          paintStatus(view.gateStatus[i], progress);
          style(view.gateFills[i], 'transform', 'scaleX(' + progress.toFixed(3) + ')');
          paintStage(view.gateCards[i], progress);
          if (isSuite(i)) backend += (BACKEND_TESTS / 3) * progress;
        });
        const deploy = segmentProgress(t, 7, 7.28);
        paintStatus(view.deployStatus, deploy);
        paintStage(view.deployment, deploy);
        view.deploySteps.forEach((nodes, i) =>
          paintStatus(nodes, segmentProgress(t, 7 + i * 0.056, 7 + (i + 1) * 0.056))
        );
        let frontend = 0;
        frontGates.forEach(({ start, finish, count }, i) => {
          const progress = segmentProgress(t, start, finish);
          paintStatus(view.frontStatus[i], progress);
          view.frontCounters[i].set(COUNTER.format(Math.round(count * progress)));
          paintStage(view.frontCards[i], progress);
          frontend += count * progress;
        });
        paintStage(view.cloud, segmentProgress(t, 6.95, 7.05));
        const passed = Math.round(backend + frontend);
        // Each test that passes is one more speck in the dark round the pipeline.
        pile.specks = { count: passed, shown: 1 };
        const counter = segmentProgress(passed, 0, 50) * panel;
        riseName(view.name, segmentProgress(t, 6.2, 6.34) * panel);
        opacity(view.counter, counter);
        opacity(view.caption, counter);
        content(view.counter, COUNTER.format(passed));
        links.forEach(({ ends }, i) => {
          const [from, to] = ends;
          const progress = easeInOutCubic(drawn.current[i]);
          const shownEnd = Math.min(view.reveal[from], to === WINDOW ? 1 : view.reveal[to]);
          attribute(view.bases[i], 'opacity', progress === 1 ? 0 : shownEnd.toFixed(3));
          attribute(view.paths[i], 'opacity', shownEnd.toFixed(3));
          attribute(view.paths[i], 'stroke-dashoffset', (1 - progress).toFixed(3));
          const dot = view.dots[i];
          const moving = progress > 0 && progress < 1;
          attribute(dot, 'opacity', moving ? shownEnd.toFixed(3) : 0);
          if (!moving) return;
          const position = progress * LINK_SAMPLES;
          const sample = Math.floor(position);
          const [before, after] = curveOf(view.paths[i], i).slice(sample, sample + 2);
          attribute(dot, 'cx', lerp(before.x, after.x, position - sample).toFixed(1));
          attribute(dot, 'cy', lerp(before.y, after.y, position - sample).toFixed(1));
        });
        return drawing;
      }
    }),
    []
  );

  return (
    <>
      <div className="proc-ship" ref={root} aria-hidden="true">
        <div className="proc-tests" ref={tests}>
          <PartName>Ship</PartName>
          <span className="proc-tnum">0</span> <span className="proc-tlab">tests passed</span>
        </div>
        <Connectors toWindow={false} />
        {['backend', 'frontend'].map((kind, i) => (
          <div
            className="sc trig repo-trigger"
            key={kind}
            data-cursor="Push again"
            onClick={() => onAgain(PUSHED)}
            style={{ left: 48, top: LANES[i] - REPO_HEIGHT / 2, width: 180, height: REPO_HEIGHT }}>
            <GithubMark />
            <b>findafew-{kind}</b>
            <span data-behind="private">
              <i>push to main</i>
            </span>
          </div>
        ))}
        {gates.map(({ name, y }, i) => (
          <div
            className="sc gate backend-gate"
            key={name}
            style={{ left: 290, top: y, width: 240, height: GATE_HEIGHT }}>
            <Status />
            <b data-behind={pipelineCommands[i]}>
              <i>{name}</i>
            </b>
            <i className="trk" />
            <i className="fil" />
          </div>
        ))}
        <div
          className="sc dep"
          data-cursor="Deploy again"
          onClick={() => onAgain(DEPLOYS)}
          style={{ left: 592, top: LANES[0] - DEPLOY_HEIGHT / 2, width: 250, height: DEPLOY_HEIGHT }}>
          <Status />
          <b>Deploy production</b>
          <i className="hr" />
          <span className="ft" data-behind="workflows/production.yml">
            <i>Oracle Cloud ARM, behind Nginx</i>
          </span>
          {deploymentSteps.map((name, i) => (
            <div className="step" key={name} style={{ top: 52 + i * 29 }}>
              <Status />
              <i>{name}</i>
            </div>
          ))}
        </div>
        {frontGates.map(({ name, y }) => (
          <div
            className="sc gate frontend-gate"
            key={name}
            style={{ left: 290, top: y, width: 240, height: GATE_HEIGHT }}>
            <Status />
            <b>{name}</b>
            <i className="num">0</i>
          </div>
        ))}
        <div
          className="sc trig cloud-deploy"
          data-cursor="Deploy again"
          onClick={() => onAgain(DEPLOYS)}
          style={{ left: 592, top: LANES[1] - REPO_HEIGHT / 2, width: 250, height: REPO_HEIGHT }}>
          <svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round">
            <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z" />
          </svg>
          <b>Cloudflare Pages</b>
          <span data-behind="findafew.today">
            <i>the PWA</i>
          </span>
        </div>
      </div>
    </>
  );
});
