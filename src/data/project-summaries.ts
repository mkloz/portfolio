type ProjectCategory = 'Full-stack' | 'Frontend' | 'Backend' | 'Mobile' | 'Desktop' | 'AI' | 'DevOps' | 'Other';

export interface ProjectSummary {
  title: string;
  slug: string;
  /** What sort of thing it is, for the CV and the title of its page. */
  kind: string;
  /** What it is. */
  tagline: string;
  /** What it does, after the tagline. */
  description: string;
  /** Both in a line or two, for the lists of projects. */
  cardSummary: string;
  image: string;
  secondaryImage?: string;
  technologies: string[];
  github: { name: string; link: string; private?: boolean }[];
  year: number;
  /** Shown instead of `year` when the work spans years. */
  yearRange?: string;
  /**
   * Lines in the project's repositories, counted the same way for each: tracked
   * TypeScript, JavaScript, CSS, and Prisma source and tests, without blank or
   * comment-only lines, generated files, dependencies, assets, or build output.
   */
  linesOfCode: string;
  category: ProjectCategory;
}

/** Recruiter-facing order, strongest evidence first. */
export const projectSummaries: ProjectSummary[] = [
  {
    title: 'Findafew',
    slug: 'findafew',
    kind: 'Small groups for things to do',
    tagline: 'Small groups for things you want to do.',
    cardSummary: 'Pick something to do, and it puts together a group of 3 to 8 people for it.',
    description:
      "Say what you'd like to do and Findafew puts together a group of 3 to 8 people for it, by personality and interests. You see who is in the group before you say yes.",
    image: '/project-media/findafew/findafew-dark.webp',
    secondaryImage: '/project-media/findafew/showcase-app.webp',
    technologies: ['React', 'NestJS', 'PostgreSQL', 'Socket.IO', 'OpenAI API'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/findafew-frontend', private: true },
      { name: 'Backend', link: 'https://github.com/mkloz/findafew-backend', private: true }
    ],
    year: 2026,
    yearRange: '2025 to now',
    linesOfCode: '565k',
    category: 'Full-stack'
  },
  {
    title: 'UEvent',
    slug: 'uevent',
    kind: 'Event marketplace',
    tagline: 'An event site that never touches the ticket money.',
    cardSummary: 'Find events on a map and buy tickets. Organisers are paid straight into their own Stripe accounts.',
    description:
      'Find events on a map and buy tickets with a QR code for the door. Organisers have pages with news and promo codes, and Stripe pays them directly.',
    image: '/editorial/uevent-dark.webp',
    secondaryImage: '/editorial/uevent-introduction.webp',
    technologies: ['React', 'NestJS', 'PostgreSQL', 'Stripe', 'Google Maps API'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/uevent-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/uevent-backend' }
    ],
    year: 2025,
    linesOfCode: '28.7k',
    category: 'Full-stack'
  },
  {
    title: 'Webster',
    slug: 'webster',
    kind: 'Design editor',
    tagline: 'A design editor in a browser tab.',
    cardSummary: 'A design editor in the browser. Draw, add text and images, and export to PNG, JPG or PDF.',
    description:
      'Draw, write, add shapes and images, then export to PNG, JPG or PDF. The canvas is built on Konva, and designs are saved to your account.',
    image: '/project-media/webster/webster-dark.webp',
    secondaryImage: '/project-media/webster/introduction.webp',
    technologies: ['React', 'Konva', 'NestJS', 'PostgreSQL', 'AWS S3'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/webster-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/webster-backend' }
    ],
    year: 2025,
    linesOfCode: '19.4k',
    category: 'Full-stack'
  },
  {
    title: 'Chronos',
    slug: 'chronos',
    kind: 'Shared calendar',
    tagline: 'A shared calendar you can drag things around in.',
    cardSummary: 'A shared calendar. Drag events around, invite people and add the public holidays of 115 countries.',
    description:
      'Drag an event to move it, set it to repeat, or invite people to it by email. The public holidays of 115 countries can be added as calendars.',
    image: '/project-media/chronos/chronos-dark.webp',
    secondaryImage: '/project-media/chronos/introduction.webp',
    technologies: ['React', 'NestJS', 'PostgreSQL', 'Redis', 'Prisma'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/chronos-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/chronos-backend' }
    ],
    year: 2025,
    linesOfCode: '14.9k',
    category: 'Full-stack'
  },
  {
    title: 'Usof',
    slug: 'usof',
    kind: 'Forum',
    tagline: 'A forum where MySQL keeps the score.',
    cardSummary: 'A forum on plain Express, where MySQL triggers count the karma.',
    description:
      'People write posts, comment on them and vote, and the votes add up to karma. The API is Express and the database is MySQL.',
    image: '/project-media/usof/usof-dark.webp',
    secondaryImage: '/project-media/usof/introduction.webp',
    technologies: ['React', 'Express', 'MySQL', 'Prisma', 'TypeScript'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/usof-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/usof-backend' }
    ],
    year: 2024,
    linesOfCode: '12.9k',
    category: 'Full-stack'
  },
  {
    title: 'Citywheels',
    slug: 'citywheels',
    kind: 'Online shop',
    tagline: 'Bikes, scooters, skateboards and a cart to put them in.',
    cardSummary: 'A shop for bikes and scooters. Nothing is deployed until the tests pass on a real MySQL database.',
    description:
      'An online shop with a Next.js storefront and a NestJS API. A push is deployed only after the tests pass on a real MySQL database.',
    image: '/project-media/citywheels/hero.webp',
    secondaryImage: '/project-media/citywheels/auth.webp',
    technologies: ['Next.js', 'NestJS', 'MySQL', 'GitHub Actions', 'Docker'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/citywheels-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/citywheels-backend' }
    ],
    year: 2023,
    linesOfCode: '18.4k',
    category: 'Full-stack'
  }
];

/** What a project is and does, where its page is not at hand: in search results, on paper, for machines. */
export const aboutProject = ({ tagline, description }: ProjectSummary) => `${tagline} ${description}`;

export const getProjectSummaryBySlug = (slug: string) => projectSummaries.find((project) => project.slug === slug);

export const getProjectPriorityRank = (slug: string) =>
  projectSummaries.findIndex((project) => project.slug === slug) + 1;

export const getNextPriorityProject = (slug: string) => {
  const currentIndex = projectSummaries.findIndex((project) => project.slug === slug);
  if (currentIndex < 0) return undefined;
  return projectSummaries[(currentIndex + 1) % projectSummaries.length];
};

const RESPONSIVE_IMAGE_ROOTS = ['/project-media/', '/editorial/uevent-'] as const;

export const getResponsiveImageSrcSet = (src: string) => {
  if (!src.endsWith('.webp') || !RESPONSIVE_IMAGE_ROOTS.some((root) => src.startsWith(root))) return undefined;
  return `${src.replace(/\.webp$/, '-480.webp')} 480w, ${src} 960w`;
};

export const getSmallImageSrc = (src: string) =>
  getResponsiveImageSrcSet(src) ? src.replace(/\.webp$/, '-480.webp') : src;
