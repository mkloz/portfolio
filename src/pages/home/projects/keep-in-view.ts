/** How close to the top of the screen a row may come, and how long the rows take to settle. */
const EDGE = 12;
const SETTLE_MS = 460;

/** Lets go of the row held now, if one is. */
let release = () => {};

/**
 * A row opens as an open one above it closes, which can carry it off the top of the screen. This holds it at the edge
 * while they move, unless the visitor scrolls, opens another row or leaves the page.
 */
export function keepInView(row: HTMLElement) {
  release();
  const until = performance.now() + SETTLE_MS;
  let frame = 0;
  const stop = () => {
    window.cancelAnimationFrame(frame);
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('wheel', stop);
  };
  const step = (now: number) => {
    // Out of the page, a row says it is at its top.
    const over = row.isConnected ? row.getBoundingClientRect().top - EDGE : 0;
    if (over < 0) window.scrollBy({ top: over, behavior: 'instant' });
    if (row.isConnected && now < until) frame = window.requestAnimationFrame(step);
    else stop();
  };
  release = stop;
  frame = window.requestAnimationFrame(step);
  window.addEventListener('touchstart', stop, { passive: true });
  window.addEventListener('wheel', stop, { passive: true });
}
