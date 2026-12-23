export const loadHomeRoute = () => import('@/pages/home');

export const loadProjectRoute = () => import('@/pages/project-detail/route');

/** Fetch the page a link leads to while the pointer is still on its way. Home is the film in the animated version. */
export const preloadPortfolioRoute = (to: string, motion = false): Promise<unknown> => {
  if (to.startsWith('/projects/')) return loadProjectRoute();
  if (to === '/' || to.startsWith('/#')) return motion ? import('@/pages/cinematic') : loadHomeRoute();
  return Promise.resolve();
};
