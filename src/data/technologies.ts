type TechnologyCategory = 'Frontend' | 'Backend' | 'Database' | 'DevOps' | 'Tools' | 'Full-Stack';

export interface Technology {
  name: string;
  category: TechnologyCategory;
}

const technology = (name: string, category: TechnologyCategory): Technology => ({ name, category });

/**
 * Lightweight technology metadata used to group case-study content.
 * Visual marks are rendered by the section itself, so bundling an icon
 * component for every catalog entry only added parse and transfer cost.
 */
export const technologies = {
  react: technology('React', 'Frontend'),
  nextjs: technology('Next.js', 'Frontend'),
  vite: technology('Vite', 'Frontend'),
  tailwind: technology('Tailwind CSS', 'Frontend'),
  reactrouter: technology('React Router', 'Frontend'),
  zustand: technology('Zustand', 'Frontend'),
  reacthookform: technology('React Hook Form', 'Frontend'),
  shadcn: technology('shadcn/ui', 'Frontend'),
  konva: technology('Konva', 'Frontend'),
  tanstackquery: technology('TanStack Query', 'Frontend'),
  tanstackrouter: technology('TanStack Router', 'Frontend'),
  radixui: technology('Radix UI', 'Frontend'),
  framermotion: technology('Framer Motion', 'Frontend'),
  gsap: technology('GSAP', 'Frontend'),
  pwa: technology('PWA', 'Frontend'),
  googlemaps: technology('Google Maps API', 'Frontend'),
  recharts: technology('Recharts', 'Frontend'),
  jspdf: technology('jsPDF', 'Frontend'),
  typescript: technology('TypeScript', 'Full-Stack'),
  nodejs: technology('Node.js', 'Full-Stack'),
  zod: technology('Zod', 'Full-Stack'),
  axios: technology('Axios', 'Full-Stack'),
  stripe: technology('Stripe', 'Full-Stack'),
  express: technology('Express', 'Backend'),
  nestjs: technology('NestJS', 'Backend'),
  prisma: technology('Prisma', 'Backend'),
  jwt: technology('JWT', 'Backend'),
  socketio: technology('Socket.IO', 'Backend'),
  googleoauth: technology('Google OAuth', 'Backend'),
  webpush: technology('Web Push', 'Backend'),
  nodemailer: technology('Nodemailer', 'Backend'),
  reactemail: technology('React Email', 'Backend'),
  handlebars: technology('Handlebars', 'Backend'),
  openai: technology('OpenAI API', 'Backend'),
  pino: technology('Pino', 'Backend'),
  mysql: technology('MySQL', 'Database'),
  postgresql: technology('PostgreSQL', 'Database'),
  redis: technology('Redis', 'Database'),
  docker: technology('Docker', 'DevOps'),
  githubactions: technology('GitHub Actions', 'DevOps'),
  awss3: technology('AWS S3', 'DevOps'),
  oraclecloud: technology('Oracle Cloud', 'DevOps'),
  cloudflarepages: technology('Cloudflare Pages', 'DevOps'),
  vercel: technology('Vercel', 'DevOps'),
  nginx: technology('Nginx', 'DevOps'),
  ociobjectstorage: technology('OCI Object Storage', 'DevOps'),
  sentry: technology('Sentry', 'DevOps'),
  opentelemetry: technology('OpenTelemetry', 'DevOps'),
  prettier: technology('Prettier', 'Tools'),
  eslint: technology('ESLint', 'Tools'),
  jest: technology('Jest', 'Tools'),
  swagger: technology('Swagger', 'Tools'),
  git: technology('Git', 'Tools'),
  vitest: technology('Vitest', 'Tools'),
  playwright: technology('Playwright', 'Tools'),
  testinglibrary: technology('Testing Library', 'Tools'),
  msw: technology('MSW', 'Tools'),
  testcontainers: technology('Testcontainers', 'Tools'),
  pact: technology('Pact', 'Tools'),
  supertest: technology('Supertest', 'Tools'),
  biome: technology('Biome', 'Tools'),
  oxlint: technology('Oxlint', 'Tools'),
  husky: technology('Husky', 'Tools')
} as const;
