import { clamp, easeInOutCubic } from '@/lib/cinematic/easing';

/**
 * TURN takes one. Its letters set off along their line like the cars of a train, go round a corner to the right, stop
 * there, see that it is the wrong one and back out again. All in the heading's em, along one path for every letter.
 */

/** Where the corner starts, from the left edge of the word, and how tight it is. */
const CORNER = 2.26;
const BEND = 0.8;
/** How far the word goes: its last letter is then round the corner and its first still on the line. */
const DISTANCE = 1.5;
/** The cars pull this much apart on the way, for each letter from the first, and close up again at home. */
const APART = 0.14;
const OUT_MS = 1050;
const STAYS_MS = 420;
const BACK_MS = 980;
/** Between one letter setting off and the next: the couplings give a little. */
const COUPLING_MS = 34;
const FRAME_MS = 1000 / 60;

/** A place on the path this far along it, relative to the line, and which way it faces there. */
function place(along: number) {
  const past = along - CORNER;
  if (past <= 0) return { x: along, y: 0, turn: 0 };
  const turn = Math.min(Math.PI / 2, past / BEND);
  const straight = Math.max(0, past - (BEND * Math.PI) / 2);
  return { x: CORNER + BEND * Math.sin(turn), y: BEND * (1 - Math.cos(turn)) + straight, turn };
}

/** Plays the drive once. `onLeaving` comes when the word has nearly backed into its place. */
export function driveWord(letters: readonly HTMLElement[], onLeaving: () => void): Promise<void> {
  const em = parseFloat(getComputedStyle(letters[0]).fontSize);
  const start = letters[0].offsetLeft;
  const middles = letters.map((letter) => (letter.offsetLeft - start + letter.offsetWidth / 2) / em);
  const last = letters.length - 1;
  const couplings = COUPLING_MS * last;
  const total = OUT_MS + STAYS_MS + BACK_MS + couplings * 2;
  const steps = Math.round(total / FRAME_MS);

  const drives = letters.map((letter, i) => {
    // The last letter leads the way out, the first the way back.
    const leaves = (last - i) * COUPLING_MS;
    const returns = OUT_MS + couplings + STAYS_MS + i * COUPLING_MS;
    const path: Keyframe[] = [];
    for (let step = 0; step <= steps; step++) {
      const time = (step / steps) * total;
      const share = easeInOutCubic(clamp((time - leaves) / OUT_MS)) - easeInOutCubic(clamp((time - returns) / BACK_MS));
      const { x, y, turn } = place(middles[i] + (DISTANCE + APART * i) * share);
      path.push({
        transform: `translate(${(x - middles[i]).toFixed(4)}em, ${y.toFixed(4)}em) rotate(${turn.toFixed(4)}rad)`
      });
    }
    return letter.animate(path, { duration: total });
  });
  const leaving = window.setTimeout(onLeaving, total - 260);
  return Promise.all(drives.map(({ finished }) => finished)).then(
    () => undefined,
    // Cancelled as the page is left.
    () => window.clearTimeout(leaving)
  );
}
