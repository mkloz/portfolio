// Values from the approved 01-process prototype. Tuple order is preserved.

export const skillGroups = [
  ['Core', ['TypeScript', 'React', 'Next.js', 'Node.js', 'NestJS', 'Express']],
  [
    'Interface',
    [
      'Tailwind CSS',
      'shadcn/ui',
      'Radix UI',
      'React Router',
      'TanStack Router',
      'TanStack Query',
      'Zustand',
      'React Hook Form',
      'Vite',
      'Framer Motion',
      'GSAP',
      'Konva',
      'Recharts',
      'jsPDF',
      'Google Maps API',
      'PWA',
      'Axios'
    ]
  ],
  [
    'Server and data',
    [
      'PostgreSQL',
      'MySQL',
      'Redis',
      'Prisma',
      'Zod',
      'JWT',
      'Google OAuth',
      'Socket.IO',
      'Stripe',
      'OpenAI API',
      'Nodemailer',
      'React Email',
      'Handlebars',
      'Web Push',
      'Pino',
      'Swagger',
      'AWS S3',
      'OCI Object Storage'
    ]
  ],
  ['Testing', ['Vitest', 'Jest', 'Playwright', 'Testing Library', 'MSW', 'Supertest', 'Testcontainers', 'Pact']],
  [
    'Delivery and tooling',
    [
      'Docker',
      'GitHub Actions',
      'Nginx',
      'Oracle Cloud',
      'Cloudflare Pages',
      'Vercel',
      'Sentry',
      'OpenTelemetry',
      'Git',
      'ESLint',
      'Prettier',
      'Biome',
      'Oxlint',
      'Husky'
    ]
  ]
] as const;

export const skillProjects = {
  findafew: ['Findafew', 'https://findafew.today'],
  uevent: ['UEvent', 'https://uevent.mkloz.com'],
  webster: ['Webster', 'https://webster.mkloz.com'],
  chronos: ['Chronos', 'https://chronos.mkloz.com'],
  usof: ['Usof', 'https://usof.mkloz.com'],
  citywheels: ['Citywheels', 'https://citywheels.mkloz.com']
} as const;

export const projectTechnologyKeys = {
  findafew:
    'biome cloudflarepages docker framermotion git githubactions googleoauth gsap jwt msw nestjs nginx ociobjectstorage openai opentelemetry oraclecloud oxlint pact playwright postgresql prisma pwa radixui react reactemail reacthookform redis sentry shadcn socketio swagger tailwind tanstackquery tanstackrouter testcontainers testinglibrary typescript vite vitest webpush zod zustand nodejs',
  uevent:
    'awss3 docker eslint git googlemaps googleoauth husky jwt nestjs nginx nodemailer postgresql prettier prisma radixui react reactemail reacthookform reactrouter redis shadcn stripe swagger tailwind tanstackquery typescript vercel vite zod zustand nodejs',
  webster:
    'awss3 docker eslint git googleoauth husky jspdf jwt konva nestjs nginx nodemailer postgresql prettier prisma radixui react reactemail reacthookform reactrouter redis shadcn swagger tailwind tanstackquery typescript vercel vite zod zustand nodejs',
  chronos:
    'awss3 docker eslint git husky jwt nestjs nginx nodemailer pino postgresql prettier prisma radixui react reactemail reacthookform reactrouter recharts redis shadcn swagger tailwind tanstackquery typescript vercel vite zod zustand nodejs',
  usof: 'awss3 axios docker eslint express git handlebars husky jwt mysql nginx nodejs nodemailer prettier prisma radixui react reacthookform reactrouter shadcn swagger tailwind tanstackquery typescript vercel vite zod zustand',
  citywheels:
    'awss3 axios docker eslint git githubactions googleoauth handlebars husky jest jwt mysql nestjs nextjs nginx nodemailer prettier prisma radixui react reacthookform shadcn supertest swagger tailwind typescript zod nodejs'
} as const;

export const technologyKeyByName = {
  TypeScript: 'typescript',
  React: 'react',
  'Next.js': 'nextjs',
  'Node.js': 'nodejs',
  NestJS: 'nestjs',
  Express: 'express',
  'Tailwind CSS': 'tailwind',
  'shadcn/ui': 'shadcn',
  'Radix UI': 'radixui',
  'React Router': 'reactrouter',
  'TanStack Router': 'tanstackrouter',
  'TanStack Query': 'tanstackquery',
  Zustand: 'zustand',
  'React Hook Form': 'reacthookform',
  Vite: 'vite',
  'Framer Motion': 'framermotion',
  GSAP: 'gsap',
  Konva: 'konva',
  Recharts: 'recharts',
  jsPDF: 'jspdf',
  'Google Maps API': 'googlemaps',
  PWA: 'pwa',
  Axios: 'axios',
  PostgreSQL: 'postgresql',
  MySQL: 'mysql',
  Redis: 'redis',
  Prisma: 'prisma',
  Zod: 'zod',
  JWT: 'jwt',
  'Google OAuth': 'googleoauth',
  'Socket.IO': 'socketio',
  Stripe: 'stripe',
  'OpenAI API': 'openai',
  Nodemailer: 'nodemailer',
  'React Email': 'reactemail',
  Handlebars: 'handlebars',
  'Web Push': 'webpush',
  Pino: 'pino',
  Swagger: 'swagger',
  'AWS S3': 'awss3',
  'OCI Object Storage': 'ociobjectstorage',
  Vitest: 'vitest',
  Jest: 'jest',
  Playwright: 'playwright',
  'Testing Library': 'testinglibrary',
  MSW: 'msw',
  Supertest: 'supertest',
  Testcontainers: 'testcontainers',
  Pact: 'pact',
  Docker: 'docker',
  'GitHub Actions': 'githubactions',
  Nginx: 'nginx',
  'Oracle Cloud': 'oraclecloud',
  'Cloudflare Pages': 'cloudflarepages',
  Vercel: 'vercel',
  Sentry: 'sentry',
  OpenTelemetry: 'opentelemetry',
  Git: 'git',
  ESLint: 'eslint',
  Prettier: 'prettier',
  Biome: 'biome',
  Oxlint: 'oxlint',
  Husky: 'husky'
} as const;

export const portraitData = {
  cols: 68,
  rows: 73,
  v: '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',
  pw: 555,
  ph: 600
} as const;
