/** Text that changes while the page is in use is written into the text node that is there. As a new node it made the
 * browser work out the styles of the whole page again, four and a half thousand elements, each time a count went up or
 * the pointer's word changed: the page's `:has()` rules ask what an element holds. */
export function content(element: Element, value: string) {
  const { firstChild } = element;
  if (firstChild instanceof Text && firstChild === element.lastChild) {
    if (firstChild.data !== value) firstChild.data = value;
  } else element.textContent = value;
}
