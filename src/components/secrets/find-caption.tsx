import './find-caption.css';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { stepIn, stepOut } from '@/lib/cinematic/letter-roll';
import type { Point } from '@/lib/cinematic/types';
import { hasKeyboard, reducedMotion } from '@/lib/media';
import { foundSecrets, type SecretId, SECRETS, secretsFor } from '@/lib/secrets';

import { pageBusy } from './page-busy';
import { StepText } from './step-text';
import { cornerOpen, currentVersion, footCounts, idling } from './switches';

/** What the visitor just did is seen first; its caption follows. */
const AFTER_MS = 650;
const LOOK_AGAIN_MS = 250;
const SHOWN_MS = 2600;
const COUNT_AT_MS = 620;
const LEAVE_MS = 460;
/** Its way into the corner, where the count stays. */
const FLIES_MS = 620;
/** A caption this near the pointer moves to the other end of the window. */
const CLEAR = { across: 260, up: 170 } as const;

/** A caption covers this much of the foot of the window: its middle is so far up, and it reaches so far each way. */
const FOOT = { up: 50, across: 105, over: 10 } as const;
/** Links and buttons lower than this are stepped over; a taller one is a picture, and is only covered for a moment. */
const LOW = 80;

interface Caption {
  readonly words: string;
  readonly count: number;
  readonly total: number;
  readonly place: 'top' | 'bottom';
  /** How far it is lifted off the foot, in pixels, to leave the links there free. */
  readonly lift: number;
}

const words = (id: SecretId) => SECRETS.find((secret) => secret.id === id)?.found ?? '';

const placeFor = ({ x, y }: Point): Caption['place'] =>
  y > innerHeight - CLEAR.up && Math.abs(x - innerWidth / 2) < CLEAR.across ? 'top' : 'bottom';

const linksAt = (y: number) =>
  [-1, 0, 1].flatMap((side) => {
    const link = document.elementFromPoint(innerWidth / 2 + side * FOOT.across, y)?.closest('a,button');
    return link ? [link.getBoundingClientRect()] : [];
  });
/** Over the links that are at the foot of the window, if there is room there. */
function liftOver(): number {
  const low = linksAt(innerHeight - FOOT.up).filter(({ height }) => height < LOW);
  if (!low.length) return 0;
  const lift = innerHeight - Math.min(...low.map(({ top }) => top)) + FOOT.over;
  return linksAt(innerHeight - lift - FOOT.up / 2).length ? 0 : lift;
}

/** Sends the line into the corner of the window, as small as the count there. False where the count is not wanted. */
function flyToCorner(node: HTMLElement) {
  const corner = document.querySelector('.finds-count')?.getBoundingClientRect();
  if (!corner?.width || footCounts.get()) return false;
  const line = node.getBoundingClientRect();
  const across = corner.right - corner.width / 2 - line.left - line.width / 2;
  const down = corner.top + corner.height / 2 - line.top - line.height / 2;
  const size = corner.height / line.height;
  // It falls into the corner: across at an even pace, and down ever quicker.
  const to = { transform: `translateX(-50%) scale(${size * 0.9})` };
  node.style.animation = 'none';
  node.style.clipPath = 'none';
  const timing = { duration: FLIES_MS, fill: 'forwards' } as const;
  node.animate([{ transform: 'translateX(-50%)' }, to], { ...timing, easing: 'ease-in' });
  node.animate([{ translate: '0 0' }, { translate: `${across}px 0` }], { ...timing, easing: 'ease-in-out' });
  node.animate([{ marginBottom: '0' }, { marginBottom: `${-down}px` }], {
    ...timing,
    easing: 'cubic-bezier(.5,-.35,.75,.6)'
  });
  const words = node.firstElementChild;
  words?.animate([{ opacity: 1 }, { opacity: 0, offset: 0.7 }, { opacity: 0 }], timing);
  return true;
}

/**
 * Says what was just found and how many that makes, for a moment, and goes into the corner of the window, where the
 * count stays (corner.tsx). Several together take turns; one found behind a
 * loader or a dialog, or by a visitor who is away, waits for them.
 */
export const FindCaption = ({
  news,
  pointer,
  onSaid
}: {
  news: readonly SecretId[];
  pointer: () => Point;
  /** So many of them have been said, and are in the corner now. */
  onSaid: (count: number) => void;
}) => {
  const [caption, setCaption] = useState<Caption | null>(null);
  const [counted, setCounted] = useState(false);
  const next = useRef(0);
  const line = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (caption || next.current >= news.length) return;
    let timer = 0;
    const look = () => {
      if (pageBusy() || idling.get() || cornerOpen.get() || document.hidden) {
        timer = window.setTimeout(look, LOOK_AGAIN_MS);
        return;
      }
      const index = next.current++;
      const have = foundSecrets();
      setCounted(false);
      setCaption({
        words: words(news[index]),
        count: have.length - (news.length - 1 - index),
        total: secretsFor(currentVersion(), hasKeyboard(), have).length,
        place: placeFor(pointer()),
        lift: liftOver()
      });
    };
    timer = window.setTimeout(look, AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [news, caption, pointer]);

  useLayoutEffect(() => {
    const node = line.current;
    if (!caption || !node) return;
    const still = reducedMotion();
    const letters = Array.from(node.querySelectorAll<HTMLElement>('.roll-ch'));
    if (!still) stepIn(letters, { stagger: 15, duration: 560 });
    const count = window.setTimeout(() => setCounted(true), still ? 0 : COUNT_AT_MS);
    let gone = 0;
    const leave = window.setTimeout(() => {
      const flies = !still && caption.place === 'bottom' && flyToCorner(node);
      if (!still && !flies) {
        node.dataset.leaving = 'true';
        stepOut(Array.from(node.querySelectorAll<HTMLElement>('.roll-ch')), { stagger: 6, duration: 300 });
      }
      gone = window.setTimeout(
        () => {
          setCaption(null);
          onSaid(next.current);
        },
        still ? 0 : flies ? FLIES_MS : LEAVE_MS
      );
    }, SHOWN_MS);
    return () => {
      window.clearTimeout(count);
      window.clearTimeout(leave);
      window.clearTimeout(gone);
    };
  }, [caption, onSaid]);

  return (
    <>
      {caption && (
        <p
          ref={line}
          className="find-caption"
          data-place={caption.place}
          style={caption.lift && caption.place === 'bottom' ? { bottom: caption.lift } : undefined}
          aria-hidden="true">
          <RollText text={caption.words} />
          <span className="find-count">
            <StepText text={`${counted ? caption.count : caption.count - 1} / ${caption.total}`} />
          </span>
        </p>
      )}
      <p className="find-status" role="status">
        {caption ? `${caption.words}. ${caption.count} of ${caption.total} found.` : ''}
      </p>
    </>
  );
};
