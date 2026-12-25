import { technologies } from '../technologies';
import { type Project, summaryOf } from './project';

export const findafewProject: Project = {
  ...summaryOf('findafew'),
  status: 'In progress',
  website: 'https://findafew.today',
  image: {
    light: '/project-media/findafew/findafew-light.webp',
    dark: '/project-media/findafew/findafew-dark.webp'
  },

  highlights: [
    {
      title: 'Matching',
      description:
        'You answer a Big Five questionnaire and pick your interests. A search then compares possible groups and proposes the one that fits together best.'
    },
    {
      title: 'You see the group first',
      description: 'Before you say yes, you can see who else is in it, how well you all fit and what the plan is.'
    },
    {
      title: 'Chat',
      description:
        'Group and direct messages with typing and online status. If the app is closed, you get a push notification.'
    },
    {
      title: 'Moderation',
      description:
        'When someone reports a message or a person, OpenAI drafts an assessment and a moderator makes the decision.'
    },
    {
      title: 'Your data',
      description:
        'Personality results stay private until you share them. You can export your data or delete the account.'
    },
    {
      title: 'On your phone',
      description: "It's a web app, but it installs like any other and copes when the connection drops."
    }
  ],

  technologies: [
    'React',
    'TypeScript',
    'NestJS',
    'PostgreSQL',
    'Prisma',
    'Redis',
    'Socket.IO',
    'Oracle Cloud',
    'Docker',
    'Cloudflare Pages',
    'Vite',
    'TanStack Query',
    'Zustand',
    'Tailwind CSS',
    'Radix UI',
    'GitHub Actions'
  ],
  detailedTechnologies: [
    technologies.react,
    technologies.vite,
    technologies.tanstackrouter,
    technologies.tanstackquery,
    technologies.zustand,
    technologies.reacthookform,
    technologies.tailwind,
    technologies.radixui,
    technologies.shadcn,
    technologies.framermotion,
    technologies.gsap,
    technologies.pwa,
    technologies.nestjs,
    technologies.prisma,
    technologies.socketio,
    technologies.jwt,
    technologies.googleoauth,
    technologies.webpush,
    technologies.reactemail,
    technologies.openai,
    technologies.postgresql,
    technologies.redis,
    technologies.docker,
    technologies.githubactions,
    technologies.cloudflarepages,
    technologies.oraclecloud,
    technologies.ociobjectstorage,
    technologies.nginx,
    technologies.sentry,
    technologies.opentelemetry,
    technologies.vitest,
    technologies.playwright,
    technologies.testinglibrary,
    technologies.msw,
    technologies.testcontainers,
    technologies.pact,
    technologies.biome,
    technologies.oxlint,
    technologies.swagger,
    technologies.git,
    technologies.typescript,
    technologies.zod
  ],

  developmentJourney: [
    {
      id: 'planning',
      title: 'The idea',
      duration: 'Sep 2025 to Feb 2026',
      technologies: ['Product research', 'Psychometrics', 'Domain modelling'],
      decisions: [
        {
          decision: 'A public personality test',
          reasoning:
            "The questions come from IPIP, a free and well-studied set. There's a form with 30 of them and one with 50."
        },
        {
          decision: 'The activity comes first',
          reasoning: 'People join to do something, so a plan is the first thing you see. Profiles come after it.'
        },
        {
          decision: 'Coding agents',
          reasoning:
            'I work with them, by rules that are kept in the repository. Their changes go through the same checks as mine.'
        }
      ],
      achievements: [
        'A map of the whole app, from signing up to the day you meet',
        'Rules for accessibility, reduced motion and offline use, set before the first screen'
      ]
    },
    {
      id: 'database',
      title: 'The data',
      duration: 'Apr 2026 to now',
      technologies: ['PostgreSQL', 'Prisma', 'Redis', 'OCI Object Storage'],
      decisions: [
        {
          decision: 'PostgreSQL',
          reasoning: 'There are 127 tables with 295 relations between them. A relational database is made for that.'
        },
        {
          decision: 'Redis',
          reasoning: 'It holds what should expire by itself: sessions, one-time codes, rate limits and cached answers.'
        },
        {
          decision: 'Files outside the database',
          reasoning:
            'Photos and attachments are in OCI Object Storage, behind an interface that another provider could take over.'
        }
      ],
      achievements: [
        'Integration tests against a real PostgreSQL and Redis, started by Testcontainers',
        'Export, deactivation and deletion of an account'
      ]
    },
    {
      id: 'backend',
      title: 'The API',
      duration: 'Apr 2026 to now',
      technologies: ['NestJS', 'Socket.IO', 'OpenAI API', 'OpenTelemetry', 'Sentry', 'Pact'],
      decisions: [
        {
          decision: 'Shadow mode for moderation',
          reasoning:
            "At first OpenAI's assessments are only recorded. They get more say when they hold up against an evaluation set."
        },
        {
          decision: '28 modules',
          reasoning:
            'Each part of the app has its own. Permissions are checked in the API, whatever the interface shows.'
        }
      ],
      achievements: [
        'Matching that scores every pair on personality and interests, then searches for the best group of 3 to 8',
        'Chat, online status and plan updates over Socket.IO, and web push',
        'Request traces in OpenTelemetry, errors in Sentry',
        '1,166 tests, Pact contracts and a check that catches breaking changes to the API'
      ]
    },
    {
      id: 'frontend',
      title: 'The interface',
      duration: 'Feb 2026 to now',
      technologies: ['React 19', 'TanStack Router', 'TanStack Query', 'Zustand', 'Tailwind CSS', 'Playwright'],
      decisions: [
        {
          decision: 'Scenario mode',
          reasoning:
            'A build of the app that runs on made-up data without a backend. I can open any screen in any state with it, and the public demo is the same build.'
        },
        {
          decision: '21 features, kept apart',
          reasoning: 'A check fails when one feature imports from the inside of another.'
        }
      ],
      achievements: [
        'Onboarding, explore, starting a plan, reviewing a group, chat and settings',
        '1,758 unit tests, and 192 Playwright journeys over 120+ states of the app',
        'Accessibility checks with axe-core and speed checks with Lighthouse'
      ]
    },
    {
      id: 'deployment',
      title: 'Going live',
      duration: 'Jun 2026 to now',
      technologies: ['GitHub Actions', 'Cloudflare Pages', 'Oracle Cloud', 'Nginx', 'Docker'],
      decisions: [
        {
          decision: 'Two hosts',
          reasoning:
            'The app is on Cloudflare Pages. The API keeps chat connections open and runs background workers, so it has its own ARM server on Oracle Cloud.'
        },
        {
          decision: 'Seven checks before a deploy',
          reasoning:
            "Static checks, contracts, a secret scan, three kinds of tests and a build. If one fails, the deploy doesn't start."
        }
      ],
      achievements: ['CodeQL and a dependency review on top of those', 'Live at findafew.today']
    }
  ],

  gallery: [
    { title: 'Findafew', image: '/project-media/findafew/showcase-findafew.webp' },
    { title: 'From an idea to a meetup', image: '/project-media/findafew/showcase-app.webp' },
    { title: 'Explore', image: '/project-media/findafew/showcase-discover.webp' },
    { title: 'Starting from an idea', image: '/project-media/findafew/showcase-start-from-an-idea.webp' },
    { title: 'The plan builder', image: '/project-media/findafew/showcase-start-a-plan.webp' },
    { title: 'The group', image: '/project-media/findafew/showcase-your-group.webp' },
    { title: 'Group chat', image: '/project-media/findafew/showcase-talk-it-through.webp' },
    { title: 'On the day', image: '/project-media/findafew/showcase-on-the-day.webp' },
    { title: 'Notifications', image: '/project-media/findafew/showcase-stay-in-the-loop.webp' },
    { title: 'The questionnaire', image: '/project-media/findafew/showcase-getting-started.webp' },
    { title: 'Appearance settings', image: '/project-media/findafew/showcase-make-it-yours.webp' },
    { title: 'Plans nearby', image: '/project-media/findafew/showcase-plans-near-you.webp' }
  ],
  demo: [
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/findafew/findafew-desktop-demo.mp4',
      device: 'desktop',
      length: '1:23',
      preview: '/project-media/findafew/demo-desktop-preview.webp'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/findafew/findafew-mobile-demo.mp4',
      device: 'mobile',
      length: '1:23',
      preview: '/project-media/findafew/demo-mobile-preview.webp'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/findafew/findafew-tablet-demo.mp4',
      device: 'tablet',
      length: '1:23',
      preview: '/project-media/findafew/demo-tablet-preview.webp'
    }
  ]
};
