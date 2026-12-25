/** Long work that is done in pieces, so that no frame waits for all of it. It is written as a generator, which yields
 * between them. */
type Work<Result> = Generator<undefined, Result>;

/** A piece of work; what it returns is the next piece of the same work. */
export type Task = () => Task | void;

/** All of it at once. */
export function whole<Result>(work: Work<Result>): Result {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** A piece each time; `keep` takes what comes of it. It stops once it is not `wanted` any more. */
export function inPieces<Result>(
  work: Work<Result>,
  keep: (result: Result) => void,
  wanted: () => boolean = () => true
): Task {
  const step: Task = () => {
    if (!wanted()) return;
    const { done, value } = work.next();
    if (!done) return step;
    keep(value);
  };
  return step;
}
