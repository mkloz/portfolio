import { readStoredJson, writeStored } from '@/lib/storage';

const PLACES_KEY = 'mk-places';

/** What the tab remembered before this page was loaded again. A page opened anew starts without it. */
const remembered = () => {
  const [load] = performance.getEntriesByType('navigation');
  const again = load && 'type' in load && (load.type === 'reload' || load.type === 'back_forward');
  const stored = again ? readStoredJson('session', PLACES_KEY) : null;
  return stored && typeof stored === 'object' ? Object.entries(stored) : [];
};

/** How far down each page of this tab's history was left, by the router's key for its entry. */
const places = new Map<string, number>(remembered());

export const placeOf = (key: string) => places.get(key);
export const notePlace = (key: string) => places.set(key, Math.round(window.scrollY));
export const forgetPlace = (key: string) => places.delete(key);
/** Keeps them for a reload, or for the way back from another site. */
export const keepPlaces = () => writeStored('session', PLACES_KEY, JSON.stringify(Object.fromEntries(places)));
