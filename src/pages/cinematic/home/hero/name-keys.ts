import { clamp } from '@/lib/cinematic/easing';

/**
 * The name as a keyboard: typing its letters, or pressing them with the mouse, dips them like keys. This holds which
 * letter a key plays and how far down each one is; the hero draws them.
 */

/** After this long without a letter the next one counts from the left again, and a word begun is forgotten. */
export const PAUSE_MS = 4000;
/** Letters typed in a row before the hint has done its work. */
const LEARNED_AFTER = 3;
/** A quick tap still goes all the way down. */
const SHORTEST_PRESS_MS = 85;
// Down fast and without a bounce, back on a light spring.
const DOWN = { rate: 62, damping: 1 };
const UP = { rate: 27, damping: 0.42 };
const STEP_SECONDS = 1 / 120;

interface Key {
  readonly letter: string;
  held: boolean;
  /** When it may come up again. */
  until: number;
  down: number;
  speed: number;
}

export interface Run {
  readonly from: number;
  readonly to: number;
}

export interface NameKeys {
  /** The place in the name that this letter plays now, or -1 for a letter that is not in it. */
  find(letter: string, now: number): number;
  /** Presses one letter, with the mouse or on the keyboard; true when it completes the first name, the last name or
   * both. */
  press(index: number, now: number, typed?: boolean): boolean;
  /** The letters typed one after another up to now, from one place in the name to another. */
  run(now: number): Run | null;
  release(index?: number): void;
  /** Dips one letter without typing it, to show that it can be pressed. */
  nod(index: number, now: number): void;
  /** Moves the keys on; returns whether any is still moving. */
  step(now: number, dt: number, reducedMotion: boolean): boolean;
  /** How far down a letter is: 0 at rest, 1 pressed, a little below 0 as it springs back. */
  down(index: number): number;
  /** Whether enough has been typed for the hint to go. */
  learned(): boolean;
}

export function createNameKeys(name: string): NameKeys {
  const keys = Array.from(name.toUpperCase(), (letter): Key => ({
    letter,
    held: false,
    until: 0,
    down: 0,
    speed: 0
  }));
  const words = name.toUpperCase().split(' ');
  const starts = words.map((_, i) => words.slice(0, i).join(' ').length + (i ? 1 : 0));
  let last = -1;
  let lastAt = -Infinity;
  let typed = '';
  let run: Run | null = null;

  /** Where in the name a word stands whose first letters, two or more, were just typed. */
  const begun = (letters: string): Run | null => {
    for (const [i, word] of words.entries()) {
      for (let size = Math.min(word.length, letters.length); size > 1; size--) {
        if (letters.endsWith(word.slice(0, size))) return { from: starts[i], to: starts[i] + size - 1 };
      }
    }
    return null;
  };
  const after = (index: number) => (keys[index + 1]?.letter === ' ' ? index + 2 : index + 1);

  const forgetAfterPause = (now: number) => {
    if (now - lastAt < PAUSE_MS) return;
    last = -1;
    typed = '';
    run = null;
  };

  return {
    find(letter, now) {
      forgetAfterPause(now);
      // K and then L is the last name, though the first has a K too, and an L further on.
      const word = keys[after(last)]?.letter === letter ? null : begun(typed + letter);
      const next = word?.to ?? keys.findIndex((key, i) => i > last && key.letter === letter);
      const found = next < 0 ? keys.findIndex((key) => key.letter === letter) : next;
      // A letter from outside the name plays nothing, but it does break the word.
      if (found < 0) {
        typed = '';
        run = null;
      }
      return found;
    },
    press(index, now, onKeyboard = false) {
      const key = keys[index];
      if (!key || key.letter === ' ') return false;
      forgetAfterPause(now);
      typed = (typed + key.letter).slice(-name.length);
      const word = begun(typed);
      if (!onKeyboard) run = null;
      else if (run && index === after(run.to)) run = { ...run, to: index };
      else run = word?.to === index ? word : { from: index, to: index };
      last = index;
      lastAt = now;
      key.held = true;
      key.until = now + SHORTEST_PRESS_MS;
      return words.some((word) => typed.endsWith(word));
    },
    run: (now) => (now - lastAt < PAUSE_MS ? run : null),
    release(index) {
      if (index === undefined) for (const key of keys) key.held = false;
      else if (keys[index]) keys[index].held = false;
    },
    nod(index, now) {
      if (keys[index]) keys[index].until = now + SHORTEST_PRESS_MS;
    },
    step(now, dt, reducedMotion) {
      let moving = false;
      for (const key of keys) {
        const pressed = key.held || now < key.until;
        if (reducedMotion) {
          key.down = key.speed = 0;
          continue;
        }
        const target = pressed ? 1 : 0;
        const { rate, damping } = pressed ? DOWN : UP;
        for (let left = dt; left > 0; left -= STEP_SECONDS) {
          const time = Math.min(left, STEP_SECONDS);
          key.speed += (rate * rate * (target - key.down) - 2 * damping * rate * key.speed) * time;
          key.down += key.speed * time;
        }
        if (Math.abs(target - key.down) < 0.002 && Math.abs(key.speed) < 0.02) {
          key.down = target;
          key.speed = 0;
        }
        moving ||= now < key.until || key.down !== target;
      }
      return moving;
    },
    down: (index) => clamp(keys[index]?.down ?? 0, -1, 1),
    learned: () => typed.length >= LEARNED_AFTER
  };
}

/** What a key press types here: a letter, or nothing when the key belongs to the browser, a field or a shortcut. */
export function letterTyped(event: KeyboardEvent): string | null {
  if (event.defaultPrevented || event.isComposing || event.repeat) return null;
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest('input,textarea,select,[contenteditable],[role="combobox"],[role="listbox"],[role="grid"]')) {
    return null;
  }
  if (/^[a-z]$/i.test(event.key)) return event.key.toUpperCase();
  // On a keyboard set to another alphabet, the key's place on the board still names its Latin letter.
  return event.key.length === 1 && /\p{L}/u.test(event.key) ? (/^Key([A-Z])$/.exec(event.code)?.[1] ?? null) : null;
}
