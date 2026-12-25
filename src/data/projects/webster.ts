import { technologies } from '../technologies';
import { type Project, summaryOf } from './project';

export const websterProject: Project = {
  ...summaryOf('webster'),
  status: 'Completed',
  website: 'https://webster.mkloz.com',
  image: {
    dark: '/project-media/webster/webster-dark.webp',
    light: '/project-media/webster/webster-light.webp'
  },

  highlights: [
    {
      title: 'The canvas',
      description:
        "There's a pen, an eraser, shapes, text and images. Anything you put down can be moved, resized and rotated."
    },
    {
      title: 'Undo and shortcuts',
      description: 'Undo goes back up to 50 changes. Every tool has a key: V selects, P draws, T writes.'
    },
    {
      title: 'Colours',
      description: 'Pick a colour from anywhere on the screen with the eyedropper, or go back to one you used before.'
    },
    {
      title: 'Projects',
      description:
        'A design is saved with a preview and opens as you left it. A new one can start from a ready size, like an Instagram post or an A4 page, or from a copy of an old project.'
    },
    { title: 'Export', description: 'Save it as PNG, JPG or PDF, at the scale you want.' },
    { title: 'Sharing', description: 'Webster uploads the design as a picture and gives you a link to it.' }
  ],

  technologies: ['React', 'Konva', 'NestJS', 'PostgreSQL', 'TypeScript', 'Prisma', 'Redis', 'AWS S3', 'Docker'],
  detailedTechnologies: [
    technologies.react,
    technologies.vite,
    technologies.konva,
    technologies.reactrouter,
    technologies.tanstackquery,
    technologies.zustand,
    technologies.reacthookform,
    technologies.tailwind,
    technologies.radixui,
    technologies.shadcn,
    technologies.jspdf,
    technologies.nestjs,
    technologies.prisma,
    technologies.jwt,
    technologies.googleoauth,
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
      id: 'design',
      title: 'The plan',
      duration: 'Week 1',
      technologies: ['System design', 'Canvas architecture', 'Interaction design'],
      decisions: [
        {
          decision: 'Konva',
          reasoning:
            'It knows which shape is under the pointer and can resize it. With react-konva, each shape is a React component.'
        },
        {
          decision: 'A smaller scope',
          reasoning: "There's no live collaboration and no phone version. That time went into the editor."
        }
      ],
      achievements: [
        'The editor split by tool: select, pen, eraser, shapes, text and images',
        'The plan of the API: NestJS behind Nginx, with PostgreSQL, Redis and S3'
      ]
    },
    {
      id: 'backend',
      title: 'The API',
      duration: 'Weeks 1 to 2',
      technologies: ['NestJS', 'Prisma', 'PostgreSQL', 'JWT', 'Google OAuth', 'Swagger'],
      decisions: [
        {
          decision: 'The canvas is one JSON column',
          reasoning: 'PostgreSQL stores the whole design as it is, and it comes back the same.'
        },
        {
          decision: 'Images in S3',
          reasoning: 'Imported pictures and shared designs are uploaded there, away from the database.'
        }
      ],
      achievements: [
        'Projects with search, sorting and previews',
        'Sign-in by email or Google, with sessions in Redis',
        '22 routes, documented in Swagger'
      ]
    },
    {
      id: 'frontend',
      title: 'The editor',
      duration: 'Weeks 1 to 4',
      technologies: ['React', 'Konva', 'Zustand', 'TanStack Query', 'shadcn/ui', 'jsPDF'],
      decisions: [
        {
          decision: 'Several small stores',
          reasoning:
            'Shapes, tool options and history are separate Zustand stores, and each part of the page listens only to the one it needs.'
        },
        { decision: 'Room for the canvas', reasoning: 'The tools are at the edges, one click or one key away.' }
      ],
      achievements: [
        'Zoom and pan',
        'Handles to resize and rotate',
        'Shortcuts for the tools, for moving and for rotating',
        'Free photos from Lorem Picsum to drop into a design',
        'Export: pictures from Konva, PDF from jsPDF'
      ]
    },
    {
      id: 'deployment',
      title: 'Going live',
      duration: 'Week 5',
      technologies: ['Docker', 'Nginx', 'AWS S3', 'Vercel'],
      decisions: [
        { decision: 'The API in Docker', reasoning: 'It runs as one image, and Nginx in front of it handles HTTPS.' }
      ],
      achievements: ['Live at webster.mkloz.com, hosted on Vercel']
    }
  ],

  gallery: [
    { title: 'The editor', image: '/project-media/webster/webster-dark.webp' },
    { title: 'Cover', image: '/project-media/webster/introduction.webp' },
    { title: 'Canvas sizes', image: '/project-media/webster/dimention-selector.webp' },
    { title: '404 page', image: '/project-media/webster/404.webp' },
    { title: 'Free photos to import', image: '/project-media/webster/import-image.webp' },
    { title: 'Sign in', image: '/project-media/webster/auth.webp' },
    { title: 'Saved projects', image: '/project-media/webster/open-project.webp' },
    { title: 'Database schema', image: '/project-media/webster/db-schema.webp' },
    { title: 'A shared design', image: '/project-media/webster/shared.webp' },
    { title: 'Deployment diagram', image: '/project-media/webster/deploy-diagram.webp' },
    { title: 'Profile', image: '/project-media/webster/user.webp' },
    { title: 'Use case diagram', image: '/project-media/webster/use-case-diagram.webp' }
  ],
  demo: [
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/webster/webster-desktop-demo.mp4',
      device: 'desktop',
      length: '3:17',
      preview: '/project-media/webster/demo-desktop-preview.webp'
    }
  ]
};
