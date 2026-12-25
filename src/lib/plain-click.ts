/** A press that opens a link here, and not in a new tab or window or as a download. */
export const isPlainClick = ({
  button,
  metaKey,
  ctrlKey,
  shiftKey,
  altKey
}: Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>) =>
  !(button || metaKey || ctrlKey || shiftKey || altKey);

/** Whether a click came from the keyboard, or from a screen reader. Firefox counts Enter on a link as one press of a
 * mouse, and only says that no pointer made it. */
export const isKeyboardClick = ({ detail, nativeEvent }: { detail: number; nativeEvent: MouseEvent }) =>
  detail === 0 || (nativeEvent as Partial<PointerEvent>).pointerType === '';
