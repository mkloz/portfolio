/** For whatever draws the pointer (cursor.ts): something it may be on has moved or changed by itself, so it has to look
 * and measure again. */
let stale = false;
const listeners = new Set<() => void>();

export const lookAgain = () => {
  stale = true;
  for (const listener of listeners) listener();
};

/** True once after each call. */
export const askedToLook = () => {
  const asked = stale;
  stale = false;
  return asked;
};

/** For a loop that sleeps while nothing moves. */
export const onLookAgain = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
