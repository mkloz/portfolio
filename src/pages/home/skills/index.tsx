// Every group shows at once: a still page has nothing to hide behind tabs.
const CATEGORIES = [
  {
    name: 'Frontend',
    technologies: [
      'React',
      'TypeScript',
      'Next.js',
      'Vite',
      'TanStack Router',
      'TanStack Query',
      'React Router',
      'Zustand',
      'React Hook Form',
      'Tailwind CSS',
      'Radix UI',
      'ShadCN',
      'Framer Motion',
      'GSAP',
      'Konva',
      'Recharts',
      'Google Maps API',
      'PWA'
    ]
  },
  {
    name: 'Backend',
    technologies: [
      'Node.js',
      'NestJS',
      'Express',
      'Prisma',
      'Socket.IO',
      'OpenAI API',
      'Stripe Connect',
      'JWT',
      'Google OAuth',
      'Web Push',
      'Zod',
      'React Email',
      'Nodemailer',
      'Handlebars',
      'Pino',
      'Cron jobs'
    ]
  },
  { name: 'Database', technologies: ['PostgreSQL', 'Redis', 'MongoDB', 'MySQL'] },
  {
    name: 'DevOps',
    technologies: [
      'Docker',
      'Docker Compose',
      'GitHub Actions',
      'Nginx',
      'Linux',
      'AWS',
      'AWS S3',
      'Oracle Cloud',
      'Cloudflare Pages',
      'Vercel',
      'PM2',
      'OpenTelemetry',
      'Sentry',
      'CodeQL',
      'Gitleaks'
    ]
  },
  {
    name: 'Tools',
    technologies: [
      'Claude Code',
      'Codex',
      'v0',
      'Git',
      'Vitest',
      'Jest',
      'Playwright',
      'Testing Library',
      'Supertest',
      'Testcontainers',
      'Pact',
      'MSW',
      'axe-core',
      'Lighthouse',
      'Swagger',
      'ESLint',
      'Biome',
      'Oxlint',
      'Prettier',
      'Husky'
    ]
  }
] as const;

export const Skills = () => (
  <section id="skills" aria-labelledby="skills-title" className="content-shell px-5 py-20 md:px-8 md:py-32 lg:px-12">
    <h2 id="skills-title" className="section-type">
      Skills
    </h2>

    <div className="mt-12 border-t border-current/20 md:mt-16">
      {CATEGORIES.map((category) => {
        return (
          <section
            key={category.name}
            aria-labelledby={`skills-${category.name}`}
            className="grid gap-4 border-b border-current/20 py-7 md:grid-cols-12 md:gap-10 md:py-9">
            <h3 id={`skills-${category.name}`} className="simple-stage md:col-span-4 lg:col-span-3">
              {category.name}
            </h3>
            <div className="md:col-span-8 lg:col-span-9">
              <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-base md:text-lg">
                {category.technologies.map((technology) => (
                  <li key={technology}>{technology}</li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  </section>
);
