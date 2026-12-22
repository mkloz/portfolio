import { projectTechnologyKeys, skillGroups, skillProjects, technologyKeyByName } from './home-skills';

// Copy from the approved 01-process prototype.
export const hero = {
  name: 'Mykhailo Kloz',
  role: 'Software engineer  /  Manchester, UK',
  introduction: ['Instead of a list', 'of what I can do,', "here's one product,", 'built in front of you.'],
  navigation: [
    ['Projects', '#', 'work'],
    ['GitHub', 'https://github.com/mkloz'],
    ['Get in touch', 'mailto:mykhailo.kloz@gmail.com']
  ]
} as const;

export const footer = {
  heading: "Let's talk",
  email: 'mykhailo.kloz@gmail.com',
  phone: '+44 7388 232276',
  phoneHref: 'tel:+447388232276',
  location: 'Manchester, UK',
  elsewhere: [
    ['GitHub ↗', 'https://github.com/mkloz'],
    ['LinkedIn ↗', 'https://www.linkedin.com/in/mkloz'],
    ['Telegram ↗', 'https://mkl0z.t.me'],
    ['WhatsApp ↗', 'https://wa.me/380994577468']
  ],
  navigation: [
    ['The build', 'process'],
    ['Projects', 'work'],
    ['Skills', 'skills'],
    ['Back to the top ↑', 'top']
  ],
  copyright: '© 2026 Mykhailo Kloz'
} as const;

export const matchingCopy = {
  note: 'Simulated people, the real algorithm.',
  pairs: 'pairs scored, each once',
  beamWidth: '2,048',
  beamCaption: 'best partial groups kept at each step',
  groupCaption: 'people in your group',
  result: 'Your few.',
  replay: 'Run again'
} as const;

export const accessibleProcess = {
  heading: 'The build: Findafew, from a table to a live app',
  paragraphs: [
    'Data: the core tables (users, interests, user interests, personality assessments, activities, groups, group members, plans, group proposals, pair scores, chats and messages), then the whole schema: 127 tables and 295 relations in PostgreSQL through Prisma.',
    'Backend: 28 NestJS modules, 287 HTTP routes and a Socket.IO gateway. Matching scores every pair once (54% Big Five traits, 40% shared interests, 6% personality type; up to 1,275 pairs) and a beam search of width 2,048 forms the group.',
    'Interface: React, Vite, TanStack Router and Query, Zustand and Tailwind, from wireframe lines to the real Open plans screen.',
    'Ship: seven parallel gates in GitHub Actions (static checks, contract tests, secret scan, unit, integration and end-to-end tests, build), then deployment to an ARM server on Oracle Cloud; the PWA goes to Cloudflare Pages. 3,116 tests in all.',
    'Live at findafew.today. The finished screen becomes the first entry of the project reel: Findafew, UEvent, Webster, Chronos, Usof and Citywheels.'
  ]
} as const;

export const reelHeading = ['Selected work', 'Six projects, 2023 to now'] as const;

export const bridgeLines = [
  'My favourite part of these screenshots is everything',
  'they leave out. The decisions behind every interaction,',
  'the problems you never encounter, and the quiet',
  'satisfaction of making something complicated',
  'feel perfectly ordinary.'
] as const;

// The skills for screen readers: what the skills canvas draws, and the projects that use each.
const projects = Object.entries(skillProjects) as [
  keyof typeof projectTechnologyKeys,
  (typeof skillProjects)[keyof typeof skillProjects]
][];
const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** "A", "A and B", "A, B and C". */
const listOf = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
const usedIn = (skill: keyof typeof technologyKeyByName) => {
  const key = technologyKeyByName[skill];
  const users = projects
    .filter(([slug]) => projectTechnologyKeys[slug].split(' ').includes(key))
    .map(([, [name]]) => name);
  return users.length === projects.length ? `all ${COUNT_WORDS[projects.length]} projects` : listOf(users);
};

export const accessibleSkills = skillGroups.map(([name, items]) => ({
  name,
  items: items.map((skill) => `${skill}, used in ${usedIn(skill)}`)
}));
