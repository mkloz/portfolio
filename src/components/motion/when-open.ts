import { whenRevealed } from './project-flight';

/**
 * Runs once a page can be seen: when the loader that covers it on a first visit has opened, when the picture it opened
 * out of gives way, or at once. Returns a way to call it off.
 */
export function whenOpen(node: Element, run: () => void): () => void {
  const covered = node.closest('[inert]');
  if (!covered) return whenRevealed(run);
  const observer = new MutationObserver(() => {
    if (covered.hasAttribute('inert')) return;
    observer.disconnect();
    run();
  });
  observer.observe(covered, { attributes: true, attributeFilter: ['inert'] });
  return () => observer.disconnect();
}
