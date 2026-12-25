/** How long nothing has to happen before the mark comes loose (idle.ts), and what counts as something. */
export const IDLE_MS = 10_000;
const INPUTS = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart', 'scroll'] as const;

/** Calls back for anything the visitor does. A browser reports a move when the page changes under a pointer that stays
 * where it is, and that is nothing. Returns a stop. */
export function onAnything(act: () => void) {
  let pointer = '';
  const onInput = (event: Event) => {
    if (event.type === 'pointermove') {
      const { clientX, clientY } = event as PointerEvent;
      const at = `${clientX} ${clientY}`;
      if (at === pointer) return;
      pointer = at;
    }
    act();
  };
  for (const type of INPUTS) window.addEventListener(type, onInput, { passive: true, capture: true });
  return () => {
    for (const type of INPUTS) window.removeEventListener(type, onInput, { capture: true });
  };
}
