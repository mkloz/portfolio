import { Fragment, useContext, useLayoutEffect, useRef } from 'react';

import { MotionContext } from '@/experience/experience-context';
import { stepIn } from '@/lib/cinematic/letter-roll';

import { isFlying } from './project-flight';
import { RollText } from './roll-text';

/** The whole title arrives within this, however long it is. */
const SPREAD_MS = 420;
const LETTER_GAP_MS = 34;

/**
 * A heading's words. In the animated version its letters step up into their line, one after another, the first time
 * the heading comes into view; the simple version shows plain text, or, `split`, the same letters standing still.
 */
export function StepTitle({ text, split = false }: { text: string; split?: boolean }) {
  const motion = useContext(MotionContext);
  const root = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const node = root.current;
    // A name in flight lands on its heading by itself.
    if (!node || isFlying()) return;
    const letters = Array.from(node.querySelectorAll<HTMLElement>('.roll-ch'));
    // The loader opens onto the first screen, so what stands there is in place already.
    let opening = !!node.closest('[inert]');
    if (!opening) node.dataset.waiting = '';
    const observer = new IntersectionObserver(
      ([entry]) => {
        const behindLoader = opening;
        opening = false;
        if (!entry.isIntersecting) {
          node.dataset.waiting = '';
          return;
        }
        observer.disconnect();
        delete node.dataset.waiting;
        if (!behindLoader) stepIn(letters, { stagger: Math.min(LETTER_GAP_MS, SPREAD_MS / letters.length) });
      },
      { rootMargin: '0px 0px -10% 0px' }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      delete node.dataset.waiting;
    };
  }, [motion, text]);

  if (!motion) return split ? <RollText text={text} /> : text;
  return (
    <span ref={root} className="step-title">
      {text.split(' ').map((word, i) => (
        <Fragment key={word}>
          {i > 0 && ' '}
          <RollText text={word} />
        </Fragment>
      ))}
    </span>
  );
}
