import { technologies } from '../technologies';
import { type Project, summaryOf } from './project';

export const ueventProject: Project = {
  ...summaryOf('uevent'),
  status: 'Completed',
  website: 'https://uevent.mkloz.com',
  image: {
    dark: '/project-media/uevent/uevent-dark.webp',
    light: '/project-media/uevent/uevent-light.webp'
  },

  highlights: [
    {
      title: 'Organisers get paid directly',
      description: 'Each organiser connects a Stripe account, and ticket money goes into it. UEvent never holds it.'
    },
    {
      title: 'QR tickets',
      description:
        "The QR code on a ticket opens a page that marks it as used. Only the organiser's own account can do that."
    },
    {
      title: 'Events on a map',
      description:
        'Events can be a grid, a list or pins on Google Maps. Organisers set the venue by searching for its address.'
    },
    {
      title: 'Organiser pages',
      description: "An organiser's page has its events, news and followers. They can also give out promo codes."
    },
    {
      title: 'Search',
      description:
        'Filter by text, date, price, format and theme. You can send someone a link to exactly what you found.'
    },
    {
      title: 'Notifications',
      description:
        'News from an organiser, changes to an event, replies to a comment. You choose the app, email, both or neither.'
    }
  ],

  technologies: ['NestJS', 'React', 'PostgreSQL', 'TypeScript', 'Prisma', 'Stripe', 'Redis', 'AWS S3', 'Docker'],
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
    technologies.googlemaps,
    technologies.nestjs,
    technologies.prisma,
    technologies.jwt,
    technologies.googleoauth,
    technologies.stripe,
    technologies.reactemail,
    technologies.nodemailer,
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
          decision: 'Stripe Connect',
          reasoning: 'Without it, UEvent would have to collect the ticket money and pay it out itself.'
        },
        {
          decision: 'A map',
          reasoning: 'People look for something near them, so every venue is stored with its coordinates.'
        },
        { decision: 'Google sign-in', reasoning: 'Nobody has to make up another password to buy a ticket.' }
      ],
      achievements: [
        'The schema: 15 tables for people, organisers, events, tickets, payments and comments',
        'The plan of the API: NestJS behind Nginx, with PostgreSQL, Redis, S3 and Stripe'
      ]
    },
    {
      id: 'database',
      title: 'Data and payments',
      duration: 'Weeks 1 to 2',
      technologies: ['PostgreSQL', 'Prisma', 'Redis', 'AWS S3', 'Stripe'],
      decisions: [
        {
          decision: 'Stripe has to confirm first',
          reasoning:
            "The browser's word isn't enough. The attendee, the ticket and the payment are saved in one transaction, after a signed webhook from Stripe."
        },
        {
          decision: 'Images in S3',
          reasoning: 'Event posters and logos are uploaded there, and the database keeps only their addresses.'
        },
        {
          decision: 'Sessions in Redis',
          reasoning:
            'Refresh tokens expire by themselves. Resetting a password deletes all of them, which signs you out on every device.'
        }
      ],
      achievements: [
        'Promo codes that are Stripe coupons underneath',
        'Organisers marked as verified once Stripe lets them take payments'
      ]
    },
    {
      id: 'backend',
      title: 'The API',
      duration: 'Weeks 1 to 4',
      technologies: ['NestJS', 'Prisma', 'JWT', 'Google OAuth', 'React Email', 'Swagger'],
      decisions: [
        {
          decision: 'A module for each subject',
          reasoning: 'Events, companies, tickets, payments, comments and notifications each have their own.'
        },
        {
          decision: 'Emails in React',
          reasoning: 'All nine of them are React components, written like the rest of the interface.'
        }
      ],
      achievements: [
        'Event search, including by distance from a point',
        '72 routes, documented in Swagger',
        'Rate limiting, Helmet headers and a health check'
      ]
    },
    {
      id: 'frontend',
      title: 'The interface',
      duration: 'Weeks 1 to 4',
      technologies: ['React', 'TanStack Query', 'Zustand', 'React Hook Form', 'shadcn/ui', 'Google Maps API'],
      decisions: [
        { decision: 'Filters in the URL', reasoning: 'Reload the page or press back, and the search is still there.' },
        {
          decision: 'shadcn/ui and Tailwind',
          reasoning: 'The same buttons, forms and dialogs are used on every page, on a phone and on a desktop.'
        }
      ],
      achievements: [
        'Event pages, the map, tickets with QR codes and profiles',
        'Organiser pages with news, followers and promo codes',
        'Forms for creating an event, and the list of who is coming'
      ]
    },
    {
      id: 'deployment',
      title: 'Going live',
      duration: 'Week 5',
      technologies: ['Docker', 'Nginx', 'Vercel'],
      decisions: [
        {
          decision: 'Vercel and Docker',
          reasoning:
            "The frontend is static files, so it's on Vercel. The API runs in Docker next to PostgreSQL and Redis, with Nginx in front for HTTPS."
        }
      ],
      achievements: ['Live at uevent.mkloz.com', 'Lint and formatting on every commit, with Husky']
    }
  ],

  gallery: [
    { title: 'Home page', image: '/project-media/uevent/uevent-light.webp' },
    { title: 'Cover', image: '/project-media/uevent/introduction.webp' },
    { title: 'Sign in', image: '/project-media/uevent/auth.webp' },
    { title: '404 page', image: '/project-media/uevent/404.webp' },
    { title: 'An event', image: '/project-media/uevent/event.webp' },
    { title: 'Profile settings', image: '/project-media/uevent/profile.webp' },
    { title: 'An organiser', image: '/project-media/uevent/company.webp' },
    { title: 'Database schema', image: '/project-media/uevent/db-schema.webp' },
    { title: 'Organiser news', image: '/project-media/uevent/company-news.webp' },
    { title: 'Deployment diagram', image: '/project-media/uevent/deployment-diagram.webp' },
    { title: 'Events on the map', image: '/project-media/uevent/map.webp' },
    { title: 'Use case diagram', image: '/project-media/uevent/use-case-diagram.webp' }
  ],
  demo: [
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/uevent/uevent-desktop-demo.mp4',
      device: 'desktop',
      length: '4:26',
      preview: '/project-media/uevent/demo-desktop-preview.webp'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/uevent/uevent-mobile-demo.mp4',
      device: 'mobile',
      length: '3:01',
      preview: '/project-media/uevent/demo-mobile-preview.webp'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/uevent/uevent-tablet-demo.mp4',
      device: 'tablet',
      length: '3:52',
      preview: '/project-media/uevent/demo-tablet-preview.webp'
    }
  ]
};
