import { technologies } from '../technologies';
import { type Project, summaryOf } from './project';

export const chronosProject: Project = {
  ...summaryOf('chronos'),
  status: 'Completed',
  website: 'https://chronos.mkloz.com',
  image: {
    light: '/project-media/chronos/chronos-light.webp',
    dark: '/project-media/chronos/chronos-dark.webp'
  },

  highlights: [
    {
      title: 'Drag and resize',
      description: 'In the week view, drag an event to move it, or pull its edge to make it longer.'
    },
    {
      title: 'Repeating events',
      description: 'An event can repeat every few minutes, hours, days, weeks, months or years.'
    },
    {
      title: 'Sharing',
      description: 'A calendar is private, shared or public. The people in it are owners, admins or members.'
    },
    {
      title: 'Invitations',
      description: 'Invite someone to a calendar or to a single event. They get an email, and answer in the app.'
    },
    {
      title: 'Public holidays',
      description:
        'Choose a country and a year, and its holidays appear as a calendar. There are 115 countries to choose from.'
    },
    {
      title: 'Views',
      description:
        "Week, month and year. There's also a dashboard with what's next, a timer, the weather and charts of the month."
    }
  ],

  technologies: ['React', 'NestJS', 'PostgreSQL', 'TypeScript', 'Prisma', 'Redis', 'AWS S3', 'Docker'],
  detailedTechnologies: [
    technologies.react,
    technologies.vite,
    technologies.reactrouter,
    technologies.tanstackquery,
    technologies.zustand,
    technologies.reacthookform,
    technologies.tailwind,
    technologies.radixui,
    technologies.shadcn,
    technologies.recharts,
    technologies.nestjs,
    technologies.prisma,
    technologies.jwt,
    technologies.reactemail,
    technologies.nodemailer,
    technologies.pino,
    {
      name: 'Nager.Date API',
      category: 'Backend'
    },
    technologies.postgresql,
    technologies.redis,
    technologies.docker,
    technologies.awss3,
    technologies.nginx,
    technologies.vercel,
    technologies.swagger,
    technologies.eslint,
    technologies.prettier,
    technologies.husky,
    technologies.git,
    technologies.typescript,
    technologies.zod
  ],

  developmentJourney: [
    {
      id: 'planning',
      title: 'The plan',
      duration: 'Week 1',
      technologies: ['System design', 'Database design', 'API design'],
      decisions: [
        {
          decision: 'Calendar views from scratch',
          reasoning: 'Ready-made calendars were too rigid for dragging, resizing and a year view.'
        },
        {
          decision: 'NestJS and Prisma',
          reasoning: 'Modules keep the API in order, and Prisma checks the types of every query.'
        }
      ],
      achievements: ['The schema for calendars, events, repeats, invitations and roles']
    },
    {
      id: 'database',
      title: 'The data',
      duration: 'Week 1',
      technologies: ['PostgreSQL', 'Prisma', 'Redis', 'AWS S3'],
      decisions: [
        {
          decision: 'Only the rule is saved',
          reasoning:
            'A repeating event is one row that says how often. Its dates are worked out when the calendar shows them.'
        },
        {
          decision: 'Refresh tokens in Redis',
          reasoning: 'They expire by themselves, and deleting one ends that session.'
        }
      ],
      achievements: ['Invitations that are pending, accepted or declined', 'Avatars in S3']
    },
    {
      id: 'backend',
      title: 'The API',
      duration: 'Weeks 1 to 4',
      technologies: ['NestJS', 'Prisma', 'JWT', 'React Email', 'Pino', 'Swagger'],
      decisions: [
        {
          decision: 'Holidays from Nager.Date',
          reasoning: "It's a public API. Loading a year again replaces that year and leaves the others alone."
        },
        { decision: 'Logs in JSON', reasoning: 'Pino writes every request as one line that can be searched.' }
      ],
      achievements: [
        'Emails written in React Email',
        'JWT sign-in, rate limiting and Helmet headers',
        '39 routes, documented in Swagger'
      ]
    },
    {
      id: 'frontend',
      title: 'The interface',
      duration: 'Weeks 1 to 4',
      technologies: ['React', 'TanStack Query', 'Zustand', 'shadcn/ui', 'Recharts'],
      decisions: [
        {
          decision: 'Zustand and TanStack Query',
          reasoning:
            'Zustand remembers which calendars you had switched on. TanStack Query fetches and caches the events in them.'
        }
      ],
      achievements: [
        'The three views, and the dashboard with charts in Recharts',
        'A list of public calendars to search and join',
        'Layouts for phone, tablet and desktop'
      ]
    },
    {
      id: 'deployment',
      title: 'Going live',
      duration: 'Week 4',
      technologies: ['Docker', 'Nginx', 'AWS S3', 'Vercel'],
      decisions: [
        {
          decision: 'Docker for the API',
          reasoning: 'PostgreSQL and Redis run in containers too, and Nginx in front handles HTTPS.'
        }
      ],
      achievements: ['Live at chronos.mkloz.com, hosted on Vercel']
    }
  ],

  gallery: [
    { title: 'Sign in', image: '/project-media/chronos/auth.webp' },
    { title: 'Cover', image: '/project-media/chronos/introduction.webp' },
    { title: 'Dashboard', image: '/project-media/chronos/dashboard.webp' },
    { title: '404 page', image: '/project-media/chronos/404.webp' },
    { title: 'Landing page', image: '/project-media/chronos/hero.webp' },
    { title: 'Month view', image: '/project-media/chronos/month.webp' },
    { title: 'On every screen', image: '/project-media/chronos/responsive.webp' },
    { title: 'Week view', image: '/project-media/chronos/chronos-dark.webp' },
    { title: 'Year view', image: '/project-media/chronos/year.webp' },
    { title: 'Database schema', image: '/project-media/chronos/db-schema.webp' },
    { title: 'Deployment diagram', image: '/project-media/chronos/deploy-diagram.webp' },
    { title: 'Use case diagram', image: '/project-media/chronos/use-case-diagram.webp' }
  ],
  demo: [
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/chronos/chronos-desktop-demo.mp4',
      device: 'desktop',
      length: '2:59',
      preview: '/project-media/chronos/demo-desktop-preview.webp'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/chronos/chronos-mobile-demo.mp4',
      device: 'mobile',
      length: '1:25',
      preview: '/project-media/chronos/demo-mobile-preview.webp'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/chronos/chronos-tablet-demo.mp4',
      device: 'tablet',
      length: '2:02',
      preview: '/project-media/chronos/demo-tablet-preview.webp'
    }
  ]
};
