/** The name of a part of the build, in letters that rise out of their line one after another (`riseName`). It stands at
 * the part it names, wherever that goes, with a fact about it beside or under it. One that `answers` the pointer gives
 * its glass the shape of its letters. */
export function PartName({ children, answers }: { readonly children: string; readonly answers?: boolean }) {
  return (
    <b className="proc-name" data-glass={answers ? 'caps' : undefined}>
      {Array.from(children, (letter, i) => (
        <span key={i}>{letter}</span>
      ))}
    </b>
  );
}
