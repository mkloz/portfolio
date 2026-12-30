/** The name as hero.css lays it out, on the stage, before it widens with the window from the middle of its top. */
export const NAME_BOX = { left: 24, top: 14, width: 1392, height: 238 };
/** Its type size there. */
export const NAME_SIZE = 241;
/** Where a capital begins in its line, as a share of the size of the type. */
export const CAPITAL_AT = 0.063;

export interface NameLetter {
  readonly letter: string;
  /** Its box in the name, in the name's own pixels. */
  readonly left: number;
  readonly width: number;
}
