/** Which way an arrow key leads through a row of tabs, or 0 for any other key. The page does not scroll by it. */
export const arrowStep = (event: Pick<KeyboardEvent, 'key' | 'preventDefault'>) => {
  const step = /^Arrow(Right|Down)$/.test(event.key) ? 1 : /^Arrow(Left|Up)$/.test(event.key) ? -1 : 0;
  if (step) event.preventDefault();
  return step;
};
