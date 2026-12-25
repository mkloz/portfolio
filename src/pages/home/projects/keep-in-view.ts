/** How close to the top of the screen a row may come, and how long the rows take to settle. */
const EDGE = 12;
const SETTLE_MS = 460;

/**
 * A row opens as an open one above it closes, which can carry it off the top of the screen. This holds it at the edge
 * while they move, unless the visitor scrolls.
 */
export function keepInView(row: HTMLElement) {
  const until = performance.now() + SETTLE_MS;
  let frame = 0;
  const stop = () => {
    window.cancelAnimationFrame(frame);
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('wheel', stop);
  };
  const step = (now: number) => {
    const over = row.getBoundingClientRect().top - EDGE;
    if (over < 0) window.scrollBy({ top: over, behavior: 'instant' });
    if (now < until) frame = window.requestAnimationFrame(step);
    else stop();
  };
  frame = window.requestAnimationFrame(step);
  window.addEventListener('touchstart', stop, { passive: true });
  window.addEventListener('wheel', stop, { passive: true });
}
