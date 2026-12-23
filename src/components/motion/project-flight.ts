import './project-flight.css';

import { getProjectCover, type ProjectSummary } from '@/data/project-summaries';
import { clamp, easeInOutCubic, lerp } from '@/lib/cinematic/easing';
import { projectHeading, waitForProject } from '@/lib/project-hero';

/**
 * Opening a project in the animated version. The picture that was clicked grows until it fills the window, the page
 * is put in place behind it, and the picture is drawn up off the page like a blind while the project's name travels
 * from where it was read to the page's heading. The reel and the next-project link at the end of a page open the
 * same way. Everything that moves is a transform or an opacity, so the page can mount in the meantime.
 */

const GROW_MS = 620;
/** The black behind the picture is opaque by now, so the page can change under it. */
const COVERED_MS = 260;
const REVEAL_MS = 680;
/** After this the page's own loader shows instead. */
const PAGE_WAIT_MS = 2500;
const STEPS = 30;
/** The picture gives way more slowly than its frame, so it seems to be drawn up from behind the page. */
const DRAG = 0.6;
/** How far the page rises into place as the picture leaves it, in pixels. */
const RISE = 64;
const EASE = 'cubic-bezier(0.76, 0, 0.24, 1)';

interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface FlightPicture {
  /** The flight starts from the box of this element. */
  readonly frame: Element;
  /** The picture shown there; the project's cover fades in over the frame when it holds something else. */
  readonly image?: HTMLImageElement | null;
  /** Which part `object-fit: cover` keeps, 0 to 1 across and down. */
  readonly focus?: readonly [number, number];
}

export interface Flight {
  readonly project: ProjectSummary;
  /** Where to start from; without one, the project's cover opens from the middle of the window. */
  readonly picture?: FlightPicture | null;
  /** The project's name as it stands on the page. */
  readonly name?: HTMLElement | null;
  readonly navigate: () => void;
}

let flying = false;
/** While a project opens, its page leaves the heading to the name on its way there. */
export const isFlying = () => flying;

const onScreen = (box: Box) =>
  box.width > 8 &&
  box.height > 8 &&
  box.left < innerWidth &&
  box.top < innerHeight &&
  box.left + box.width > 0 &&
  box.top + box.height > 0;

/** The box of an element's own text, without its padding or the icons beside it. */
function textBox(element: HTMLElement): Box | null {
  const node =
    element.querySelector('.selection-copy') ??
    Array.from(element.childNodes).find((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim());
  const range = document.createRange();
  range.selectNodeContents(node ?? element);
  const box = range.getBoundingClientRect();
  return onScreen(box) ? box : null;
}

const element = (className: string, parent?: HTMLElement) => {
  const node = document.createElement('div');
  node.className = className;
  parent?.append(node);
  return node;
};

/** Where the frame and the picture in it stand at each step of the growth, as keyframes. */
function growth(from: Box, width: number, height: number, ratio: number, focus: readonly [number, number]) {
  const full = Math.max(width, height * ratio);
  const frame: Keyframe[] = [];
  const picture: Keyframe[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const p = i / STEPS;
    // The sides open a little ahead of the top and bottom.
    const across = easeInOutCubic(clamp(p * 1.12));
    const down = easeInOutCubic(clamp(p * 1.12 - 0.12));
    const w = lerp(from.width, width, across);
    const h = lerp(from.height, height, down);
    const sx = w / width;
    const sy = h / height;
    const cover = Math.max(w, h * ratio);
    frame.push({
      transform: `translate(${lerp(from.left, 0, across)}px, ${lerp(from.top, 0, down)}px) scale(${sx}, ${sy})`
    });
    picture.push({
      transform: `translate(${((w - cover) * focus[0]) / sx}px, ${((h - cover / ratio) * focus[1]) / sy}px) scale(${cover / full / sx}, ${cover / full / sy})`
    });
  }
  return { frame, picture };
}

export async function flyToProject({ project, picture, name, navigate }: Flight) {
  if (flying) return;
  flying = true;
  const { slug, title } = project;
  const root = document.documentElement;
  root.dataset.viewTransition = 'route';
  const width = root.clientWidth;
  const height = innerHeight;
  const layer = element('flight');
  layer.setAttribute('aria-hidden', 'true');
  const ground = element('flight-ground', layer);
  const frame = element('flight-frame', layer);
  const image = new Image();
  image.alt = '';
  const known = picture?.image?.naturalWidth ? picture.image : null;
  image.src = known ? known.currentSrc || known.src : getProjectCover(project);
  frame.append(image);
  const shade = element('flight-shade', frame);

  const box = picture?.frame.getBoundingClientRect();
  const start = box && onScreen(box) ? box : null;
  // Without a picture to start from, a small print opens in the middle of the window.
  const from: Box = start ?? { left: width * 0.34, top: height * 0.32, width: width * 0.32, height: height * 0.36 };
  const ratio = known ? known.naturalWidth / known.naturalHeight : 16 / 9;
  const cover = Math.max(width, height * ratio);
  Object.assign(image.style, {
    width: `${cover}px`,
    height: `${cover / ratio}px`,
    objectFit: 'cover',
    objectPosition: 'top'
  });

  const label = element('flight-name project-hero-type', layer);
  label.textContent = title;
  document.body.append(layer);

  const nameBox = name ? textBox(name) : null;
  const natural = label.getBoundingClientRect();
  const nameFrom = nameBox && {
    x: nameBox.left,
    y: nameBox.top + nameBox.height / 2 - (natural.height * nameBox.width) / natural.width / 2,
    scale: nameBox.width / natural.width
  };
  const nameStart = nameFrom && `translate(${nameFrom.x}px, ${nameFrom.y}px) scale(${nameFrom.scale})`;
  if (nameStart) label.style.transform = nameStart;
  else label.style.opacity = '0';
  const hidden = nameBox && name ? name.style.opacity : null;
  if (hidden !== null && name) name.style.opacity = '0';

  const steps = growth(from, width, height, ratio, picture?.focus ?? [0.5, 0]);
  const grow = { duration: GROW_MS, fill: 'both' } as const;
  ground.animate([{ opacity: 0 }, { opacity: 1 }], { duration: COVERED_MS, easing: 'ease-out', fill: 'both' });
  if (!start || !known) {
    frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', fill: 'both' });
  }
  image.animate(steps.picture, grow);
  // The reel shows its pictures in grey until they are pointed at and lift off as cloth, in colour.
  const inColour = picture?.frame.classList.contains('is-sheet');
  if (known && !inColour && Number(getComputedStyle(known).opacity) < 0.5) {
    image.animate([{ filter: 'grayscale(1)' }, { filter: 'grayscale(0)' }], { duration: 360, easing: 'ease-out' });
  }
  // White on a bright screenshot would be lost, so the picture dims a little as it grows under the name.
  shade.animate([{ opacity: 0 }, { opacity: 0.38 }], { duration: GROW_MS, fill: 'both' });
  const grown = frame.animate(steps.frame, grow).finished;

  const settle = () => {
    layer.remove();
    flying = false;
    if (root.dataset.viewTransition === 'route') delete root.dataset.viewTransition;
    if (hidden !== null && name) name.style.opacity = hidden;
  };

  try {
    await new Promise((resolve) => setTimeout(resolve, COVERED_MS));
    navigate();
    await Promise.all([grown, waitForProject(slug, PAGE_WAIT_MS)]);
    const heading = projectHeading(slug);
    if (!heading) {
      // Gone back meanwhile, or the page is still on its way: uncover whatever is there.
      await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'both' }).finished;
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    // Let the page be laid out and drawn once behind the picture before anything moves over it.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const target = heading.getBoundingClientRect();
    const reveal = { duration: REVEAL_MS, easing: EASE, fill: 'both' } as const;
    ground.remove();
    heading.style.opacity = '0';
    frame.animate([{ transform: 'none' }, { transform: `translateY(${-height}px)` }], reveal);
    const last = steps.picture[steps.picture.length - 1].transform as string;
    image.animate([{ transform: last }, { transform: `translateY(${height * DRAG}px) ${last}` }], reveal);
    shade.animate([{ opacity: 0.38 }, { opacity: 0.75 }], reveal);
    heading
      .closest('#hero')
      ?.firstElementChild?.animate([{ transform: `translateY(${RISE}px)` }, { transform: 'none' }], {
        duration: REVEAL_MS,
        easing: EASE
      });
    const place = `translate(${target.left}px, ${target.top}px)`;
    if (!nameStart) label.style.opacity = '';
    await label.animate(
      nameStart
        ? [{ transform: nameStart }, { transform: `${place} scale(1)` }]
        : [
            { opacity: 0, transform: `${place} translateY(${RISE}px)` },
            { opacity: 1, transform: place }
          ],
      reveal
    ).finished;
  } finally {
    const heading = projectHeading(slug);
    if (heading) heading.style.opacity = '';
    settle();
  }
}
