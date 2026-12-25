/** Something has the visitor's whole attention: a loader, a project opening, a dialog, or a layer of the build that
 * plays. */
export const pageBusy = () =>
  !!document.querySelector('.cin-loader, .classic-loader, .flight, dialog[open], [data-playing="true"]');

/** Nothing moves, but the visitor was sent to something and may be looking for it, or at it. */
export const awaited = () => !!document.querySelector('.lead-words, [data-playing="holds"]');
