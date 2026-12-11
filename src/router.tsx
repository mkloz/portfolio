import { lazy } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

import { App } from './app';
import { PORTFOLIO_ROUTE_IDS } from './experience/route-ids';
import { loadHomeRoute, loadProjectRoute } from './lib/route-preload';

const HomePage = lazy(() => loadHomeRoute().then(({ HomePage }) => ({ default: HomePage })));
const ProjectDetailRoute = lazy(() =>
  loadProjectRoute().then(({ ProjectDetailRoute }) => ({ default: ProjectDetailRoute }))
);

const Success = lazy(() => import('./pages/home/contact/success'));
const NotFound = lazy(() => import('./pages/not-found').then(({ NotFound }) => ({ default: NotFound })));

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        id: PORTFOLIO_ROUTE_IDS.home,
        index: true,
        element: <HomePage />
      },
      {
        id: PORTFOLIO_ROUTE_IDS.project,
        path: '/projects/:projectSlug',
        element: <ProjectDetailRoute />
      },
      {
        path: '/contact/success',
        element: <Success />
      },
      {
        path: '*',
        element: <NotFound />
      }
    ]
  }
]);

export const Router = () => {
  return <RouterProvider router={router} />;
};
