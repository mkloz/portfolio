import './wrong-turn.css';

import { useContext, useLayoutEffect, useRef } from 'react';

import { StepTitle } from '@/components/motion/step-title';
import { whenOpen } from '@/components/motion/when-open';
import { MotionContext } from '@/experience/experience-context';
import { learnHint } from '@/lib/hints';
import { findSecret } from '@/lib/secrets';

import { type Ball, createBall } from './ball';
import { driveWord } from './word-drive';

/** The letters step into the heading first; then the full stop falls in after them. */
const STOP_FALLS_MS = 620;
/** How far the word pushes the full stop ahead of it before the corner, in em. */
const PUSH = 1.9;

/** The heading's second line. The word takes a wrong turn when pointed at or tapped, and the full stop can be kicked. */
export function WrongTurn() {
  const motion = useContext(MotionContext);
  const word = useRef<HTMLSpanElement>(null);
  const place = useRef<HTMLSpanElement>(null);
  const stop = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const [turn, home, node] = [word.current, place.current, stop.current];
    if (!turn || !home || !node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let driving = false;
    let clear = true;
    let gone = false;
    const ball: Ball = createBall(home, node, () => clear);

    const drive = async () => {
      const letters = Array.from(turn.querySelectorAll<HTMLElement>('.roll-ch'));
      // Not while the letters are still stepping into the heading.
      if (driving || letters.some((letter) => letter.getAnimations().length)) return;
      driving = true;
      clear = false;
      turn.dataset.driving = '';
      ball.push(PUSH);
      await driveWord(letters, () => {
        clear = true;
      });
      clear = true;
      driving = false;
      if (!gone) delete turn.dataset.driving;
    };
    const kick = (from?: { x: number; y: number }) => {
      ball.kick(from);
      learnHint('stop');
      findSecret('stop');
    };

    let timer = 0;
    const cancel = motion
      ? whenOpen(node, () => {
          node.style.visibility = 'hidden';
          timer = window.setTimeout(() => {
            node.style.visibility = '';
            ball.drop();
          }, STOP_FALLS_MS);
        })
      : undefined;
    // Behind the loader it is not there yet either.
    if (motion) node.style.visibility = 'hidden';

    // A mouse kicks as it presses, a finger as it lifts, so a scroll that starts on the full stop does not kick it.
    let pressed = false;
    const onPress = (event: PointerEvent) => {
      pressed = event.pointerType === 'mouse' && event.button === 0;
      if (pressed) kick({ x: event.clientX, y: event.clientY });
    };
    const onClick = (event: MouseEvent) => {
      if (!pressed) kick({ x: event.clientX, y: event.clientY });
      pressed = false;
    };
    const onPoint = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') void drive();
    };
    const onTap = () => void drive();
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') ball.follow(event);
    };
    // On the keyboard, the full stop is its own key.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '.' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) kick();
    };
    node.addEventListener('pointerdown', onPress);
    node.addEventListener('click', onClick);
    turn.addEventListener('pointerenter', onPoint);
    turn.addEventListener('click', onTap);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      gone = true;
      cancel?.();
      window.clearTimeout(timer);
      ball.dispose();
      node.removeEventListener('pointerdown', onPress);
      node.removeEventListener('click', onClick);
      turn.removeEventListener('pointerenter', onPoint);
      turn.removeEventListener('click', onTap);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKey);
    };
  }, [motion]);

  return (
    <span className="wrong-turn">
      <span ref={word} className="wrong-turn-word">
        <StepTitle text="turn" split />
      </span>
      <span ref={place} className="wrong-turn-place">
        <span className="wrong-turn-text">.</span>
        <span
          ref={stop}
          className="wrong-turn-stop"
          data-hint="Kick it"
          data-secret="stop"
          data-hint-key="stop"
          data-hover
          aria-hidden="true"
        />
      </span>
    </span>
  );
}
