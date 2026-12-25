type ProjectCategory = 'Full-stack' | 'Frontend' | 'Backend' | 'Mobile' | 'Desktop' | 'AI' | 'DevOps' | 'Other';

type TechnologyCategory = 'Frontend' | 'Backend' | 'Database' | 'DevOps' | 'Tools' | 'Full-Stack';

export interface ProjectSummary {
  title: string;
  slug: string;
  /** What it is. */
  tagline: string;
  /** What it does, after the tagline. */
  description: string;
  /** Both in a line or two, for the lists of projects. */
  cardSummary: string;
  image: { dark: string; light: string } | string;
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
  evidenceCategories: TechnologyCategory[];
}

/** Recruiter-facing order, strongest evidence first. */
export const projectSummaries: ProjectSummary[] = [
  {
    title: 'Findafew',
    slug: 'findafew',
    tagline: 'Small groups for things you want to do.',
    cardSummary: 'Pick something to do, and it puts together a group of 3 to 8 people for it.',
    description:
      "Say what you'd like to do and Findafew puts together a group of 3 to 8 people for it, by personality and interests. You see who is in the group before you say yes.",
    image: {
      dark: '/project-previews/findafew-dark.webp',
      light: '/project-previews/findafew-light.webp'
    },
    secondaryImage: '/project-previews/findafew-introduction.webp',
    technologies: ['React', 'NestJS', 'PostgreSQL', 'Socket.IO', 'OpenAI API'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/findafew-frontend', private: true },
      { name: 'Backend', link: 'https://github.com/mkloz/findafew-backend', private: true }
    ],
    year: 2026,
    yearRange: '2025 to now',
    linesOfCode: '565k',
    category: 'Full-stack',
    evidenceCategories: ['Full-Stack', 'Frontend', 'Backend', 'Database', 'DevOps', 'Tools']
  },
  {
    title: 'UEvent',
    slug: 'uevent',
    tagline: 'An event site that never touches the ticket money.',
    cardSummary: 'Find events on a map and buy tickets. Organisers are paid straight into their own Stripe accounts.',
    description:
      'Find events on a map and buy tickets with a QR code for the door. Organisers have pages with news and promo codes, and Stripe pays them directly.',
    image: {
      dark: '/editorial/uevent-dark.webp',
      light: '/editorial/uevent-dark.webp'
    },
    secondaryImage: '/editorial/uevent-introduction.webp',
    technologies: ['React', 'NestJS', 'PostgreSQL', 'Stripe', 'Google Maps API'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/uevent-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/uevent-backend' }
    ],
    year: 2025,
    linesOfCode: '28.7k',
    category: 'Full-stack',
    evidenceCategories: ['Full-Stack', 'DevOps', 'Frontend', 'Database', 'Backend', 'Tools']
  },
  {
    title: 'Webster',
    slug: 'webster',
    tagline: 'A design editor in a browser tab.',
    cardSummary: 'A design editor in the browser. Draw, add text and images, and export to PNG, JPG or PDF.',
    description:
      'Draw, write, add shapes and images, then export to PNG, JPG or PDF. The canvas is built on Konva, and designs are saved to your account.',
    image: {
      dark: '/project-previews/webster-dark.webp',
      light: '/project-previews/webster-light.webp'
    },
    secondaryImage: '/project-previews/webster-introduction.webp',
    technologies: ['React', 'Konva', 'NestJS', 'PostgreSQL', 'AWS S3'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/webster-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/webster-backend' }
    ],
    year: 2025,
    linesOfCode: '19.4k',
    category: 'Full-stack',
    evidenceCategories: ['Full-Stack', 'DevOps', 'Frontend', 'Database', 'Backend', 'Tools']
  },
  {
    title: 'Chronos',
    slug: 'chronos',
    tagline: 'A shared calendar you can drag things around in.',
    cardSummary: 'A shared calendar. Drag events around, invite people and add the public holidays of 115 countries.',
    description:
      'Drag an event to move it, set it to repeat, or invite people to it by email. The public holidays of 115 countries can be added as calendars.',
    image: {
      light: '/project-previews/chronos-light.webp',
      dark: '/project-previews/chronos-dark.webp'
    },
    secondaryImage: '/project-previews/chronos-introduction.webp',
    technologies: ['React', 'NestJS', 'PostgreSQL', 'Redis', 'Prisma'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/chronos-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/chronos-backend' }
    ],
    year: 2025,
    linesOfCode: '14.9k',
    category: 'Full-stack',
    evidenceCategories: ['Full-Stack', 'DevOps', 'Frontend', 'Database', 'Backend', 'Tools']
  },
  {
    title: 'Usof',
    slug: 'usof',
    tagline: 'A forum where MySQL keeps the score.',
    cardSummary: 'A forum on plain Express, where MySQL triggers count the karma.',
    description:
      'People write posts, comment on them and vote, and the votes add up to karma. The API is Express and the database is MySQL.',
    image: {
      dark: '/project-previews/usof-dark.webp',
      light: '/project-previews/usof-light.webp'
    },
    secondaryImage: '/project-previews/usof-introduction.webp',
    technologies: ['React', 'Express', 'MySQL', 'Prisma', 'TypeScript'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/usof-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/usof-backend' }
    ],
    year: 2024,
    linesOfCode: '12.9k',
    category: 'Full-stack',
    evidenceCategories: ['Full-Stack', 'DevOps', 'Frontend', 'Database', 'Backend', 'Tools']
  },
  {
    title: 'Citywheels',
    slug: 'citywheels',
    tagline: 'Bikes, scooters, skateboards and a cart to put them in.',
    cardSummary: 'A shop for bikes and scooters. Nothing is deployed until the tests pass on a real MySQL database.',
    description:
      'An online shop with a Next.js storefront and a NestJS API. A push is deployed only after the tests pass on a real MySQL database.',
    image: '/project-previews/citywheels-hero.webp',
    secondaryImage: '/project-previews/citywheels-auth.webp',
    technologies: ['Next.js', 'NestJS', 'MySQL', 'GitHub Actions', 'Docker'],
    github: [
      { name: 'Frontend', link: 'https://github.com/mkloz/citywheels-frontend' },
      { name: 'Backend', link: 'https://github.com/mkloz/citywheels-backend' }
    ],
    year: 2023,
    linesOfCode: '18.4k',
    category: 'Full-stack',
    evidenceCategories: ['Full-Stack', 'DevOps', 'Frontend', 'Database', 'Backend', 'Tools']
  }
];

/** What a project is and does, where its page is not at hand: in search results, on paper, for machines. */
export const aboutProject = ({ tagline, description }: ProjectSummary) => `${tagline} ${description}`;

/** The picture that stands for a project, in the only theme the site has. */
export const getProjectCover = ({ image }: ProjectSummary) => (typeof image === 'string' ? image : image.dark);

export const getProjectSummaryBySlug = (slug: string) => projectSummaries.find((project) => project.slug === slug);

export const getProjectPriorityRank = (slug: string) =>
  projectSummaries.findIndex((project) => project.slug === slug) + 1;

export const getNextPriorityProject = (slug: string) => {
  const currentIndex = projectSummaries.findIndex((project) => project.slug === slug);
  if (currentIndex < 0) return undefined;
  return projectSummaries[(currentIndex + 1) % projectSummaries.length];
};

const RESPONSIVE_IMAGE_ROOTS = ['/project-previews/', '/project-media/', '/editorial/uevent-'] as const;

export const getResponsiveImageSrcSet = (src: string) => {
  if (!src.endsWith('.webp') || !RESPONSIVE_IMAGE_ROOTS.some((root) => src.startsWith(root))) return undefined;
  return `${src.replace(/\.webp$/, '-480.webp')} 480w, ${src} 960w`;
};

export const getSmallImageSrc = (src: string) =>
  getResponsiveImageSrcSet(src) ? src.replace(/\.webp$/, '-480.webp') : src;
