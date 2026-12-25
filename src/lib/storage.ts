/** The browser's storage for this visit ("session") or for good ("local"), which some browsers block even from being asked. */
type Keep = 'session' | 'local';
const area = (keep: Keep) => (keep === 'session' ? window.sessionStorage : window.localStorage);

export const readStored = (keep: Keep, key: string): string | null => {
  try {
    return area(keep).getItem(key);
  } catch {
    return null;
  }
};

/** Without storage a thing is remembered for as long as the page is open, by whoever asked for it. */
export const writeStored = (keep: Keep, key: string, value: string | null) => {
  try {
    if (value === null) area(keep).removeItem(key);
    else area(keep).setItem(key, value);
  } catch {
    // As above.
  }
};

/** What was stored as JSON; anything that is not JSON is nothing. */
export const readStoredJson = (keep: Keep, key: string): unknown => {
  try {
    return JSON.parse(readStored(keep, key) ?? 'null');
  } catch {
    return null;
  }
};
