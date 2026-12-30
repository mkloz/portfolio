import './bridge.css';

import { forwardRef, Fragment, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';

import type { GlassBox, GlassShape } from '@/components/glass/glass-box';
import { lookAgain } from '@/components/motion/look-again';
import { bridgeEnding, bridgeLines } from '@/data/cinematic/home-copy';
import { projectRows } from '@/data/cinematic/home-reel';
import { lerp, segmentProgress } from '@/lib/cinematic/easing';
import type { Parts } from '@/lib/cinematic/score';
import { clientToStage } from '@/lib/cinematic/stage';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame, StageGeometry } from '@/lib/cinematic/types';
import { learnHint } from '@/lib/hints';
import { reducedMotion } from '@/lib/media';
import { isPlainClick } from '@/lib/plain-click';
import { findSecret } from '@/lib/secrets';

import { all, opacity, required, setInert, style } from '../frame-dom';
import { pictureFile } from '../pictures/picture-stage';
import { createDrop, LAST } from './drop';
import { createFilms } from './films';
import { createKick, KICK_HINT } from './kick';
import { createRipple, RIPPLE_SHARE } from './ripple';
import { createSkillsWord, WORD, type WordType } from './skills-word';
import { createStatement } from './statement';
import { STRIP_HEIGHT, STRIP_TOPS, STRIPS } from './strips';
import { DROPLET_LANDS, dropletAt, LANDING, RINGS, waveAt } from './wave';

// The bridge from the projects to the build. As the reel rolls away, the last project's picture gathers into a drop,
// which falls to the middle (drop.ts). The wave it sends out (wave.ts) uncovers two strips of the projects' pictures
// (films.ts) and the paragraph between them (statement.ts), and a droplet comes down as its full stop, which can be
// kicked (kick.ts). Then the strips part, and one picture leaves its strip and grows into the app of the build.
// The word of the skills is drawn here too (skills-word.ts): its full stop is the same one.

/** When the word behind the ribbons has gone with them. */
const WORD_GONE = K.fall[0] + 0.4;
/** Room round the full stop of "Skills." for the pointer, in the window's pixels. */
const STOP_ROOM = 8;
/** A ring's own size (bridge.css). */
const RING = 1000;

export interface BridgeHandle {
  measure(): void;
  /** Asks for the strips' pictures and prints them, so that they are there however quickly the film gets to them. */
  prepare(geometry: StageGeometry): void;
  paint(frame: HomeFrame, parts: Parts): boolean;
  /** Where Findafew's picture is that comes forward out of its strip, in stage units. */
  leaving(): { readonly x: number; readonly y: number; readonly width: number } | undefined;
  /** The word of the skills as it stands, for what becomes it. */
  word(): WordType | null;
  /** The word of the paragraph under the pointer, for its glass. */
  outline(): GlassBox | null;
  /** Where the pointer's glass is, or null: the strips show their pictures through it. */
  showThrough(glass: GlassShape | null, geometry: StageGeometry): void;
}

function cacheBridge(root: HTMLDivElement) {
  const statement = createStatement(required(root, '.cin-bridge-statement'));
  return {
    root,
    stage: required<HTMLElement>(root, '.cin-bridge-stage'),
    word: createSkillsWord(required(root, '.cin-skills-word')),
    wordStop: required<HTMLElement>(root, '.cin-word-stop'),
    statement,
    kick: createKick(required(root, '.cin-bridge-kick'), statement.words),
    films: createFilms(required(root, '.cin-bridge-films')),
    drop: createDrop(required(root, '.cin-bridge-drop')),
    ripple: createRipple(),
    rings: all<HTMLElement>(root, '.cin-bridge-ring'),
    /** The full stop, wherever it is. */
    stop: required<HTMLElement>(root, '.cin-bridge-bar'),
    outline: null as GlassBox | null
  };
}
type BridgeView = ReturnType<typeof cacheBridge>;

const words = (line: string) =>
  line.split(' ').map((word, index) => (
    <Fragment key={index}>
      {index > 0 && ' '}
      <span className="cin-bridge-word">{word}</span>
    </Fragment>
  ));

/** Places something of a base size, centred on (x, y), turned and stretched to width by height. */
function lay(element: HTMLElement, base: number, x: number, y: number, angle: number, width: number, height: number) {
  style(
    element,
    'transform',
    `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg) scale(${(width / base).toFixed(4)},${(height / base).toFixed(4)})`
  );
}

/** The word of the skills with its full stop, which can be pressed. Returns whether it moves by itself; null while there
 * is no word. */
function paintWord(view: BridgeView, frame: HomeFrame) {
  const word = view.word.paint(frame);
  const answers = view.word.answers();
  setInert(view.wordStop, !answers);
  style(view.wordStop, 'visibility', answers ? 'visible' : 'hidden');
  if (!word) return null;
  const { scale, clientRect } = frame.geometry;
  const { x, y, width, height, angle, light } = word.stop;
  const [left, top] = [clientRect.left + x * scale, clientRect.top + y * scale];
  opacity(view.stop, light);
  lay(view.stop, 100, left, top, angle, width * scale, height * scale);
  const box = width * scale + 2 * STOP_ROOM;
  style(view.wordStop, 'width', `${box.toFixed(1)}px`);
  style(view.wordStop, 'height', `${box.toFixed(1)}px`);
  style(view.wordStop, 'transform', `translate(${(left - box / 2).toFixed(1)}px,${(top - box / 2).toFixed(1)}px)`);
  if (word.moving) lookAgain();
  return word.moving;
}

interface BridgeProps {
  readonly onOpenProject: (slug: string, image: HTMLImageElement | null) => void;
  readonly invalidate: () => void;
}

export const Bridge = forwardRef<BridgeHandle, BridgeProps>(function Bridge({ onOpenProject, invalidate }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const dom = useRef<BridgeView | null>(null);
  /** The film's time, and where the stage is. */
  const time = useRef(0);
  const stage = useRef<StageGeometry | null>(null);

  useLayoutEffect(() => {
    if (root.current) dom.current = cacheBridge(root.current);
    return () => {
      dom.current?.films.dispose();
      dom.current = null;
    };
  }, []);

  // The letters of the word are drawn, not buttons: what is pressed is found by its place.
  useEffect(() => {
    const listening = new AbortController();
    const listens = { passive: true, signal: listening.signal };
    let cutting = false;
    const letGo = () => {
      if (!cutting) return;
      cutting = false;
      dom.current?.word.letGo();
      invalidate();
    };
    const draw = ({ clientX, clientY }: PointerEvent) => {
      if (!cutting || !stage.current) return;
      dom.current?.word.draw(clientToStage(stage.current, { x: clientX, y: clientY }));
      invalidate();
    };
    /** A stroke through the word is no selection. */
    const keep = (event: Event) => {
      if (cutting) event.preventDefault();
    };
    const down = ({ button, target, clientX, clientY }: PointerEvent) => {
      if (button !== 0 || !stage.current || !(target instanceof Element)) return;
      if (target.closest('a,button,[data-hover]') || !target.closest('.cin-home-pin')) return;
      const view = dom.current;
      const at = clientToStage(stage.current, { x: clientX, y: clientY });
      if (view?.word.press(at)) {
        cutting = true;
        invalidate();
      } else if (view?.statement.press(time.current, at) && !reducedMotion()) {
        view.ripple.start(at);
        invalidate();
      }
    };
    window.addEventListener('pointerdown', down, listens);
    window.addEventListener('pointermove', draw, listens);
    window.addEventListener('pointerup', letGo, listens);
    window.addEventListener('pointercancel', letGo, listens);
    window.addEventListener('mousedown', keep, { signal: listening.signal });
    return () => listening.abort();
  }, [invalidate]);

  useImperativeHandle(ref, () => ({
    measure() {
      dom.current?.statement.measure();
      dom.current?.kick.measure();
      dom.current?.word.measure();
    },
    prepare(geometry) {
      dom.current?.films.load(geometry);
      dom.current?.word.prepare();
    },
    leaving: () => dom.current?.films.leaving(),
    word: () => dom.current?.word.type() ?? null,
    paint(frame, { word: wordTime, arrive }) {
      const { t, geometry, reducedMotion } = frame;
      const view = dom.current;
      if (!view) return false;
      time.current = t;
      stage.current = geometry;
      if (t >= K.workIn[0]) {
        view.films.load(geometry);
        view.word.prepare();
      }
      const said = t >= K.dropGather[0] && t < K.bridgePart[1];
      const visible = said || (wordTime >= K.word[0] && wordTime < WORD_GONE);
      opacity(view.root, visible ? 1 : 0);
      const splash = segmentProgress(t, ...K.bridgeSplash);
      if (!visible || !splash) view.kick.rest();
      if (!said) view.ripple.stop();
      if (!visible) {
        view.films.hide();
        view.outline = null;
        return false;
      }
      style(view.stage, 'transform', geometry.transform);

      const { scale, clientRect } = geometry;
      const left = (x: number) => clientRect.left + x * scale;
      const top = (y: number) => clientRect.top + y * scale;
      const wave = waveAt(reducedMotion && splash ? 1 : splash);
      view.drop.paint(t, splash, geometry, reducedMotion);
      // After the drop's own wave, a pressed word sends one.
      const ripple = view.ripple.step(frame.dt);
      const rings = splash < 1 || !ripple ? { wave, from: LANDING, share: 1 } : { ...ripple, share: RIPPLE_SHARE };
      RINGS.forEach((ring, i) => {
        const { across, light } = rings.wave.ring(ring);
        const shown = splash > 0 && !reducedMotion ? light * rings.share : 0;
        opacity(view.rings[i], shown);
        const { x, y } = rings.from;
        if (shown) lay(view.rings[i], RING, left(x), top(y), 0, across * scale, across * scale);
      });
      view.films.paint(frame, wave, ripple?.wave ?? null, arrive);
      const statement = view.statement.paint(frame, wave, ripple?.wave ?? null);
      view.outline = view.statement.outline(frame) ?? view.word.outline();
      const word = paintWord(view, { ...frame, t: wordTime });
      if (word !== null) return word;

      const { stop, light } = statement;
      if (!splash) {
        opacity(view.stop, 0);
        return false;
      }
      if (splash < DROPLET_LANDS && !reducedMotion) {
        const droplet = dropletAt(splash, stop);
        opacity(view.stop, droplet ? 1 : 0);
        if (droplet)
          lay(view.stop, 100, left(droplet.x), top(droplet.y), 0, droplet.width * scale, droplet.height * scale);
        return statement.moving;
      }
      const { kick } = view;
      const rolling = kick.step(frame, stop);
      // The pointer's glass goes along with it, or lets it go.
      if (rolling) lookAgain();
      const moving = statement.moving || rolling || !!ripple;
      const { size: grown, x: wayX, y: wayY } = kick.ball.at;
      const shines = rolling ? lerp(light, 1, grown) : light;
      opacity(view.stop, shines * (1 - segmentProgress(t, ...K.bridgeTextOut)));
      const leash = kick.leash(t);
      const [x, y] = [left(stop.x + wayX * leash), top(stop.y + wayY * leash)];
      // Read to its end, the sentence has it swell once.
      const pulse = reducedMotion
        ? 0
        : Math.sin(Math.PI * segmentProgress(t, K.bridgeEnding[1] + 0.025, K.bridgeTextOut[0] + 0.04)) ** 2;
      const size = stop.size * (1 + 0.35 * pulse) * (1 + 0.45 * grown) * scale;
      kick.place(x, y);
      const { angle, long, thin } = kick.ball.loose() ? kick.ball.shape() : { angle: 0, long: 1, thin: 1 };
      lay(view.stop, 100, x, y, (angle * 180) / Math.PI, size * long, size * thin);
      return moving;
    },
    outline: () => dom.current?.outline ?? null,
    showThrough: (shape, geometry) => dom.current?.films.showThrough(shape, geometry)
  }));

  return (
    <div ref={root} className="cin-bridge" aria-hidden="true">
      <div className="cin-bridge-stage">
        <div className="cin-skills-word" data-secret="cut">
          {Array.from(WORD, (letter, i) => (
            <span key={i}>{letter}</span>
          ))}
        </div>
        <div className="cin-bridge-films">
          {STRIPS.map(({ frames }, row) => (
            <div className="cin-bridge-strip" key={row} style={{ top: STRIP_TOPS[row], height: STRIP_HEIGHT }}>
              {/* Each picture opens its project, as the reel's links do. They stay out of the keyboard's way: the reel
                has the same links in order, and these only pass by. */}
              {frames.map(({ project, src, width }) => (
                <a
                  key={src}
                  className="cin-bridge-picture"
                  href={`/projects/${project}`}
                  tabIndex={-1}
                  data-cursor="Open"
                  onClick={(event) => {
                    if (isPlainClick(event)) {
                      event.preventDefault();
                      onOpenProject(project, event.currentTarget.querySelector('img'));
                    }
                  }}>
                  <img data-src={src} alt="" width={width} height={STRIP_HEIGHT} decoding="async" fetchPriority="low" />
                  <canvas />
                </a>
              ))}
              {/* The pictures themselves, seen only where the pointer's glass is. */}
              <div className="cin-bridge-clear">
                {frames.map(({ src, width }) => (
                  <img
                    key={src}
                    data-src={src}
                    alt=""
                    width={width}
                    height={STRIP_HEIGHT}
                    decoding="async"
                    fetchPriority="low"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="cin-bridge-statement">
          {bridgeLines.map((line) => (
            <span key={line}>
              {line.endsWith(bridgeEnding) ? (
                <>
                  {words(line.slice(0, -bridgeEnding.length - 1))}{' '}
                  <strong>
                    <span className="cin-bridge-ending">{words(bridgeEnding.slice(0, -1))}</span>
                    <span className="cin-bridge-stop">.</span>
                  </strong>
                </>
              ) : (
                words(line)
              )}
            </span>
          ))}
        </p>
      </div>
      {RINGS.map(({ behind }) => (
        <i className="cin-bridge-ring" key={behind} />
      ))}
      <div className="cin-bridge-drop">
        <div className="cin-bridge-drop-picture">
          <img src={pictureFile(projectRows[LAST].picture, true)} alt="" decoding="async" />
        </div>
      </div>
      <i className="cin-bridge-bar" />
      <div
        className="cin-bridge-kick"
        data-hint={KICK_HINT}
        data-secret="stop"
        data-hover=""
        data-glass="shape"
        onPointerDown={({ button, clientX, clientY }) => {
          if (button === 0) dom.current?.kick.click(clientX, clientY);
        }}
      />
      <div
        className="cin-bridge-kick cin-word-stop"
        data-hint={KICK_HINT}
        data-secret="stop"
        data-hover=""
        data-glass="shape"
        onPointerDown={({ button }) => {
          if (button !== 0) return;
          dom.current?.word.run();
          learnHint(KICK_HINT);
          findSecret('stop');
          invalidate();
        }}
      />
    </div>
  );
});
