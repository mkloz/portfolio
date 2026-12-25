/**
 * Hints: a word or two beside the pointer that says a thing here answers. Each is shown a few times at most, and never
 * again once the visitor has done what it suggests.
 */
const STORAGE_KEY = 'mk-hints';
const MOST = 4;
const LEARNED = 99;

const read = (): Record<string, number> => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (value && typeof value === 'object') return value as Record<string, number>;
  } catch {
    // Without storage the counts last as long as the page.
  }
  return {};
};

let counts: Record<string, number> | undefined;

const write = (key: string, count: number) => {
  counts = { ...(counts ?? read()), [key]: count };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(counts));
  } catch {
    // As above.
  }
};

export const hintWanted = (key: string) => ((counts ??= read())[key] ?? 0) < MOST;

export const hintShown = (key: string) => write(key, ((counts ??= read())[key] ?? 0) + 1);

/** The visitor has done it: the hint is not needed again. */
export const learnHint = (key: string) => {
  if (hintWanted(key)) write(key, LEARNED);
};
