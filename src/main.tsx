import './styles/style.css';
import './styles/letter-roll.css';
import './styles/material.css';

import React from 'react';
import ReactDOM from 'react-dom/client';

import { rollOnHover } from './components/motion/roll-hover';
import { opensOnFilm } from './experience/preference';
import { preloadPortfolioRoute } from './lib/route-preload';
import { Router } from './router';

rollOnHover();

const start = () =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <Router />
    </React.StrictMode>
  );

// The page is fetched before anything is drawn: a loader that React has put up stays for 300 ms, even if the page comes
// at once. Until then the document shows the same letters itself.
if (opensOnFilm()) start();
else void preloadPortfolioRoute(window.location.pathname).then(start, start);
