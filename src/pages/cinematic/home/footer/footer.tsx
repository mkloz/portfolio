import './footer.css';

import type { MouseEvent, PointerEvent } from 'react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { footer } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { easeInOutCubic, easeOutCubic, segmentProgress } from '@/lib/cinematic/easing';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

import { content, opacity, style } from '../frame-dom';
import { READING_IDS } from '../reading-order';

// Where each "On this page" link lands, in outer scene time (the prototype's GO table).
const SECTION_TIME = { process: 1.3, work: 9.2, skills: 15.3, top: 0 } as const;
export type FooterSection = keyof typeof SECTION_TIME;
const COPIED_MS = 1800;
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

export interface FooterHandle {
  paint(frame: HomeFrame<unknown>): void;
  /** The email link under "Let's talk", where the contact skip link puts focus. */
  talkLink(): HTMLAnchorElement | null;
}

interface FooterProps {
  /** `section` is set when the link was pressed from the keyboard, so focus can follow into it. */
  readonly onSeek: (outerTime: number, section: FooterSection | null) => void;
  /** Keyboard and touch keep the letters behind the photo shown; a mouse simply hovers. */
  readonly onPortraitLock: (locked: boolean) => void;
}

export const Footer = forwardRef<FooterHandle, FooterProps>(function Footer({ onSeek, onPortraitLock }, ref) {
  const root = useRef<HTMLElement>(null);
  const talk = useRef<HTMLAnchorElement>(null);
  const items = useRef<(HTMLElement | null)[]>([]);
  const mark = useRef<HTMLSpanElement>(null);
  const visible = useRef(false);
  const pointerType = useRef('mouse');
  const timeText = useRef<HTMLSpanElement>(null);
  const [firstTime] = useState(() => clock.format(new Date()));
  const [copied, setCopied] = useState(false);
  const [locked, setLocked] = useState(false);

  // The clock ticks by writing its own text: as state, each second re-rendered the whole footer and its links.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (visible.current && timeText.current) content(timeText.current, clock.format(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const lock = (next: boolean) => {
    setLocked(next);
    onPortraitLock(next);
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(footer.email);
      setCopied(true);
    } catch {
      window.location.href = `mailto:${footer.email}`;
    }
  };

  const go = (event: MouseEvent, section: FooterSection) => {
    event.preventDefault();
    // A click from the keyboard reports no pointer presses.
    onSeek(SECTION_TIME[section], event.detail === 0 ? section : null);
  };

  useImperativeHandle(ref, () => ({
    talkLink: () => talk.current,
    paint({ t }) {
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
        style(mark.current, 'transform', `translateY(${((1 - up) * 104).toFixed(1)}%) scaleX(1.32)`);
      }
    }
  }));

  const item = (index: number) => (node: HTMLElement | null) => {
    items.current[index] = node;
  };

  return (
    <footer id={READING_IDS.footer} ref={root} className="cin-foot">
      <h2 ref={item(0)} className="cin-foot-talk">
        <a ref={talk} href={`mailto:${footer.email}`} title={`Email ${footer.email}`} aria-label={footer.heading}>
          <RollText text={footer.heading} hover />
          <i aria-hidden="true">↗</i>
        </a>
      </h2>
      <div ref={item(1)} className="cin-foot-info">
        <div className="cin-foot-group">
          <span className="cin-foot-label">Reach me</span>
          <button
            type="button"
            className="cin-foot-mail"
            data-copied={copied}
            data-cursor={copied ? 'Copied' : 'Copy'}
            title="Copy the email address"
            aria-label={footer.email}
            onClick={() => void copyEmail()}>
            <span className="cin-foot-value">
              <RollText text={footer.email} hover />
            </span>
            <span className="cin-foot-copied" aria-live="polite">
              {copied ? 'Copied to the clipboard' : ''}
            </span>
          </button>
          <a className="cin-foot-value" href={footer.phoneHref} aria-label={footer.phone}>
            <RollText text={footer.phone} hover />
          </a>
          <span className="cin-foot-value">{footer.location}</span>
        </div>
        <div className="cin-foot-group">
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
      <nav ref={item(2)} className="cin-foot-nav" aria-label="Sections">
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
      <div ref={item(3)} className="cin-foot-bottom">
        <span>{footer.copyright}</span>
        <ExperienceSwitch className="cin-foot-switch" />
        <span>
          Manchester <span ref={timeText}>{firstTime}</span>
        </span>
      </div>
    </footer>
  );
});
