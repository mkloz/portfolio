import { lazyPage } from '@/lib/lazy-page';

import { ProjectDetailPage } from '.';

/** Each project's page, its text in a chunk of its own. */
export const PROJECT_PAGES = {
  findafew: lazyPage(() =>
    import('@/data/projects/findafew').then(({ findafewProject }) => () => (
      <ProjectDetailPage project={findafewProject} />
    ))
  ),
  uevent: lazyPage(() =>
    import('@/data/projects/uevent').then(({ ueventProject }) => () => <ProjectDetailPage project={ueventProject} />)
  ),
  webster: lazyPage(() =>
    import('@/data/projects/webster').then(({ websterProject }) => () => <ProjectDetailPage project={websterProject} />)
  ),
  chronos: lazyPage(() =>
    import('@/data/projects/chronos').then(({ chronosProject }) => () => <ProjectDetailPage project={chronosProject} />)
  ),
  usof: lazyPage(() =>
    import('@/data/projects/usof').then(({ usofProject }) => () => <ProjectDetailPage project={usofProject} />)
  ),
  citywheels: lazyPage(() =>
    import('@/data/projects/citywheels').then(({ citywheelsProject }) => () => (
      <ProjectDetailPage project={citywheelsProject} />
    ))
  )
};

export const isProjectSlug = (slug: string | undefined): slug is keyof typeof PROJECT_PAGES =>
  !!slug && Object.hasOwn(PROJECT_PAGES, slug);
