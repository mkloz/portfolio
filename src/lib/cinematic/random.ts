// Mulberry32 advances state by this increment and returns a fraction of the unsigned 32-bit range.
const STATE_INCREMENT = 0x6d2b79f5;
const STATE_RANGE = 2 ** 32;

/** Make an independent Mulberry32 sequence. Integer seeds wrap to 32 bits. */
export function createSeededRandom(seed: number): () => number {
  if (!Number.isSafeInteger(seed)) throw new RangeError('The random seed must be a safe integer.');
  let state = seed | 0;

  return () => {
    state = (state + STATE_INCREMENT) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / STATE_RANGE;
  };
}
