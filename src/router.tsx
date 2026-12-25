import { lazy } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

import { App } from './app';
import { PORTFOLIO_ROUTE_IDS } from './experience/route-ids';
import { HomePage, NotFoundPage, ProjectDetailRoute } from './lib/route-preload';
import { PageError } from './pages/page-error';

const Success = lazy(() => import('./pages/home/contact/success'));

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <PageError />,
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
        element: <NotFoundPage />
      }
    ]
  }
]);

export const Router = () => {
  return <RouterProvider router={router} />;
};
