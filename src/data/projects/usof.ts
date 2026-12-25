import { technologies } from '../technologies';
import { type Project, summaryOf } from './project';

export const usofProject: Project = {
  ...summaryOf('usof'),
  status: 'Completed',
  website: 'https://usof.mkloz.com',
  image: {
    dark: '/project-media/usof/usof-dark.webp',
    light: '/project-media/usof/usof-light.webp'
  },

  highlights: [
    {
      title: 'Posts and comments',
      description: 'Write a post in a category, reply to comments, add emoji and save posts to read later.'
    },
    {
      title: 'Votes and karma',
      description: 'A like or a dislike changes the rating of the post or comment, and of the person who wrote it.'
    },
    {
      title: 'Old posts',
      description: 'A post that has had no new comments for a month is archived. A job looks for them every 12 hours.'
    },
    {
      title: 'Backups',
      description: 'The data is saved every hour, the triggers every 3 hours and the schema every 6.'
    },
    {
      title: 'Accounts',
      description:
        'One-time codes confirm an email address and reset a password. Sign-in uses JWT, and requests are rate limited.'
    },
    { title: 'API docs', description: 'The whole API is described in one OpenAPI file, and Swagger UI shows it.' }
  ],

  technologies: ['React', 'Node.js', 'Express', 'MySQL', 'TypeScript', 'Prisma', 'AWS S3', 'Docker'],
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
    technologies.nodejs,
    technologies.express,
    technologies.prisma,
    technologies.jwt,
    technologies.nodemailer,
    technologies.handlebars,
    {
      name: 'Cron jobs',
      category: 'Backend'
    },
    technologies.mysql,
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
    technologies.zod,
    technologies.axios
  ],

  developmentJourney: [
    {
      id: 'database',
      title: 'The data',
      duration: 'Oct 2024',
      technologies: ['MySQL', 'Prisma', 'SQL triggers'],
      decisions: [
        {
          decision: 'MySQL counts the votes',
          reasoning:
            'Twelve triggers update the ratings each time a vote is added, changed or removed, so a number always matches its votes.'
        },
        {
          decision: "Prisma, and SQL where it's needed",
          reasoning:
            "Prisma runs the queries. It can't describe triggers, so those are written by hand in the first migration."
        }
      ],
      achievements: ['The schema, with nested comments, votes and one-time codes']
    },
    {
      id: 'backend',
      title: 'The API',
      duration: 'Oct to Nov 2024',
      technologies: ['Node.js', 'Express', 'TypeScript', 'Zod', 'JWT', 'Swagger'],
      decisions: [
        {
          decision: 'Plain Express',
          reasoning: 'The routers, controllers, services and middleware are put together by hand.'
        },
        { decision: 'Zod', reasoning: 'Bad input gets a clear error before it reaches a service.' }
      ],
      achievements: [
        'Emails with one-time codes, made with Handlebars',
        'Rate limiting, Helmet headers and a request log',
        'Image uploads to S3'
      ]
    },
    {
      id: 'frontend',
      title: 'The interface',
      duration: 'Nov 2024 to Feb 2025',
      technologies: ['React', 'TanStack Query', 'Zustand', 'React Hook Form', 'shadcn/ui'],
      decisions: [
        {
          decision: 'Two places for state',
          reasoning: 'What comes from the server is in TanStack Query. What is open on the screen is in Zustand.'
        }
      ],
      achievements: [
        'Feeds that load as you scroll, posts, categories, favourites and profiles',
        'Light and dark themes',
        'Layouts for phone, tablet and desktop'
      ]
    },
    {
      id: 'deployment',
      title: 'Going live',
      duration: 'Feb 2025',
      technologies: ['Docker', 'Nginx', 'AWS S3', 'Vercel', 'Cron jobs'],
      decisions: [
        {
          decision: 'Jobs inside the API',
          reasoning: 'Backups and archiving are cron jobs in the same process, so there is no separate worker to run.'
        }
      ],
      achievements: ['The API in Docker, behind Nginx with HTTPS', 'Live at usof.mkloz.com, hosted on Vercel']
    }
  ],

  gallery: [
    { title: 'Recent posts', image: '/project-media/usof/usof-light.webp' },
    { title: 'Cover', image: '/project-media/usof/introduction.webp' },
    { title: 'A post', image: '/project-media/usof/article.webp' },
    { title: 'All posts', image: '/project-media/usof/posts.webp' },
    { title: 'Categories', image: '/project-media/usof/categories.webp' },
    { title: 'Favourites', image: '/project-media/usof/favorites.webp' },
    { title: 'Profile', image: '/project-media/usof/user.webp' },
    { title: 'Dark theme', image: '/project-media/usof/dark-mode.webp' },
    { title: 'Database schema', image: '/project-media/usof/db-schema.webp' },
    { title: 'Deployment diagram', image: '/project-media/usof/deploy-diagram.webp' },
    { title: 'Use case diagram', image: '/project-media/usof/use-case-diagram.webp' },
    { title: 'API docs', image: '/project-media/usof/open-api.webp' }
  ],
  demo: [
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/usof/usof-desktop.mp4',
      device: 'desktop',
      preview: '/project-media/usof/demo-desktop-preview.webp',
      length: '2:15'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/usof/usof-mobile.mp4',
      device: 'mobile',
      preview: '/project-media/usof/demo-mobile-preview.webp',
      length: '1:27'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/usof/usof-tablet.mp4',
      device: 'tablet',
      preview: '/project-media/usof/demo-tablet-preview.webp',
      length: '1:26'
    }
  ]
};
