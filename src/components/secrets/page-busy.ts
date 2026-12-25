/** Something has the visitor's whole attention: a loader, a project opening, or a dialog. */
export const pageBusy = () => !!document.querySelector('.cin-loader, .classic-loader, .flight, dialog[open]');
