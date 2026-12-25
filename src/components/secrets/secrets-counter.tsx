import './controls.css';
import './secrets-counter.css';

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';

import { Link } from '@/components/common/link';
import { RollText } from '@/components/motion/roll-text';
import { footer } from '@/data/cinematic/home-copy';
import type { Point } from '@/lib/cinematic/types';
import { preloadPortfolioRoute } from '@/lib/route-preload';
import { askedFor, countWords, findHash, type Secret, type SecretId, secretsFor, useFoundSecrets } from '@/lib/secrets';
import { cn } from '@/lib/utils';
import { dipToBlack } from '@/lib/view-transition';

import { pageBusy } from './page-busy';
import { StepText } from './step-text';
import { IDLE_MS, onAnything } from './stillness';
import { hasKeyboard, listAsked, pressPoint, reducedMotion, takeAsked } from './switches';

/** The film scrolled this far, in pixels, is on its way elsewhere, and the list closes. */
const SCROLLED_AWAY = 60;

/** In the simple version closing moves the page, so what was pressed outside gets its click first. */
const CLICK_MS = 80;

/** How often to look whether the footer has arrived, and when to give up. */
const ARRIVED_MS = 100;
const ARRIVES_IN = 60;

/** How often the count of the seconds is looked at. */
const COUNT_MS = 250;

/** The keys that open the browser's console. */
const consoleKeys = () => {
  if (!/Mac/.test(navigator.userAgent)) return 'F12';
  if (/Firefox/.test(navigator.userAgent)) return '⌥⌘K';
  return /Chrome/.test(navigator.userAgent) ? '⌥⌘J' : '⌥⌘C';
};

/** Shows where it is, from the line that was pressed, or from the top of the window. */
const showWay = (id: SecretId, at: Point | null, keyboard = false) =>
  void import('./lead').then(({ lead }) => lead(id, at, keyboard));
/** In sight of the list, so there is nowhere to go first. */
const BESIDE: readonly SecretId[] = ['rain', 'negative'];

const clueFor = (secret: Secret, version: 'film' | 'simple') => (version === 'simple' && secret.simply) || secret.clue;

/** Pressed, it counts the time without a mouse, and starts again whenever the mouse moves. */
const StillLine = ({ words, on }: { words: string; on: boolean }) => {
  const [left, setLeft] = useState(0);
  const counting = on && left > 0;
  useEffect(() => {
    if (!counting) return;
    let since = performance.now();
    const look = () => setLeft(Math.max(1, Math.ceil((IDLE_MS - (performance.now() - since)) / 1000)));
    const forget = onAnything(() => {
      since = performance.now();
    });
    const timer = window.setInterval(look, COUNT_MS);
    return () => {
      forget();
      window.clearInterval(timer);
    };
  }, [counting]);
  return (
    <button type="button" onClick={() => setLeft(IDLE_MS / 1000)}>
      <StepText text={counting ? `Now let go of the mouse. ${left}` : words} hover />
    </button>
  );
};

/** Pressed, it says how to open the console here. */
const ConsoleLine = ({ words }: { words: string }) => {
  const [told, setTold] = useState(false);
  return (
    <button type="button" onClick={() => setTold(true)}>
      <StepText text={told ? `${consoleKeys()} opens it. Type kloz() there.` : words} hover />
    </button>
  );
};

type Place = string | (() => void);

/** One of them, found or not: a link straight to the thing. */
const Line = ({
  id,
  words,
  place,
  open,
  onLeave
}: {
  id: SecretId;
  words: string;
  place?: Place;
  open: boolean;
  onLeave?: () => void;
}) => {
  if (id === 'idle' && place) return <StillLine words={words} on={open} />;
  if (id === 'console') return <ConsoleLine words={words} />;
  const label = <StepText text={words} hover />;
  if (id === 'paper')
    return (
      <button type="button" onClick={() => window.print()}>
        {label}
      </button>
    );
  // Another page shows it by itself once it is there.
  if (typeof place === 'string') {
    const to = id === 'turn' ? place : place + findHash(id);
    // Out of the film the way is through black, as it is between the animated version's pages.
    const leave = (go: () => void) =>
      dipToBlack(
        () => {
          onLeave?.();
          go();
        },
        preloadPortfolioRoute(to, true)
      );
    return (
      <Link to={to} routeTransition={onLeave && leave}>
        {label}
      </Link>
    );
  }
  // Found in the other version, which has it.
  if (!place && !BESIDE.includes(id)) return label;
  return (
    <a
      href={`/${findHash(id)}`}
      onClick={(event) => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        place?.();
        showWay(id, pressPoint(event), event.detail === 0);
      }}>
      {label}
    </a>
  );
};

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
      const there = footer?.style.pointerEvents === 'auto';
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
      data-all={all}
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
              <span className="secrets-hidden">{`${found.length} of ${secrets.length} found`}</span>
            </p>
            <div>
              {!all && <p className="secrets-way">Pick one and I&apos;ll take you there.</p>}
              <ul>
                {secrets.map((secret) => {
                  const have = found.includes(secret.id);
                  return (
                    <li key={secret.id} data-found={have}>
                      <span className="secrets-hidden">{have ? 'Found: ' : 'Clue: '}</span>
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
