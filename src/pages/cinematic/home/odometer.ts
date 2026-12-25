// A number whose digits roll to their new values, each in its own window, like an odometer. Screen readers get the
// number as plain text beside it.
const DIGITS = '0123456789';
/** A digit that changes again sooner than this, in ms, steps instead of rolling: at speed, as on a real counter,
 * the fast digits flick by and the slow ones roll. */
const ROLL_GAP_MS = 140;
const WHEEL = Array.from(DIGITS).join('\n');

export interface Odometer {
  set(text: string): void;
}

export function createOdometer(element: HTMLElement): Odometer {
  let shown: string | null = null;
  let shape: string | null = null;
  let reader: Text | null = null;
  let wheels: ({ readonly wheel: HTMLElement; digit: string; at: number } | null)[] = [];

  /** Lay out a window for each digit and keep the other characters as they are. */
  const build = (text: string) => {
    const spoken = document.createElement('span');
    spoken.className = 'cin-sr';
    // Its text changes in place: a new node each time would restyle the whole page.
    reader = document.createTextNode(text);
    spoken.append(reader);
    const face = document.createElement('span');
    face.className = 'odo';
    face.setAttribute('aria-hidden', 'true');
    wheels = Array.from(text, (character) => {
      const slot = document.createElement('span');
      face.append(slot);
      if (!DIGITS.includes(character)) {
        slot.textContent = character;
        return null;
      }
      const wheel = document.createElement('span');
      wheel.className = 'odo-w';
      wheel.textContent = WHEEL;
      wheel.style.transform = `translateY(${-Number(character)}lh)`;
      slot.append(wheel);
      return { wheel, digit: character, at: -Infinity };
    });
    element.replaceChildren(spoken, face);
  };

  return {
    set(text) {
      if (text === shown) return;
      shown = text;
      // A new count of digits or separators needs new windows; the digits start where they are, without a roll.
      const next = text.replace(/\d/g, '0');
      if (next !== shape) {
        shape = next;
        build(text);
      }
      if (reader) reader.data = text;
      const now = performance.now();
      Array.from(text).forEach((character, index) => {
        const slot = wheels[index];
        if (!slot || slot.digit === character) return;
        slot.wheel.style.transition = now - slot.at < ROLL_GAP_MS ? 'none' : '';
        slot.wheel.style.transform = `translateY(${-Number(character)}lh)`;
        slot.digit = character;
        slot.at = now;
      });
    }
  };
}
