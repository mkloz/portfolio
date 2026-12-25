import type { Hanging, PageScene } from '@/components/space/page-scene';
import { getSmallImageSrc } from '@/data/project-summaries';
import type { Project } from '@/data/projects';

import { isDiagram } from './gallery-items';

/** The pictures, in the order the places below ask for them: the project on a phone, and then its screens. */
const PHONE = 0;
const [FIRST, SECOND, THIRD, FOURTH] = [1, 2, 3, 4];

const PLACES: readonly Hanging[] = [
  // Behind the opening's own picture, past its edges, where there are no words.
  { beside: 'hero', at: [0.97, 0.2], z: -760, turn: [-0.2, -0.55, 0.16], picture: FIRST, size: [430, 236] },
  { beside: 'hero', at: [0.44, 0.14], z: -1150, turn: [0.3, 0.42, -0.16], picture: SECOND, size: [360, 196] },
  // Beside the lists, under the headings that stay.
  { beside: 'overview', at: [0.11, 0.5], z: -430, turn: [0.1, 0.46, -0.1], picture: PHONE, size: [184, 328] },
  { beside: 'overview', at: [0.225, 0.8], z: -980, turn: [-0.2, -0.34, 0.12], picture: THIRD, size: [270, 148] },
  { beside: 'journey', at: [0.09, 0.42], z: -420, turn: [0.7, 0.5, -0.5] },
  { beside: 'journey', at: [0.25, 0.6], z: -900, turn: [-0.6, 0.7, 0.4] },
  { beside: 'journey', at: [0.14, 0.86], z: -640, turn: [0.9, -0.5, 0.7] },
  { beside: 'tech-stack', at: [0.8, 0.02], z: -1200, turn: [-0.3, 0.4, 0.1], picture: FOURTH, size: [330, 180] }
];

/** The screens that can still be told apart in the dark, for the projects whose pages are mostly white. The others show
 * theirs in the order of the gallery. */
const CLEAREST: Partial<Record<string, readonly string[]>> = {
  uevent: ['event', 'map', 'company-news', 'company'],
  webster: ['open-project', 'import-image', 'user', 'shared'],
  chronos: ['dashboard', 'hero', 'month', 'introduction'],
  usof: ['favorites', 'user', 'posts', 'introduction'],
  citywheels: ['auth', 'categories', 'catalog', 'sections']
};

/** A project's own pictures hang in the dark behind its page, and loose keys beside how it was built. */
export function projectScene({ slug, gallery, demo }: Project): PageScene {
  const screens = gallery.filter((item) => !isDiagram(item)).map(({ image }) => image);
  const clearest = CLEAREST[slug]?.map((name) => screens.find((image) => image.includes(`/${name}.`)));
  const phone = demo?.find(({ device }) => device === 'mobile')?.preview;
  const files = [phone, ...(clearest ?? screens.slice(1, 5))];
  return {
    pictures: files.map((file) => (file ? getSmallImageSrc(file) : '')),
    hanging: PLACES.filter(({ picture }) => picture === undefined || files[picture])
  };
}
