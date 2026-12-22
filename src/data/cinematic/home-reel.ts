// Values from the approved 01-process prototype. Tuple order is preserved.

export const projectRows = [
  [
    'Findafew',
    'Sep 2025 to now',
    'A social planning app that forms small groups of 3 to 8 around a plan.',
    null,
    -58,
    [],
    'https://findafew.today'
  ],
  [
    'UEvent',
    '2025',
    'Find events on a map and buy tickets. Organisers get paid through their own Stripe accounts.',
    'img/uevent-app.jpg',
    57,
    ['uevent-frontend', 'uevent-backend'],
    'https://uevent.mkloz.com',
    'img/c-uevent.jpg'
  ],
  [
    'Webster',
    '2025',
    'A design studio in a browser tab: draw, edit and export to PNG, JPG and PDF, with undo and redo.',
    'img/webster-app.jpg',
    -58,
    ['webster-frontend', 'webster-backend'],
    'https://webster.mkloz.com',
    'img/c-webster.jpg'
  ],
  [
    'Chronos',
    '2025',
    'A shared calendar with drag and drop, recurring events, roles and public holidays for any country.',
    'img/chronos-app.jpg',
    -171,
    ['chronos-frontend', 'chronos-backend'],
    'https://chronos.mkloz.com',
    'img/c-chronos.jpg'
  ],
  [
    'Usof',
    '2024',
    'A forum on a hand-built Express API, with karma kept consistent by MySQL triggers.',
    'img/usof-app.jpg',
    -58,
    ['usof-frontend', 'usof-backend'],
    'https://usof.mkloz.com',
    'img/c-usof.jpg'
  ],
  [
    'Citywheels',
    '2023',
    'An online shop for city scooters and bikes. Each release ships only after tests pass against a real MySQL database.',
    'img/citywheels-app.jpg',
    57,
    ['citywheels-frontend', 'citywheels-backend'],
    'https://citywheels.mkloz.com',
    'img/c-citywheels.jpg'
  ]
] as const;

export const githubBase = 'https://github.com/mkloz/' as const;

export const projectSlugs = ['findafew', 'uevent', 'webster', 'chronos', 'usof', 'citywheels'] as const;
