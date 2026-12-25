import { pull, rested, spring } from '@/lib/cinematic/spring';

/**
 * The picture in the middle of the list gives a little as the list turns: a wave runs down it and pushes its rows
 * sideways by a few pixels (pictures/pictures-gl.ts).
 */

/** Turning this fast, in rows a second, the wave has three quarters of its strength. A quick scroll does it. */
const FULL_TURN = 3.4;
/** The spring under the wave: quick, and past its rest once or twice before it lies still. */
const RATE = 17;
const DAMPING = 0.34;
/** Below this the wave cannot be seen, and the plain picture comes back. */
const SLACK = 0.006;
/** How many waves pass a point in a second at full strength. */
const RUN = 0.8;

/** What drives the wave, frame by frame: how fast the list turns, in rows a second. */
export function createWave() {
  const strength = spring();
  let run = 0;
  return {
    /** How strong it is now, -1 to 1: it swings through nothing and back as it stops. */
    get strength() {
      return strength.value;
    },
    /** How many waves have gone by. */
    get run() {
      return run;
    },
    /** One frame on; true while there is still something to see. */
    step(dt: number, turn: number): boolean {
      const goal = Math.tanh(turn / FULL_TURN);
      pull(strength, goal, RATE, DAMPING, dt);
      run += strength.value * RUN * dt;
      return !(rested(strength, goal, SLACK) && Math.abs(goal) < SLACK);
    },
    still() {
      strength.value = strength.speed = 0;
    }
  };
}
