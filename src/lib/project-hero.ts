/** The heading of a project's page, once that page is in the document. */
export const projectHeading = (slug: string) => document.querySelector<HTMLElement>(`#hero[data-project="${slug}"] h1`);

/**
 * Resolves when the page of a project is in the document. The project data is lazy, so a transition waits for the
 * page it leads to, with a time limit so a slow connection still shows the loader.
 */
export function waitForProject(slug: string, limit: number) {
  if (projectHeading(slug)) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const finish = () => {
      observer.disconnect();
      window.clearTimeout(timeout);
      resolve();
    };
    const observer = new MutationObserver(() => {
      if (projectHeading(slug)) finish();
    });
    const timeout = window.setTimeout(finish, limit);
    observer.observe(document.body, { childList: true, subtree: true });
  });
}
