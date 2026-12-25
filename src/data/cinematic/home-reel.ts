import { projectSummaries } from '../project-summaries';

/** What a project is, as the lists of projects say it. */
const line = (slug: string) => projectSummaries.find((project) => project.slug === slug)?.cardSummary ?? '';

// Values from the approved 01-process prototype. Tuple order is preserved.

export const projectRows = [
  ['Findafew', 'Sep 2025 to now', line('findafew'), null, -100, [], 'https://findafew.today'],
  [
    'UEvent',
    '2025',
    line('uevent'),
    'img/uevent-app.jpg',
    -56,
    ['uevent-frontend', 'uevent-backend'],
    'https://uevent.mkloz.com',
    'img/c-uevent.jpg'
  ],
  [
    'Webster',
    '2025',
    line('webster'),
    'img/webster-app.jpg',
    -100,
    ['webster-frontend', 'webster-backend'],
    'https://webster.mkloz.com',
    'img/c-webster.jpg'
  ],
  [
    'Chronos',
    '2025',
    line('chronos'),
    'img/chronos-app.jpg',
    -144,
    ['chronos-frontend', 'chronos-backend'],
    'https://chronos.mkloz.com',
    'img/c-chronos.jpg'
  ],
  [
    'Usof',
    '2024',
    line('usof'),
    'img/usof-app.jpg',
    -100,
    ['usof-frontend', 'usof-backend'],
    'https://usof.mkloz.com',
    'img/c-usof.jpg'
  ],
  [
    'Citywheels',
    '2023',
    line('citywheels'),
    'img/citywheels-app.jpg',
    -56,
    ['citywheels-frontend', 'citywheels-backend'],
    'https://citywheels.mkloz.com',
    'img/c-citywheels.jpg'
  ]
] as const;

export const githubBase = 'https://github.com/mkloz/' as const;

export const projectSlugs = ['findafew', 'uevent', 'webster', 'chronos', 'usof', 'citywheels'] as const;
