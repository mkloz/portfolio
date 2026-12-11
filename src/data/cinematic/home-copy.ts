// Copy from the approved 01-process prototype.
export const hero = {
  name: 'Mykhailo Kloz',
  role: 'Software engineer  /  Manchester, UK',
  introduction: ['Instead of a list', 'of what I can do,', "here's one product,", 'built in front of you.'],
  navigation: [
    ['Projects', '#', 'work'],
    ['GitHub', 'https://github.com/mkloz'],
    ['Get in touch', 'mailto:mykhailo.kloz@gmail.com']
  ]
} as const;

export const footer = {
  heading: "Let's talk",
  email: 'mykhailo.kloz@gmail.com',
  phone: '+44 7388 232276',
  phoneHref: 'tel:+447388232276',
  location: 'Manchester, UK',
  elsewhere: [
    ['GitHub ↗', 'https://github.com/mkloz'],
    ['LinkedIn ↗', 'https://www.linkedin.com/in/mkloz'],
    ['Telegram ↗', 'https://mkl0z.t.me'],
    ['WhatsApp ↗', 'https://wa.me/380994577468']
  ],
  navigation: [
    ['The build', 'process'],
    ['Projects', 'work'],
    ['Skills', 'skills'],
    ['Back to the top ↑', 'top']
  ],
  copyright: '© 2026 Mykhailo Kloz'
} as const;

export const matchingCopy = {
  note: 'Simulated people, the real algorithm.',
  pairs: 'pairs scored, each once',
  beamWidth: '2,048',
  beamCaption: 'best partial groups kept at each step',
  groupCaption: 'people in your group',
  result: 'Your few.',
  replay: 'Run again'
} as const;

export const accessibleProcess = {
  heading: 'The build: Findafew, from a table to a live app',
  paragraphs: [
    'Data: the core tables (users, interests, personality assessments, activities, groups, group members, plans, group proposals, pair scores, chats and messages), then the whole schema: 127 tables and 295 relations in PostgreSQL through Prisma.',
    'Backend: 28 NestJS modules, 287 HTTP routes and a Socket.IO gateway. Matching scores every pair once (54% Big Five traits, 40% shared interests, 6% personality type; up to 1,275 pairs) and a beam search of width 2,048 forms the group.',
    'Interface: React, Vite, TanStack Router and Query, Zustand and Tailwind, from wireframe lines to the real Open plans screen.',
    'Ship: seven parallel gates in GitHub Actions (static checks, contract tests, secret scan, unit, integration and end-to-end tests, build), then deployment to an ARM server on Oracle Cloud; the PWA goes to Cloudflare Pages. 3,116 tests in all.',
    'Live at findafew.today. The finished screen becomes the first entry of the project reel: Findafew, UEvent, Webster, Chronos, Usof and Citywheels.'
  ]
} as const;

export const reelHeading = ['Selected work', 'Six projects, 2023 to now'] as const;

export const accessibleSkills = [
  {
    name: 'Core',
    items: [
      'TypeScript, used in all six projects',
      'React, used in all six projects',
      'Next.js, used in Citywheels',
      'Node.js, used in all six projects',
      'NestJS, used in Findafew, UEvent, Webster, Chronos and Citywheels',
      'Express, used in Usof'
    ]
  },
  {
    name: 'Interface',
    items: [
      'Tailwind CSS, used in all six projects',
      'shadcn/ui, used in all six projects',
      'Radix UI, used in all six projects',
      'React Router, used in UEvent, Webster, Chronos and Usof',
      'TanStack Router, used in Findafew',
      'TanStack Query, used in Findafew, UEvent, Webster, Chronos and Usof',
      'Zustand, used in Findafew, UEvent, Webster, Chronos and Usof',
      'React Hook Form, used in all six projects',
      'Vite, used in Findafew, UEvent, Webster, Chronos and Usof',
      'Framer Motion, used in Findafew',
      'GSAP, used in Findafew',
      'Konva, used in Webster',
      'Recharts, used in Chronos',
      'jsPDF, used in Webster',
      'Google Maps API, used in UEvent',
      'PWA, used in Findafew',
      'Axios, used in Usof and Citywheels'
    ]
  },
  {
    name: 'Server and data',
    items: [
      'PostgreSQL, used in Findafew, UEvent, Webster and Chronos',
      'MySQL, used in Usof and Citywheels',
      'Redis, used in Findafew, UEvent, Webster and Chronos',
      'Prisma, used in all six projects',
      'Zod, used in all six projects',
      'JWT, used in all six projects',
      'Google OAuth, used in Findafew, UEvent, Webster and Citywheels',
      'Socket.IO, used in Findafew',
      'Stripe, used in UEvent',
      'OpenAI API, used in Findafew',
      'Nodemailer, used in UEvent, Webster, Chronos, Usof and Citywheels',
      'React Email, used in Findafew, UEvent, Webster and Chronos',
      'Handlebars, used in Usof and Citywheels',
      'Web Push, used in Findafew',
      'Pino, used in Chronos',
      'Swagger, used in all six projects',
      'AWS S3, used in UEvent, Webster, Chronos, Usof and Citywheels',
      'OCI Object Storage, used in Findafew'
    ]
  },
  {
    name: 'Testing',
    items: [
      'Vitest, used in Findafew',
      'Jest, used in Citywheels',
      'Playwright, used in Findafew',
      'Testing Library, used in Findafew',
      'MSW, used in Findafew',
      'Supertest, used in Citywheels',
      'Testcontainers, used in Findafew',
      'Pact, used in Findafew'
    ]
  },
  {
    name: 'Delivery and tooling',
    items: [
      'Docker, used in all six projects',
      'GitHub Actions, used in Findafew and Citywheels',
      'Nginx, used in all six projects',
      'Oracle Cloud, used in Findafew',
      'Cloudflare Pages, used in Findafew',
      'Vercel, used in UEvent, Webster, Chronos and Usof',
      'Sentry, used in Findafew',
      'OpenTelemetry, used in Findafew',
      'Git, used in all six projects',
      'ESLint, used in UEvent, Webster, Chronos, Usof and Citywheels',
      'Prettier, used in UEvent, Webster, Chronos, Usof and Citywheels',
      'Biome, used in Findafew',
      'Oxlint, used in Findafew',
      'Husky, used in UEvent, Webster, Chronos, Usof and Citywheels'
    ]
  }
] as const;
