import { useParams } from 'react-router-dom';

import { NotFound } from '../not-found';
import { isProjectSlug, PROJECT_PAGES } from './project-pages';

export const ProjectDetailRoute = () => {
  const { projectSlug } = useParams<{ projectSlug: string }>();
  if (!isProjectSlug(projectSlug)) return <NotFound />;

  const ProjectPage = PROJECT_PAGES[projectSlug];
  return <ProjectPage key={projectSlug} />;
};
