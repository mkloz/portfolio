import { getProjectSummaryBySlug } from '../project-summaries';

interface ReelProject {
  readonly slug: string;
  readonly name: string;
  readonly years: string;
  /** Its picture in public/project-media, without the size and the ending. */
  readonly picture: string;
  /** How far from the middle of the stage its picture stands. */
  readonly shift: number;
  /** Findafew's are private. */
  readonly repositories: readonly string[];
  readonly site: string;
}

const projects: readonly ReelProject[] = [
  {
    slug: 'findafew',
    name: 'Findafew',
    years: 'Sep 2025 to now',
    picture: 'findafew/findafew-dark',
    shift: -100,
    repositories: [],
    site: 'https://findafew.today'
  },
  {
    slug: 'uevent',
    name: 'UEvent',
    years: '2025',
    picture: 'uevent/uevent-dark',
    shift: -56,
    repositories: ['uevent-frontend', 'uevent-backend'],
    site: 'https://uevent.mkloz.com'
  },
  {
    slug: 'webster',
    name: 'Webster',
    years: '2025',
    picture: 'webster/webster-dark',
    shift: -100,
    repositories: ['webster-frontend', 'webster-backend'],
    site: 'https://webster.mkloz.com'
  },
  {
    slug: 'chronos',
    name: 'Chronos',
    years: '2025',
    picture: 'chronos/chronos-dark',
    shift: -144,
    repositories: ['chronos-frontend', 'chronos-backend'],
    site: 'https://chronos.mkloz.com'
  },
  {
    slug: 'usof',
    name: 'Usof',
    years: '2024',
    picture: 'usof/usof-dark',
    shift: -100,
    repositories: ['usof-frontend', 'usof-backend'],
    site: 'https://usof.mkloz.com'
  },
  {
    slug: 'citywheels',
    name: 'Citywheels',
    years: '2023',
    picture: 'citywheels/demo-tablet-thumb',
    shift: -56,
    repositories: ['citywheels-frontend', 'citywheels-backend'],
    site: 'https://citywheels.mkloz.com'
  }
];

/** The reel's projects in their order, each with what it is, as the lists of projects say it. */
export const projectRows = projects.map((project) => ({
  ...project,
  description: getProjectSummaryBySlug(project.slug)?.cardSummary ?? ''
}));
export const projectSlugs = projectRows.map(({ slug }) => slug);

export const githubBase = 'https://github.com/mkloz/';
