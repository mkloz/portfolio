import './styles/style.css';
import './styles/letter-roll.css';
import './styles/material.css';

import React from 'react';
import ReactDOM from 'react-dom/client';

import { rollOnHover } from './components/motion/roll-hover';
import { Router } from './router';

rollOnHover();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>
);
