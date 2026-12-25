import { reducedMotion } from './media';

let latest: ViewTransition | undefined;

/** The simple version's way to another page: the next one is wiped over this one (`data-view-transition` in style.css). */
export async function runViewTransition(update: () => void | Promise<void>) {
  if (reducedMotion() || !('startViewTransition' in document)) return update();
  const { dataset } = document.documentElement;
  dataset.viewTransition = 'route';
  const transition = (latest = document.startViewTransition(update));
  try {
    await transition.finished;
  } finally {
    // Another link may have been pressed on the way.
    if (latest === transition) delete dataset.viewTransition;
  }
}

/** The animated version's way to another page: this one goes to black, and the next comes up from it once it is there. */
export async function dipToBlack(update: () => void | Promise<void>, ready?: Promise<unknown>) {
  const page = document.getElementById('root');
  const fade = page?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
  try {
    await Promise.all([fade?.finished, ready?.catch(() => undefined)]);
    await update();
  } finally {
    fade?.cancel();
  }
}
