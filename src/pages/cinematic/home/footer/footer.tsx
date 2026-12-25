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
import { HOME_TIMELINE as K, homeExternalTime } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';
import { LOST_PAGE, NAME_PAGE } from '@/lib/secrets';

import { type Chapter, chapterTime } from '../chapters';
import { opacity, style } from '../frame-dom';
import { READING_IDS } from '../reading-order';
import { FooterClock } from './footer-clock';

/** Where the tables hang and can be taken, where the build’s checks run, and where the paragraph has been read to its full stop. */
const TABLES_T = homeExternalTime(2.15);
const BUILD_T = homeExternalTime(6.8);
const STOP_T = homeExternalTime(12.46);

/** How far the footer's letters shift with the pointer, in the stage's units. */
const MARK_GIVES = 22;

export type FooterSection = Exclude<Chapter, 'contact'>;

export interface FooterHandle {
  paint(frame: HomeFrame): void;
  /** The email link under "Let's talk", where the contact skip link puts focus. */
  talkLink(): HTMLAnchorElement | null;
}

interface FooterProps {
  /** `section` is set when the link was pressed from the keyboard, so focus can follow into it. */
  readonly onSeek: (outerTime: number, section: FooterSection | null) => void;
  /** Keyboard and touch keep the letters behind the photo shown; a mouse simply hovers. */
  readonly onPortraitLock: (locked: boolean) => void;
  readonly onLeave: () => void;
}

export const Footer = forwardRef<FooterHandle, FooterProps>(function Footer({ onSeek, onPortraitLock, onLeave }, ref) {
  const root = useRef<HTMLElement>(null);
  const talk = useRef<HTMLAnchorElement>(null);
  const items = useRef<(HTMLElement | null)[]>([]);
  const mark = useRef<HTMLSpanElement>(null);
  const visible = useRef(false);
  const pointerType = useRef('mouse');
  const { status, times, run, copy } = useCopyEmail();
  const copied = status === 'copied';
  const answer = times > 1 ? 'And again' : 'Copied';
  const [keyed, setKeyed] = useState(false);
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
    onSeek(chapterTime[section], event.detail === 0 ? section : null);
  };

  useImperativeHandle(ref, () => ({
    talkLink: () => talk.current,
    paint({ t, pointer, reducedMotion }) {
      const node = root.current;
      if (!node) return;
      const shown = segmentProgress(t, K.desc[0], K.desc[1]);
      visible.current = shown > 0;
      opacity(node, shown > 0 ? 1 : 0);
      style(node, 'pointerEvents', shown > 0.9 ? 'auto' : 'none');
      if (shown <= 0) return;
      // The blocks rise in turn as the skills fall into the footer.
      items.current.forEach((item, index) => {
        if (!item) return;
        const rise = easeInOutCubic(segmentProgress(t, K.desc[0] + index * 0.05, K.desc[1] + index * 0.03));
        opacity(item, segmentProgress(rise, 0, 0.6));
        style(item, 'transform', `translateY(${((1 - rise) * (300 + index * 36)).toFixed(1)}px)`);
      });
      if (mark.current) {
        const up = easeOutCubic(segmentProgress(t, K.wm[0], K.wm[1]));
        // The letters stand behind the portrait, and shift against it with the pointer.
        const x = reducedMotion ? 0 : -pointer.smoothed.x * MARK_GIVES;
        style(mark.current, 'transform', `translate(${x.toFixed(1)}px,${((1 - up) * 104).toFixed(1)}%) scaleX(1.32)`);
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
          data-glass="caps">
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
                setKeyed(event.detail === 0);
                void copy();
              }}>
              <RollText text={footer.email} hover />
              {/* The block that shows what was copied; a new one for each press. */}
              {copied && <span key={times} className="copy-sweep" aria-hidden="true" />}
            </button>
            {/* Without a pointer there, the page says it itself. */}
            <span className="cin-foot-copied" data-shown={copied && keyed} aria-hidden="true">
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
      <div className="cin-foot-mark" aria-hidden="true">
        <span ref={mark}>MK</span>
      </div>
      <button
        type="button"
        className="cin-foot-reveal"
        data-glass="drop"
        aria-pressed={locked}
        aria-label={locked ? 'Show the photo again' : 'Show the portrait in letters'}
        onPointerDown={(event: PointerEvent) => {
          pointerType.current = event.pointerType;
        }}
        onClick={(event) => {
          if (event.detail !== 0 && pointerType.current === 'mouse') return;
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
            name: () => onSeek(chapterTime.top, null),
            table: () => onSeek(TABLES_T, null),
            build: () => onSeek(BUILD_T, null),
            stop: () => onSeek(STOP_T, null),
            names: NAME_PAGE,
            turn: LOST_PAGE,
            idle: () => undefined
          }}
        />
      </div>
    </footer>
  );
});
