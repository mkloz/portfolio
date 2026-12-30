import { useSyncExternalStore } from 'react';

import { readStoredJson, writeStored } from './storage';

/**
 * Things to find, in the order the film comes by them. Any part of the site calls `findSecret` when the visitor comes
 * across one; the corner of the window and the footer count them and say how to find each of the rest.
 */
export const SECRETS = [
  { id: 'drop', where: 'film', clue: 'Knock KLOZ off the wall.', found: 'Lost my last name' },
  { id: 'name', where: 'film', clue: 'Type MYKHAILO on the first screen.', found: 'Played the name' },
  { id: 'rain', where: 'both', clue: 'Press Manchester.', found: 'Made it rain' },
  {
    id: 'stop',
    where: 'both',
    clue: 'Kick the last full stop after the projects.',
    simply: 'Kick the full stop on a lost page.',
    found: 'Kicked a full stop'
  },
  { id: 'table', where: 'film', clue: 'Throw a table out of the data.', found: 'Dropped a table' },
  { id: 'build', where: 'film', clue: 'Press a check while the build ships.', found: 'Broke the build' },
  { id: 'cut', where: 'film', clue: 'Cut SKILLS in half in one stroke.', found: 'Cut my skills in half' },
  { id: 'strum', where: 'film', clue: 'Sweep the mouse across all the ribbons.', found: 'Strummed the stack' },
  { id: 'face', where: 'film', clue: 'Press my portrait at the end.', found: 'Took me to pieces' },
  { id: 'combo', where: 'simple', clue: 'Cut the portrait three times, quickly.', found: 'Cut a combo' },
  { id: 'negative', where: 'both', clue: 'Press the © at the foot of the page.', found: 'Developed the negative' },
  { id: 'names', where: 'both', clue: "Press a project's name on its page.", found: 'Put a name to work' },
  { id: 'hire', where: 'both', keyboard: true, clue: 'Type HIRE, anywhere.', found: 'Had a good idea' },
  { id: 'idle', where: 'film', clue: 'Leave the mouse alone for 10 seconds.', found: 'Did nothing, very well' },
  { id: 'turn', where: 'both', clue: 'Open a page that is not there.', found: 'Took a wrong turn' },
  {
    id: 'paper',
    where: 'both',
    keyboard: true,
    clue: 'Print the page. It turns into my CV.',
    found: 'Put it on paper'
  },
  {
    id: 'console',
    where: 'both',
    keyboard: true,
    clue: "Run kloz() in the browser's console.",
    found: 'Looked under the bonnet'
  }
] as const satisfies readonly Secret[];

/** An address with no page, for a wrong turn. */
export const LOST_PAGE = '/wrong-turn';
/** One whose name can be pressed. */
export const NAME_PAGE = '/projects/findafew';

/** The end of an address that goes straight to one of them: a page opened with it shows where the thing is. */
const ASKS = '#find-';
export const findHash = (id: SecretId) => ASKS + id;
export const askedFor = (hash: string): SecretId | undefined => SECRETS.find(({ id }) => hash === findHash(id))?.id;

export interface Secret {
  readonly id: string;
  /** The version it can be found in. */
  readonly where: 'film' | 'simple' | 'both';
  /** Only with a keyboard, so a phone is not asked for it. */
  readonly keyboard?: boolean;
  /** What to do, plainly: a hidden thing nobody finds is only a hidden thing. */
  readonly clue: string;
  /** The same for the simple version, where it lives elsewhere. */
  readonly simply?: string;
  readonly found: string;
}
export type SecretId = (typeof SECRETS)[number]['id'];

const STORAGE_KEY = 'mk-secrets';
const NONE: readonly SecretId[] = [];
const isSecret = (id: unknown): id is SecretId => SECRETS.some((secret) => secret.id === id);

const read = (): readonly SecretId[] => {
  const value = readStoredJson('local', STORAGE_KEY);
  return Array.isArray(value) ? value.filter(isSecret) : NONE;
};

let found: readonly SecretId[] | undefined;
const listeners = new Set<() => void>();
const newcomers = new Set<(id: SecretId) => void>();

export const foundSecrets = () => (found ??= read());

/** Counts it once. Returns true the first time. */
export const findSecret = (id: SecretId) => {
  if (foundSecrets().includes(id)) return false;
  found = [...foundSecrets(), id];
  writeStored('local', STORAGE_KEY, JSON.stringify(found));
  for (const listener of listeners) listener();
  for (const newcomer of newcomers) newcomer(id);
  return true;
};

/** Called with each secret the first time it is found. */
export const onSecretFound = (listener: (id: SecretId) => void) => {
  newcomers.add(listener);
  return () => void newcomers.delete(listener);
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useFoundSecrets = () => useSyncExternalStore(subscribe, foundSecrets, () => NONE);

/** What can be found here, with anything already found elsewhere. */
export const secretsFor = (version: 'film' | 'simple', keyboard: boolean, have: readonly SecretId[]) =>
  SECRETS.filter(
    (secret: Secret & { id: SecretId }) =>
      have.includes(secret.id) ||
      ((secret.where === 'both' || secret.where === version) && (keyboard || !secret.keyboard))
  );

/** How many are found, as both footers and the film's side menu say it. */
export const countWords = (found: number, total: number) => {
  if (!found) return `${total} things to find`;
  return found < total ? `${found} of ${total} found` : `All ${total} found`;
};
