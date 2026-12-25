/**
 * The animated version's pictures on a project's page develop: the first time one is well in view, it comes up out of
 * blank paper, first its shapes and then its full colours, like a print in a tray. Each does so once for as long as
 * the site is open; after that, and in the simple version, a picture is simply in colour.
 */

const DEVELOP_MS = 1500;
/** A picture pointed at before it is done comes up this much faster. */
const HURRY = 4;
/** Pictures side by side start one after another, this long from the left edge of the window to the right. */
const ACROSS_MS = 260;
/** Blank paper, as `[data-latent]` in motion-layer.css sets it, then the shapes, then the full colours. */
const STEPS: Keyframe[] = [
  { filter: 'saturate(1.2) contrast(0.12) brightness(0.36)', easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
  { filter: 'saturate(0.7) contrast(0.94) brightness(0.92)', easing: 'cubic-bezier(0.4, 0, 0.3, 1)', offset: 0.5 },
  { filter: 'saturate(1) contrast(1) brightness(1)' }
];

const developed = new Set<string>();
/** What to call to start a picture that still waits. */
const waiting = new WeakMap<HTMLImageElement, () => void>();
const running = new WeakMap<HTMLImageElement, Animation>();

/** A ref for a picture that develops. Without it the picture is in colour from the start. */
export function developPrint(image: HTMLImageElement | null) {
  const src = image?.getAttribute('src');
  if (!image || !src || developed.has(src)) return;
  let left = 0;

  const start = () => {
    observer.disconnect();
    waiting.delete(image);
    if (!image.naturalWidth) return;
    developed.add(src);
    const animation = image.animate(STEPS, {
      duration: DEVELOP_MS,
      delay: (left / window.innerWidth) * ACROSS_MS,
      fill: 'backwards'
    });
    delete image.dataset.latent;
    running.set(image, animation);
    animation.onfinish = () => running.delete(image);
  };
  const begin = () => {
    if (image.complete) start();
    else image.addEventListener('load', start, { once: true });
  };
  const observer = new IntersectionObserver(
    ([entry]) => {
      left = Math.max(0, entry.boundingClientRect.left);
      if (entry.isIntersecting) begin();
    },
    // Whatever is in the window whole must not stay blank, however low it stands.
    { rootMargin: '0px 0px -6% 0px', threshold: 0.4 }
  );
  image.dataset.latent = '';
  waiting.set(image, begin);
  observer.observe(image);

  return () => {
    observer.disconnect();
    image.removeEventListener('load', start);
    running.get(image)?.cancel();
  };
}

/** Pointed at, a picture that is not in full colour yet comes up at once. Null when it already is. */
export function finishPrint(image: HTMLImageElement): Promise<unknown> | null {
  waiting.get(image)?.();
  const animation = running.get(image);
  if (!animation) return null;
  const delay = animation.effect?.getTiming().delay ?? 0;
  if (Number(animation.currentTime) < delay) animation.currentTime = delay;
  animation.playbackRate = HURRY;
  // Cancelled when its page is left; nobody waits for it then.
  return animation.finished.catch(() => undefined);
}
