import { clamp } from '@/lib/cinematic/easing';

// The two strips of screenshots that pass above and below the paragraph. Lengths are in stage units.

export const STRIP_HEIGHT = 156;
/** The two strips sit as far from the top as from the bottom. */
export const STRIP_TOPS = [36, 900 - 36 - STRIP_HEIGHT] as const;
const STRIP_GAP = 10;
/** The furthest a strip slides, in stage units; a wider screen leaves it less room. */
const STRIP_TRAVEL = 900;
/** How far past each side of the screen a strip always reaches, while the screen is not too wide for it. */
const STRIP_MARGIN = 20;

/** A project's picture: its folder, its name, and its height at 480px wide. */
type Picture = readonly [project: string, name: string, height: number];
// The best pictures of each project, each shown once: every project appears in both strips, never twice.
const TOP: readonly Picture[] = [
  ['findafew', 'showcase-start-from-an-idea', 270],
  ['citywheels', 'catalog', 219],
  ['webster', 'webster-dark', 255],
  ['usof', 'demo-desktop-preview', 228],
  ['chronos', 'hero', 228],
  ['uevent', 'event', 229],
  ['findafew', 'findafew-dark', 255],
  ['citywheels', 'product', 240],
  ['webster', 'dimention-selector', 228],
  ['usof', 'favorites', 227],
  ['chronos', 'year', 227],
  ['uevent', 'company', 228],
  ['findafew', 'showcase-getting-started', 270]
];
const BOTTOM: readonly Picture[] = [
  ['findafew', 'showcase-findafew', 270],
  ['uevent', 'demo-desktop-preview', 228],
  ['chronos', 'chronos-dark', 283],
  ['usof', 'dark-mode', 227],
  ['webster', 'import-image', 228],
  ['citywheels', 'hero', 268],
  // The app as the build has it, which comes forward out of the strip.
  ['findafew', 'app-window', 277],
  ['uevent', 'map', 226],
  ['chronos', 'dashboard', 228],
  ['usof', 'usof-dark', 333],
  ['webster', 'shared', 226],
  ['citywheels', 'categories', 212],
  ['findafew', 'showcase-on-the-day', 270]
];
function strip(pictures: readonly Picture[]) {
  let end = -STRIP_GAP;
  const frames = pictures.map(([project, name, height]) => {
    const width = Math.round((STRIP_HEIGHT * 480) / height);
    const x = end + STRIP_GAP;
    end = x + width;
    return {
      project,
      src: `/project-media/${project}/${name}-480.webp`,
      x,
      width
    };
  });
  return { frames, width: end };
}
export const STRIPS = [strip(TOP), strip(BOTTOM)] as const;
/** The picture that comes forward out of the strips: the strip, and which of its pictures. */
export const LEAVES = [1, 6] as const;
/** It has cleared from its dots by this share of its way, when the app itself takes its place. */
export const GIVES_WAY = 0.14;
/** Where a strip's left end starts and ends, in stage units, so that it spans the screen as it slides. */
export function stripPath(width: number, left: number, right: number) {
  const slack = width - (right - left);
  const travel = clamp(slack - 2 * STRIP_MARGIN, 0, STRIP_TRAVEL);
  const start = left - (slack - travel) / 2;
  return [start, start - travel] as const;
}
