import { technologies } from '../technologies';
import { type Project, summaryOf } from './project';

export const citywheelsProject: Project = {
  ...summaryOf('citywheels'),
  status: 'Completed',
  website: 'https://citywheels.mkloz.com',
  image: '/project-media/citywheels/hero.webp',

  highlights: [
    { title: 'Catalogue', description: "Browse by category, search, and filter by price, rating or what's on sale." },
    {
      title: 'Cart and orders',
      description: 'Fill the cart, change how many you want, place the order and follow its status.'
    },
    { title: 'Reviews', description: 'Customers rate a product and write what they think of it.' },
    { title: 'Accounts', description: 'Sign in with email or Google, and keep a list of favourites.' },
    {
      title: 'Sales',
      description: 'A sale has an end date. A job checks every ten seconds and removes the ones that are over.'
    },
    {
      title: 'Admins',
      description: 'Products, sales, orders and users are managed through routes that only admins can call.'
    }
  ],

  technologies: ['Next.js', 'React', 'NestJS', 'MySQL', 'TypeScript', 'Prisma', 'Docker', 'GitHub Actions'],
  detailedTechnologies: [
    technologies.nextjs,
    technologies.react,
    technologies.tailwind,
    technologies.radixui,
    technologies.shadcn,
    technologies.reacthookform,
    technologies.nestjs,
    technologies.prisma,
    technologies.jwt,
    technologies.googleoauth,
    technologies.nodemailer,
    technologies.handlebars,
    technologies.mysql,
    technologies.docker,
    technologies.githubactions,
    technologies.awss3,
    technologies.nginx,
    {
      name: 'PM2',
      category: 'DevOps'
    },
    technologies.jest,
    technologies.supertest,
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
      id: 'design',
      title: 'The design',
      duration: 'Jul 2023',
      technologies: ['Figma', 'Database design'],
      decisions: [
        {
          decision: 'Figma first',
          reasoning: 'The shopping pages, colours and components were drawn before any code.'
        },
        {
          decision: 'MySQL',
          reasoning: 'Products, carts, orders and reviews all refer to each other, so the database is relational.'
        }
      ],
      achievements: ['Designs of the main shopping pages, and a set of shared components']
    },
    {
      id: 'backend',
      title: 'The API',
      duration: 'Jul 2023 to 2024',
      technologies: ['NestJS', 'Prisma', 'MySQL', 'JWT', 'Google OAuth', 'Jest'],
      decisions: [
        {
          decision: 'A module for each part of the shop',
          reasoning: 'Products, cart, orders, reviews, users and sign-in are separate.'
        },
        {
          decision: 'Tests with a real database',
          reasoning: 'Jest and Supertest call the API with MySQL behind it. A mock would have agreed with anything.'
        }
      ],
      achievements: [
        'JWT sign-in, with roles for customers and admins',
        'Product photos in S3',
        'Emails with Handlebars',
        'Rate limiting, health checks and Swagger',
        'A database backup every hour'
      ]
    },
    {
      id: 'frontend',
      title: 'The shop',
      duration: 'Jul to Aug 2024',
      technologies: ['Next.js', 'React', 'Tailwind CSS', 'shadcn/ui', 'React Hook Form', 'Zod'],
      decisions: [
        {
          decision: 'Next.js',
          reasoning:
            'Product pages are rendered on the server, so they arrive with their content and search engines can read them.'
        },
        { decision: 'Zod in the forms', reasoning: 'A mistake is caught before anything is sent.' }
      ],
      achievements: [
        'Catalogue, product pages, cart, favourites and past orders',
        'Photo carousels, with images served as AVIF and WebP'
      ]
    },
    {
      id: 'deployment',
      title: 'Deployment',
      duration: '2023 to 2024',
      technologies: ['GitHub Actions', 'Docker', 'Nginx', 'PM2'],
      decisions: [
        {
          decision: 'Tests before a deploy',
          reasoning:
            'A push to main runs lint, a build and the tests against MySQL 8. If one of them fails, nothing is deployed.'
        },
        {
          decision: 'A runner on the server',
          reasoning:
            'GitHub Actions has a runner on the production server. It builds the app, runs the migrations and restarts it with PM2.'
        }
      ],
      achievements: ['Nginx with HTTPS in front of the API', 'Docker Compose for development and for the tests']
    }
  ],

  gallery: [
    { title: 'Home page', image: '/project-media/citywheels/hero.webp' },
    { title: 'Sign in', image: '/project-media/citywheels/auth.webp' },
    { title: 'Cart', image: '/project-media/citywheels/cart.webp' },
    { title: 'Catalogue', image: '/project-media/citywheels/catalog.webp' },
    { title: 'Categories', image: '/project-media/citywheels/categories.webp' },
    { title: 'Favourites', image: '/project-media/citywheels/favorites.webp' },
    { title: 'An order', image: '/project-media/citywheels/order.webp' },
    { title: 'A product', image: '/project-media/citywheels/product.webp' },
    { title: 'On sale', image: '/project-media/citywheels/sections.webp' },
    { title: 'Readme', image: '/project-media/citywheels/readme.webp' },
    { title: 'API docs', image: '/project-media/citywheels/open-api.webp' },
    { title: 'Database schema', image: '/project-media/citywheels/db-schema.webp' }
  ],
  demo: [
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/citywheels/citywheels-desktop.mp4',
      device: 'desktop',
      length: '1:48'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/citywheels/citywheels-tablet.mp4',
      device: 'tablet',
      length: '1:41',
      preview: '/project-media/citywheels/demo-tablet-thumb.webp'
    },
    {
      link: 'https://mkloz-portfolio.s3.us-east-1.amazonaws.com/citywheels/citywheels-mobile.mp4',
      device: 'mobile',
      length: '1:39',
      preview: '/project-media/citywheels/demo-mobile-thumb.webp'
    }
  ]
};
