import { lazyPage } from './lazy-page';
import { LOST_PAGE } from './secrets';

export const HomePage = lazyPage(() => import('@/pages/home').then(({ HomePage }) => HomePage));
export const ProjectDetailRoute = lazyPage(() =>
  import('@/pages/project-detail/route').then(({ ProjectDetailRoute }) => ProjectDetailRoute)
);

export const NotFoundPage = lazyPage(() => import('@/pages/not-found').then(({ NotFound }) => NotFound));

const preloadProject = async (slug: string) => {
  const { isProjectSlug, PROJECT_PAGES } = await import('@/pages/project-detail/project-pages');
  if (isProjectSlug(slug)) await PROJECT_PAGES[slug].preload();
};

/** Fetch the page a link leads to while the pointer is still on its way. Home is the film in the animated version. */
export const preloadPortfolioRoute = (to: string, motion = false): Promise<unknown> => {
  if (to.startsWith('/projects/')) {
    const slug = to.slice('/projects/'.length).split(/[/?#]/)[0];
    return Promise.all([ProjectDetailRoute.preload(), preloadProject(slug)]);
  }
  if (to === '/' || to.startsWith('/#')) return motion ? import('@/pages/cinematic') : HomePage.preload();
  return to.startsWith(LOST_PAGE) ? NotFoundPage.preload() : Promise.resolve();
};
