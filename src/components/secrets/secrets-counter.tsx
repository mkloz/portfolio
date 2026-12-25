import './controls.css';
import './secrets-counter.css';

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { footer } from '@/data/cinematic/home-copy';
import { hasKeyboard, reducedMotion } from '@/lib/media';
import { askedFor, countWords, type Secret, type SecretId, secretsFor, useFoundSecrets } from '@/lib/secrets';
import { cn } from '@/lib/utils';

import { Line, type Place } from './find-line';
import { pageBusy } from './page-busy';
import { showWay } from './show-way';
import { StepText } from './step-text';
import { listAsked, takeAsked } from './switches';

/** The film scrolled this far, in pixels, is on its way elsewhere, and the list closes. */
const SCROLLED_AWAY = 60;

/** In the simple version closing moves the page, so what was pressed outside gets its click first. */
const CLICK_MS = 80;

/** How often to look whether the footer has arrived, and when to give up. */
const ARRIVED_MS = 100;
const ARRIVES_IN = 60;

const clueFor = (secret: Secret, version: 'film' | 'simple') => (version === 'simple' && secret.simply) || secret.clue;

/**
 * The count of what has been found, in the small print of both footers. It opens a list: what was found, and how to
 * find each of the rest. Each line is a link straight to the thing: the page or the film goes there, and a dot flies to
 * it and picks it out (lead.ts). The links can be opened anywhere, and lead there from a fresh page too.
 */
export const SecretsCounter = ({
  version,
  places,
  onReach,
  onLeave,
  className
}: {
  version: 'film' | 'simple';
  /** Where a secret is, when it is not in sight of the list: another page, or a way to go there. */
  places: Partial<Record<SecretId, Place>>;
  /** Goes to the list itself. */
  onReach: () => void;
  /** In the film, before another page opens. */
  onLeave?: () => void;
  className?: string;
}) => {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [keyboard] = useState(() => version === 'film' || hasKeyboard());
  const found = useFoundSecrets();
  const secrets = secretsFor(version, keyboard, found);
  const all = found.length === secrets.length;

  const asked = listAsked.use();
  useEffect(() => {
    if (!asked || version !== 'film') return;
    let left = ARRIVES_IN;
    const look = window.setInterval(() => {
      const footer = root.current?.closest<HTMLElement>('footer');
      const there = footer?.dataset.reached === 'true';
      if (!there && left-- > 0) return;
      listAsked.set(false);
      if (!there) return;
      // Asked for with the keyboard, it goes on from here.
      const keyboard = document.activeElement?.matches(':focus-visible');
      setOpen(true);
      if (keyboard) button.current?.focus({ preventScroll: true });
    }, ARRIVED_MS);
    return () => window.clearInterval(look);
  }, [asked, version]);

  // The page was opened by the link to one of them.
  const goTo = useEffectEvent((id: SecretId) => {
    const place = places[id];
    if (typeof place === 'function' && id !== 'idle') place();
    else {
      onReach();
      if (version === 'film') listAsked.set(true);
      else setOpen(true);
    }
    showWay(id, null);
  });
  useEffect(() => {
    if (!askedFor(window.location.hash)) return;
    const look = window.setInterval(() => {
      if (pageBusy()) return;
      window.clearInterval(look);
      const id = takeAsked();
      if (id) goTo(id);
    }, ARRIVED_MS);
    return () => window.clearInterval(look);
  }, []);

  useEffect(() => {
    if (!open) return;
    const from = window.scrollY;
    const close = () => setOpen(false);
    const pressed = version === 'film' ? 'pointerdown' : 'pointerup';
    let timer = 0;
    const onPress = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || root.current?.contains(event.target)) return;
      if (version === 'film') close();
      else timer = window.setTimeout(close, CLICK_MS);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (root.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true });
      close();
    };
    const onScroll = () => {
      if (Math.abs(window.scrollY - from) > SCROLLED_AWAY) close();
    };
    window.addEventListener(pressed, onPress);
    window.addEventListener('keydown', onKey);
    if (version === 'film') window.addEventListener('scroll', onScroll, { passive: true });
    else {
      list.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'instant' : 'smooth' });
    }
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(pressed, onPress);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, [open, version]);

  return (
    <div
      ref={root}
      className={`secrets secrets--${version}`}
      data-open={open}
      onBlur={(event) => {
        // Tabbing on past the film's list leaves it. In the page the list is only another row on the way.
        if (version === 'film' && event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false);
      }}>
      <button
        ref={button}
        type="button"
        className={cn('quiet-control', className)}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((was) => !was)}>
        <StepText text={open ? 'Close' : countWords(found.length, secrets.length)} hover />
      </button>
      <div ref={list} id={id} className="secrets-list" data-links>
        <div className="secrets-room">
          <div className="secrets-body">
            <p className="secrets-tally">
              <span aria-hidden="true">
                <StepText text={`${found.length} / ${secrets.length}`} />
              </span>
              <span className="sr-only">{`${found.length} of ${secrets.length} found`}</span>
            </p>
            <div>
              {!all && <p className="secrets-way">Pick one and I&apos;ll take you there.</p>}
              <ul>
                {secrets.map((secret) => {
                  const have = found.includes(secret.id);
                  return (
                    <li key={secret.id} data-found={have}>
                      <span className="sr-only">{have ? 'Found: ' : 'Clue: '}</span>
                      <Line
                        id={secret.id}
                        words={have ? secret.found : clueFor(secret, version)}
                        place={places[secret.id]}
                        open={open}
                        onLeave={onLeave}
                      />
                    </li>
                  );
                })}
              </ul>
              {all && (
                <p className="secrets-end">
                  That&apos;s all of them. You check everything.
                  <br />
                  <a href={`mailto:${footer.email}`} aria-label="We should talk">
                    <RollText text="We should talk ↗" hover />
                  </a>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
