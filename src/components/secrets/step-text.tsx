import './controls.css';

import { useLayoutEffect, useRef } from 'react';

import { lookAgain } from '@/components/motion/look-again';
import { RollText } from '@/components/motion/roll-text';
import { stepIn, stepOut } from '@/lib/cinematic/letter-roll';
import { reducedMotion } from '@/lib/media';
import { cn } from '@/lib/utils';

const STAGGER_MS = 14;
const STEP_MS = 520;

/**
 * Words that change with the site's letter step: the old letters go up out of their line while the new ones come up
 * into it. Where only a digit differs, only the digit steps.
 */
export const StepText = ({ text, hover, className }: { text: string; hover?: boolean; className?: string }) => {
  const root = useRef<HTMLSpanElement>(null);
  const before = useRef(text);

  useLayoutEffect(() => {
    const line = root.current;
    const old = before.current;
    before.current = text;
    if (!line || old === text) return;
    // The pointer's glass is round the words, and they are of another length now.
    lookAgain();
    if (reducedMotion()) return;
    const letters = Array.from(line.querySelectorAll<HTMLElement>('.roll-ch'));
    const alike = old.length === text.length;
    const stays = (i: number) => alike && old[i] === text[i];

    // The old letters are a copy of the new line's own markup, laid over it until they have left.
    const ghost = document.createElement('span');
    ghost.className = 'roll step-text-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    Array.from(old).forEach((letter, i) => {
      const piece = document.createElement('span');
      piece.className = 'roll-ch';
      piece.dataset.piece = letter;
      if (stays(i)) piece.style.visibility = 'hidden';
      ghost.append(piece);
    });
    line.append(ghost);
    stepOut(Array.from(ghost.children) as HTMLElement[], { stagger: STAGGER_MS, duration: STEP_MS });
    const arriving = stepIn(
      letters.filter((_, i) => !stays(i)),
      { stagger: STAGGER_MS, duration: STEP_MS }
    );
    const timer = window.setTimeout(
      () => {
        ghost.remove();
        lookAgain();
      },
      STEP_MS + STAGGER_MS * old.length
    );
    return () => {
      window.clearTimeout(timer);
      ghost.remove();
      for (const animation of arriving) animation.cancel();
    };
  }, [text]);

  return (
    <span ref={root} className={cn('step-text', className)}>
      <RollText text={text} hover={hover} />
    </span>
  );
};
