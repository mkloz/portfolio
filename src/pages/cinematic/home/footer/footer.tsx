import './footer.css';

import type { MouseEvent, PointerEvent } from 'react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

import { lookAgain } from '@/components/motion/look-again';
import { RollText } from '@/components/motion/roll-text';
import { NegativeSwitch } from '@/components/secrets/negative-switch';
import { RainButton } from '@/components/secrets/rain-button';
import { SecretsCounter } from '@/components/secrets/secrets-counter';
import { StepText } from '@/components/secrets/step-text';
import { useCopyEmail } from '@/components/secrets/use-copy-email';
import { footer } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { easeInOutCubic, easeOutCubic, segmentProgress } from '@/lib/cinematic/easing';
import type { Task } from '@/lib/cinematic/pieces';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';
import { learnHint } from '@/lib/hints';
import { isKeyboardClick } from '@/lib/plain-click';
import { LOST_PAGE, NAME_PAGE } from '@/lib/secrets';

import { type Chapter, chapterTime } from '../chapters';
import { all, attribute, layOutAhead, style } from '../frame-dom';
import type { Layer } from '../process/tours';
import { READING_IDS } from '../reading-order';
import { FooterClock } from './footer-clock';

/** Where the paragraph has been read to its full stop. */
const STOP_T = 12.46;
/** Where "Skills." stands white. */
const WORD_T = 13.24;

/** Beside "Let's talk", for whoever has a keyboard under the other hand. */
const HIRE_HINT = 'Or type HIRE';

/** How far the footer's letters shift with the pointer, in the stage's units. */
const MARK_GIVES = 22;

export type FooterSection = Exclude<Chapter, 'contact'>;

export interface FooterHandle {
  paint(frame: HomeFrame): void;
  /** The email link under "Let's talk", where the contact skip link puts focus. */
  talkLink(): HTMLAnchorElement | null;
  /** Lay it out ahead of time, while the page is idle. */
  prepare(): readonly Task[];
}

interface FooterProps {
  /** `section` is set when the link was pressed from the keyboard, so focus can follow into it. */
  readonly onSeek: (time: number, section: FooterSection | null) => void;
  /** A layer of the build is to play as far as the thing hidden in it. */
  readonly onPlay: (layer: Layer) => void;
  /** Keyboard and touch keep the letters behind the photo shown; a mouse simply hovers. */
  readonly onPortraitLock: (locked: boolean) => void;
  /** Pressed with a mouse, the portrait goes to pieces. */
  readonly onPortraitBurst: () => void;
  readonly onLeave: () => void;
}

export const Footer = forwardRef<FooterHandle, FooterProps>(function Footer(
  { onSeek, onPlay, onPortraitLock, onPortraitBurst, onLeave },
  ref
) {
  const root = useRef<HTMLElement>(null);
  const talk = useRef<HTMLAnchorElement>(null);
  const items = useRef<(HTMLElement | null)[]>([]);
  const mark = useRef<HTMLSpanElement>(null);
  const shield = useRef<HTMLSpanElement>(null);
  const visible = useRef(false);
  const pointerType = useRef('mouse');
  const { status, times, run, copy } = useCopyEmail();
  const copied = status === 'copied';
  const answer = times > 1 ? 'And again' : 'Copied';
  /** The pointer is not on the address to say that it was copied, so the page says it. */
  const [aside, setAside] = useState(false);
  // The pointer rests on the address while its word changes.
  useEffect(lookAgain, [copied, answer]);
  const [locked, setLocked] = useState(false);

  const lock = (next: boolean) => {
    setLocked(next);
    onPortraitLock(next);
  };

  const go = (event: MouseEvent, section: FooterSection) => {
    event.preventDefault();
    // A click from the keyboard reports no pointer presses.
    onSeek(chapterTime[section], isKeyboardClick(event) ? section : null);
  };

  useImperativeHandle(ref, () => ({
    talkLink: () => talk.current,
    prepare: () => (root.current ? layOutAhead(root.current, all(root.current, ':scope > *')) : []),
    paint({ t, pointer, reducedMotion }) {
      const node = root.current;
      if (!node) return;
      const shown = segmentProgress(t, K.desc[0], K.desc[1]);
      visible.current = shown > 0;
      // Out of sight, its two thousand boxes are skipped, and nothing in it takes the pointer or the focus. With
      // `visibility` and `pointer-events`, which are inherited, every one of them was styled again on the very frame it
      // came in, and the letters on their way to the portrait stood still for it.
      style(node, 'contentVisibility', shown > 0 ? 'visible' : 'hidden');
      const reached = shown > 0.9;
      attribute(node, 'data-reached', String(reached));
      if (shown <= 0) return;
      if (shield.current) style(shield.current, 'visibility', reached ? 'hidden' : 'visible');
      // The blocks rise in turn as the skills fall into the footer.
      items.current.forEach((item, index) => {
        if (!item) return;
        const rise = easeInOutCubic(segmentProgress(t, K.desc[0] + index * 0.05, K.desc[1] + index * 0.03));
        style(item, 'opacity', segmentProgress(rise, 0, 0.6).toFixed(3));
        style(item, 'transform', `translateY(${((1 - rise) * (300 + index * 36)).toFixed(1)}px)`);
      });
      if (mark.current) {
        const up = easeOutCubic(segmentProgress(t, K.wm[0], K.wm[1]));
        // The letters stand behind the portrait, and shift against it with the pointer.
        const x = reducedMotion ? 0 : -pointer.smoothed.x * MARK_GIVES;
        // On a layer of its own: painted where it is, a line of it stayed behind at the edge it comes up from.
        const down = ((1 - up) * 104).toFixed(1);
        style(mark.current, 'transform', `translate3d(${x.toFixed(1)}px,${down}%,0) scaleX(1.32)`);
      }
    }
  }));

  const item = (index: number) => (node: HTMLElement | null) => {
    items.current[index] = node;
  };

  return (
    <footer id={READING_IDS.footer} ref={root} className="cin-foot">
      <h2 ref={item(0)} className="cin-foot-talk" data-reach>
        <a
          ref={talk}
          href={`mailto:${footer.email}`}
          title={`Email ${footer.email}`}
          aria-label={footer.heading}
          data-glass="caps"
          data-cursor={copied ? answer : undefined}
          data-hint={HIRE_HINT}
          data-hint-key="hire"
          // Without a mail program nothing opens, so the address is copied as well, and the page says so beside it.
          onClick={() => {
            setAside(true);
            void copy();
          }}>
          <RollText text={footer.heading} hover />
          <i aria-hidden="true">↗</i>
        </a>
      </h2>
      <div ref={item(1)} className="cin-foot-info">
        <div className="cin-foot-group" data-links>
          <span className="cin-foot-label">Reach me</span>
          <div className="cin-foot-copy">
            <button
              type="button"
              className="cin-foot-mail cin-foot-value"
              // The pointer says what a press does here, and then that it is done.
              data-cursor={copied ? answer : 'Copy'}
              title="Copy the email address"
              aria-label={`Copy ${footer.email}`}
              onClick={(event) => {
                setAside(isKeyboardClick(event));
                void copy();
              }}>
              <RollText text={footer.email} hover />
              {/* The block that shows what was copied; a new one for each press. */}
              {copied && <span key={times} className="copy-sweep" aria-hidden="true" />}
            </button>
            <span className="cin-foot-copied" data-shown={copied && aside} aria-hidden="true">
              <StepText key={run} text={answer} />
            </span>
          </div>
          <span className="cin-sr" role="status">
            {copied ? `${footer.email} copied${times > 1 ? ' again' : ''}` : ''}
          </span>
          <a className="cin-foot-value" href={footer.phoneHref} aria-label={footer.phone}>
            <RollText text={footer.phone} hover />
          </a>
          <RainButton city={footer.location} className="cin-foot-value" />
        </div>
        <div className="cin-foot-group" data-links>
          <span className="cin-foot-label">Elsewhere</span>
          {footer.elsewhere.map(([label, href]) => (
            <a key={href} className="cin-foot-value" href={href} target="_blank" rel="noreferrer" aria-label={label}>
              <RollText text={label} hover />
            </a>
          ))}
        </div>
      </div>
      <div className="cin-foot-mark" aria-hidden="true" translate="no">
        <span ref={mark}>MK</span>
      </div>
      <button
        type="button"
        className="cin-foot-reveal"
        data-glass="drop"
        data-hint="Press me"
        data-hint-key="face"
        data-secret="face"
        aria-pressed={locked}
        aria-label={locked ? 'Show the photo again' : 'Show the portrait in letters'}
        onPointerDown={(event: PointerEvent) => {
          pointerType.current = event.pointerType;
        }}
        onClick={(event) => {
          if (event.detail !== 0 && pointerType.current === 'mouse') {
            learnHint('face');
            onPortraitBurst();
            return;
          }
          lock(!locked);
        }}
        onBlur={() => {
          if (locked && pointerType.current === 'mouse') lock(false);
        }}
      />
      <nav ref={item(2)} className="cin-foot-nav" aria-label="Sections" data-links>
        <span className="cin-foot-label">On this page</span>
        {footer.navigation.map(([label, section]) => (
          <a
            key={section}
            className="cin-foot-value"
            href="#"
            aria-label={label}
            onClick={(event) => go(event, section)}>
            <RollText text={label} hover />
          </a>
        ))}
      </nav>
      <div ref={item(3)} className="cin-foot-bottom" data-reach>
        <NegativeSwitch line={footer.copyright} />
        <ExperienceSwitch className="cin-foot-switch" />
        <FooterClock visible={visible} />
        <SecretsCounter
          version="film"
          onReach={() => onSeek(chapterTime.contact, null)}
          onLeave={onLeave}
          places={{
            drop: () => onSeek(chapterTime.top, null),
            name: () => onSeek(chapterTime.top, null),
            table: () => onPlay(0),
            build: () => onPlay(3),
            stop: () => onSeek(STOP_T, null),
            cut: () => onSeek(WORD_T, null),
            strum: () => onSeek(chapterTime.skills, null),
            face: () => onSeek(chapterTime.contact, null),
            names: NAME_PAGE,
            turn: LOST_PAGE
          }}
        />
      </div>
      {/* Until it has come to rest, nothing in it can be pressed. */}
      <span ref={shield} className="cin-foot-shield" aria-hidden="true" />
    </footer>
  );
});
