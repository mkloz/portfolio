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
