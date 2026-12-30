import { useEffect, useState } from 'react';

import { Link } from '@/components/common/link';
import { isKeyboardClick, isPlainClick } from '@/lib/plain-click';
import { preloadPortfolioRoute } from '@/lib/route-preload';
import { findHash, type SecretId } from '@/lib/secrets';
import { dipToBlack } from '@/lib/view-transition';

import { showWay } from './show-way';
import { StepText } from './step-text';
import { IDLE_MS, onAnything } from './stillness';
import { type Place, pressPoint } from './switches';

/** How often the count of the seconds is looked at. */
const COUNT_MS = 250;

/** The keys that open the browser's console. */
const consoleKeys = () => {
  if (!/Mac/.test(navigator.userAgent)) return 'F12';
  if (/Firefox/.test(navigator.userAgent)) return '⌥⌘K';
  return /Chrome/.test(navigator.userAgent) ? '⌥⌘J' : '⌥⌘C';
};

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

/** Pressed, it asks for the word itself. */
const HireLine = ({ words }: { words: string }) => {
  const [told, setTold] = useState(false);
  return (
    <button type="button" onClick={() => setTold(true)}>
      <StepText text={told ? 'Go on, type it.' : words} hover />
    </button>
  );
};

/** One of them, found or not: a link straight to the thing. */
export const Line = ({
  id,
  words,
  place,
  open,
  beside,
  onGo,
  onLeave
}: {
  id: SecretId;
  words: string;
  place?: Place;
  open: boolean;
  /** On this page, with nowhere to go first. */
  beside: readonly SecretId[];
  /** The visitor is on the way there. */
  onGo?: () => void;
  onLeave?: () => void;
}) => {
  if (id === 'idle') return <StillLine words={words} on={open} />;
  if (id === 'hire') return <HireLine words={words} />;
  if (id === 'console') return <ConsoleLine words={words} />;
  const label = <StepText text={words} hover />;
  if (id === 'paper')
    return (
      <button
        type="button"
        onClick={() => {
          onGo?.();
          window.print();
        }}>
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
      <Link to={to} routeTransition={onLeave && leave} onClick={onGo}>
        {label}
      </Link>
    );
  }
  // Found in the other version, which has it.
  if (!place && !beside.includes(id)) return label;
  return (
    <a
      href={`/${findHash(id)}`}
      onClick={(event) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        onGo?.();
        place?.();
        showWay(id, pressPoint(event), isKeyboardClick(event));
      }}>
      {label}
    </a>
  );
};
