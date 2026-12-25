import { projectRows } from '@/data/cinematic/home-reel';
import { clamp, dampingFactor, lerp, segmentProgress } from '@/lib/cinematic/easing';
import { timeAt, unitsAt } from '@/lib/cinematic/score';
import { pull, rested, spring } from '@/lib/cinematic/spring';
import { HOME_TIMELINE as K } from '@/lib/cinematic/timeline';
import type { HomeFrame } from '@/lib/cinematic/types';

const LAST = projectRows.length - 1;
const [FROM, TO] = K.rows;
/** When a project stands in the middle, and which project, or place between two, a time belongs to. */
export const reelTimeAt = (row: number) => lerp(FROM, TO, row / LAST);
const placeAt = (t: number) => (LAST * (t - FROM)) / (TO - FROM);
/** The scroll from one project to the next. */
const ROW_UNITS = (unitsAt(TO) - unitsAt(FROM)) / LAST;
const aheadOf = (index: number, scrollUnits: number) =>
  ROW_UNITS * (index - clamp(placeAt(timeAt(scrollUnits)), 0, LAST));

/** A push of the wheel or a key this long, in rows, turns the reel by one project, at once. Only once the scroll has
 * caught up with the project does the same push turn it again: most are one notch, one swipe or one press. */
const PUSH = 0.11;
/** A scroll bar turns it where it passes from one project's part to the next one's. */
const PASSES = 0.52;
/** Until it turns, the reel gives a little to the scroll, by this much of the way. */
const GIVES = 0.2;
/** This near, in rows, the scroll is in the middle of a project's part. */
const CENTRED = 0.03;
/** A push is over once the scroll has stood still for this long, in ms. */
const RESTS_AFTER = 130;
/** How quickly it turns, and a little past its place and back. */
const TURN = [12.5, 0.8] as const;
const SLACK = 0.0008;
/** Drawn by hand it follows this quickly, and past the first and the last project it holds back. */
const HAND = 30;
const HOLDS_BACK = 0.45;
/** Let go, it goes on to where this many seconds of its speed would take it, but by one project at most. */
const THROW_SECONDS = 0.16;
const THROWN = 0.36;

export interface Turned {
  /** The project in the middle, or the place between two. */
  readonly index: number;
  readonly moving: boolean;
  /** The scroll belongs in the middle of this project's part now, or null to leave it where it is. */
  readonly centre: number | null;
  /** How far the reel is ahead of the scroll, in units of scroll. The scroll is put in the middle in a single frame, so
   * what is to go by as the projects do adds this to it. */
  readonly ahead: number;
}

/** What moves the scroll: a wheel or a key, a key that scrolls a whole page and turns the reel once however far that is,
 * or something that holds on to it, as a scroll bar does. */
export type Push = 'free' | 'page' | 'held';

/**
 * The reel is a dial with a click for each project: it never stands between two. The scroll decides when it turns, and
 * the turn itself takes its own time, as something with a weight does. After a push the scroll is put in the middle of
 * the project's part, so that the way to the next one is always the same. It can be drawn and thrown by hand too.
 */
export function createDetent() {
  const turn = spring();
  let row = 0;
  let scrolled = Number.NaN;
  let scrolledAt = 0;
  /** The way the push has turned the reel, 0 once the scroll has caught up; and how far it has got since. */
  let way = 0;
  let furthest = 0;
  /** How far a hand has drawn the reel from its project, in rows. */
  let hand: number | null = null;
  /** A hand has turned it: the scroll has yet to be put there. */
  let put = false;

  /** A hand draws the reel by this many rows. */
  const draw = (rows: number) => {
    const reached = row + rows;
    const over = reached - clamp(reached, 0, LAST);
    hand = rows - over + (Math.sign(over) * HOLDS_BACK * Math.abs(over)) / (Math.abs(over) + 1);
  };
  /** The hand lets go, at so many rows a second: the reel turns to the project it was drawn or thrown to. */
  const letGo = (speed: number) => {
    if (hand === null) return;
    const reached = Math.round(row + hand);
    const thrown = Math.abs(speed * THROW_SECONDS) > THROWN && reached === row ? Math.sign(speed) : 0;
    hand = null;
    row = clamp(reached + thrown, 0, LAST);
    turn.speed = speed;
    way = 0;
    put = true;
  };
  const step = (
    push: Push,
    {
      t,
      now,
      dt,
      targetUnits,
      scrollUnits,
      reducedMotion
    }: Pick<HomeFrame, 't' | 'now' | 'dt' | 'targetUnits' | 'scrollUnits' | 'reducedMotion'>
  ): Turned => {
    if (targetUnits !== scrolled) {
      scrolled = targetUnits;
      scrolledAt = now;
    }
    // Before the reel is there it waits at its first project, and as it leaves it is at its last.
    const early = t < K.workIn[1];
    const late = t > K.reelExit[0];
    const reached = placeAt(timeAt(targetUnits));
    const place = clamp(reached, 0, LAST);
    // On its way to another part of the film, the scroll is not the reel's to keep.
    const passing = Math.abs(reached - place) > PASSES;
    const was = row;
    const resting = now - scrolledAt >= RESTS_AFTER;
    if (early || late) hand = null;
    if (put && !early && !late && !passing && Math.abs(place - row) >= CENTRED)
      return { index: turn.value, ahead: aheadOf(turn.value, scrollUnits), moving: true, centre: row };
    put = false;
    if (hand !== null) way = 0;
    else if (early || late || passing || push === 'held') {
      way = 0;
      if (early) row = 0;
      else if (late) row = LAST;
      else if (Math.abs(place - row) > PASSES) row = Math.round(place);
    } else {
      // The scroll has caught up with the project, by itself or as it was put there.
      if (way * (place - row) > -CENTRED && (push === 'free' || resting)) way = 0;
      const back = way * (furthest - place) > PUSH;
      if (!resting && (back || (!way && Math.abs(place - row) > PUSH))) {
        way = back ? -way : Math.sign(place - row);
        row = clamp(row + way, 0, LAST);
        furthest = place;
      } else if (way * (place - furthest) > 0) furthest = place;
    }
    // A jump to a project is a cut, not a turn.
    const cut = row !== was && scrolledAt === now && scrollUnits === targetUnits;
    const away = early || late ? 0 : place - row;
    const centred = Math.abs(away) < CENTRED;
    const goal = row + (hand ?? (resting || reducedMotion || way || centred ? 0 : GIVES * away));
    if (cut || reducedMotion) Object.assign(turn, { value: goal, speed: 0 });
    else if (hand !== null) Object.assign(turn, { value: lerp(turn.value, goal, dampingFactor(dt, HAND)), speed: 0 });
    else pull(turn, goal, ...TURN, dt);
    const still = rested(turn, goal, SLACK);
    const held = early
      ? 1 - segmentProgress(t, K.workIn[1] - 0.1, K.workIn[1])
      : segmentProgress(t, K.reelExit[0], K.reelExit[0] + 0.08);
    const index = lerp(turn.value, row, held);
    return {
      index,
      ahead: aheadOf(index, scrollUnits),
      moving: !still || (!resting && !centred),
      centre: resting && !passing && hand === null && push !== 'held' && !centred ? row : null
    };
  };
  return { step, draw, letGo };
}
