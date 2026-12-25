import './find-caption.css';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { stepIn, stepOut } from '@/lib/cinematic/letter-roll';
import type { Point } from '@/lib/cinematic/types';
import { hasKeyboard, reducedMotion } from '@/lib/media';
import { foundSecrets, type SecretId, SECRETS, secretsFor } from '@/lib/secrets';

import { pageBusy } from './page-busy';
import { StepText } from './step-text';
import { currentVersion, idling } from './switches';

/** What the visitor just did is seen first; its caption follows. */
const AFTER_MS = 650;
const LOOK_AGAIN_MS = 250;
const SHOWN_MS = 2600;
const COUNT_AT_MS = 620;
const LEAVE_MS = 460;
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

/**
 * Says what was just found and how many that makes, for a moment. Several together take turns; one found behind a
 * loader or a dialog, or by a visitor who is away, waits for them.
 */
export const FindCaption = ({ news, pointer }: { news: readonly SecretId[]; pointer: () => Point }) => {
  const [caption, setCaption] = useState<Caption | null>(null);
  const [counted, setCounted] = useState(false);
  const next = useRef(0);
  const line = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (caption || next.current >= news.length) return;
    let timer = 0;
    const look = () => {
      if (pageBusy() || idling.get() || document.hidden) {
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
    const leave = window.setTimeout(() => {
      if (still) return;
      node.dataset.leaving = 'true';
      stepOut(Array.from(node.querySelectorAll<HTMLElement>('.roll-ch')), { stagger: 6, duration: 300 });
    }, SHOWN_MS);
    const gone = window.setTimeout(() => setCaption(null), SHOWN_MS + (still ? 0 : LEAVE_MS));
    return () => {
      window.clearTimeout(count);
      window.clearTimeout(leave);
      window.clearTimeout(gone);
    };
  }, [caption]);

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
