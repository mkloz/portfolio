import './project-flight.css';

import type { ProjectSummary } from '@/data/project-summaries';
import { clamp, easeInOutCubic, lerp } from '@/lib/cinematic/easing';
import { projectHeading, waitForProject } from '@/lib/project-hero';

/**
 * Opening a project in the animated version. The film goes dark round the picture that was clicked, which is picked up
 * and put down again as the picture of the page, while the project's name travels from where it was read to the page's
 * heading. The reel, the strips and the next-project link at the end of a page open the same way. Everything that
 * moves is a transform or an opacity, so the page can mount in the meantime.
 */

/** The black round the picture is opaque by now, so the page can change under it. */
const COVERED_MS = 240;
/** The picture is picked up: this much larger, over this long. */
const LIFT = 1.035;
const LIFT_MS = 320;
const LAND_MS = 820;
/** After this the page's own loader shows instead. */
const PAGE_WAIT_MS = 2500;
/** The page's picture is on its way at least as long as this before the flight lands without waiting for it. */
const PICTURE_WAIT_MS = 600;
const BOARD_MS = 420;
const STEPS = 30;
/** What stands round the picture on the page rises into place, in pixels, one part after another, in ms. */
const PARTS = '#hero header, .project-tagline, .project-description, .project-links, .project-facts';
const RISE = 36;
const RISE_GAP_MS = 55;
const EASE = 'cubic-bezier(0.76, 0, 0.24, 1)';

interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

interface FlightPicture {
  /** The flight starts from the box of this element. */
  readonly frame: Element;
  /** The picture shown there; the project's cover fades in over the frame when it holds something else. */
  readonly image?: HTMLImageElement | null;
  /** Which part `object-fit: cover` keeps, 0 to 1 across and down. */
  readonly focus?: readonly [number, number];
  /** How much closer the picture is drawn there than its frame needs. */
  readonly zoom?: number;
  /** What the page lays over the picture, as a CSS background; it clears as the picture is picked up. */
  readonly veil?: string;
}

export interface Flight {
  readonly project: ProjectSummary;
  /** Where to start from; without one, a small print of the project's cover appears in the middle of the window. */
  readonly picture?: FlightPicture | null;
  /** The project's name as it stands on the page. */
  readonly name?: HTMLElement | null;
  readonly navigate: () => void;
}

let flying = false;
/** While a project opens, its page leaves the heading to the name on its way there. */
export const isFlying = () => flying;

/** What the page being opened starts once the picture begins to give way to it. */
const waiting = new Set<() => void>();
export function whenRevealed(run: () => void) {
  if (!flying) {
    run();
    return () => undefined;
  }
  waiting.add(run);
  return () => void waiting.delete(run);
}
const reveal = () => {
  const ready = [...waiting];
  waiting.clear();
  for (const run of ready) run();
};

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

interface Crop {
  readonly focus: readonly [number, number];
  readonly zoom: number;
}
/** Where the frame, laid out at the end of its way, and the picture in it stand at each step, as keyframes. */
function travel(from: Box, to: Box, ratio: number, crop: Crop, landed: Crop) {
  const full = Math.max(to.width, to.height * ratio);
  const frame: Keyframe[] = [];
  const picture: Keyframe[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const p = i / STEPS;
    // The sides go a little ahead of the top and bottom.
    const across = easeInOutCubic(clamp(p * 1.1));
    const down = easeInOutCubic(clamp(p * 1.1 - 0.1));
    const width = lerp(from.width, to.width, across);
    const height = lerp(from.height, to.height, down);
    const [sx, sy] = [width / to.width, height / to.height];
    const closer = lerp(crop.zoom, landed.zoom, across);
    const cover = Math.max(width, height * ratio) * closer;
    const [x, y] = [
      (width - cover) * lerp(crop.focus[0], landed.focus[0], across),
      (height - cover / ratio) * lerp(crop.focus[1], landed.focus[1], down)
    ];
    frame.push({
      transform: `translate(${lerp(from.left, to.left, across)}px, ${lerp(from.top, to.top, down)}px) scale(${sx}, ${sy})`
    });
    picture.push({
      transform: `translate(${x / sx}px, ${y / sy}px) scale(${cover / full / sx}, ${cover / full / sy})`
    });
  }
  return { frame, picture, full };
}
/** The page shows its picture from the top, as wide as its frame. */
const LANDED: Crop = { focus: [0.5, 0], zoom: 1 };

/** The picture of the page that has opened, once it can be drawn or has taken too long. */
async function pageCover(slug: string) {
  const cover = document.querySelector<HTMLElement>(`#hero[data-project="${slug}"] .project-cover`);
  const image = cover?.querySelector('img');
  if (!cover || !image) return null;
  await Promise.race([
    image.decode().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, PICTURE_WAIT_MS))
  ]);
  return cover;
}

const BOTH = { fill: 'both' } as const;

/** Puts the picture and the name into the layer where they are on the page, and picks the picture up. */
function takeOff({ project, picture, name }: Flight, layer: HTMLElement) {
  const [width, height] = [document.documentElement.clientWidth, innerHeight];
  const ground = element('flight-ground', layer);
  const lift = element('flight-lift', layer);
  const frame = element('flight-frame', lift);
  const image = new Image();
  image.alt = '';
  const known = picture?.image?.naturalWidth ? picture.image : null;
  image.src = known ? known.currentSrc || known.src : project.image;
  frame.append(image);

  const box = picture?.frame.getBoundingClientRect();
  const start = box && onScreen(box) ? box : null;
  const from: Box = start ?? { left: width * 0.34, top: height * 0.32, width: width * 0.32, height: height * 0.36 };
  const ratio = known ? known.naturalWidth / known.naturalHeight : 16 / 9;
  const crop: Crop = { focus: picture?.focus ?? LANDED.focus, zoom: picture?.zoom ?? 1 };
  /** Lay the frame and the picture in it out for a place, and give the way there from where they started. */
  const layOut = (to: Box) => {
    const way = travel(from, to, ratio, crop, LANDED);
    Object.assign(frame.style, { width: `${to.width}px`, height: `${to.height}px` });
    Object.assign(image.style, { width: `${way.full}px`, height: `${way.full / ratio}px` });
    return way;
  };

  const label = element('flight-name', layer);
  label.textContent = project.title;
  document.body.append(layer);

  const nameBox = name ? textBox(name) : null;
  const natural = label.getBoundingClientRect();
  const nameStart =
    nameBox &&
    `translate(${nameBox.left}px, ${nameBox.top + nameBox.height / 2 - (natural.height * nameBox.width) / natural.width / 2}px) scale(${nameBox.width / natural.width})`;
  if (nameStart) label.style.transform = nameStart;
  else label.style.opacity = '0';

  const waits = layOut(from);
  Object.assign(frame.style, waits.frame[0]);
  Object.assign(image.style, waits.picture[0]);
  ground.animate([{ opacity: 0 }, { opacity: 1 }], { duration: COVERED_MS, easing: 'ease-out', ...BOTH });
  if (!start || !known) frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', ...BOTH });
  lift.style.transformOrigin = `${from.left + from.width / 2}px ${from.top + from.height / 2}px`;
  const lifted = lift.animate([{ scale: 1 }, { scale: LIFT }], { duration: LIFT_MS, easing: 'ease-out', ...BOTH });
  if (picture?.veil) {
    const veil = element('flight-veil', frame);
    veil.style.background = picture.veil;
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LIFT_MS, easing: 'ease-in-out', ...BOTH });
  }
  // A picture that has not finished developing does so on its way, and one of the reel's gets the rest of its colour.
  const look = known ? getComputedStyle(known).filter : 'none';
  if (look !== 'none') image.animate([{ filter: look }, { filter: 'none' }], { duration: 420, easing: 'ease-out' });
  const missing = known ? 1 - Number(getComputedStyle(known).opacity) : 0;
  if (missing > 0.02)
    image.animate([{ filter: `grayscale(${missing.toFixed(2)})` }, { filter: 'grayscale(0)' }], {
      duration: 360,
      easing: 'ease-out'
    });
  return { ground, lift, frame, image, label, lifted, layOut, nameStart };
}

/** Puts them down as the picture and the heading of the page that has opened under the black, which goes. */
function land(
  { ground, lift, frame, image, label, layOut, nameStart }: ReturnType<typeof takeOff>,
  heading: HTMLElement,
  cover: HTMLElement
) {
  const way = layOut((cover.querySelector('.board-inside') ?? cover).getBoundingClientRect());
  const target = heading.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(heading).fontSize) / parseFloat(getComputedStyle(label).fontSize);
  const timing = { duration: LAND_MS, ...BOTH } as const;
  heading.style.opacity = '0';
  cover.style.visibility = 'hidden';
  reveal();
  ground.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, easing: 'ease-in-out' });
  document.querySelectorAll(PARTS).forEach((part, i) =>
    part.animate(
      [
        { opacity: 0, transform: `translateY(${RISE}px)` },
        { opacity: 1, transform: 'none' }
      ],
      { duration: LAND_MS * 0.6, delay: LAND_MS * 0.55 + i * RISE_GAP_MS, easing: 'ease-out', fill: 'backwards' }
    )
  );
  frame.animate(way.frame, timing);
  frame.animate([{ borderRadius: '0px' }, { borderRadius: '9px' }], timing);
  lift.animate([{ scale: LIFT }, { scale: 1 }], { ...timing, easing: EASE });
  image.animate(way.picture, timing);
  const place = `translate(${target.left}px, ${target.top}px) scale(${size})`;
  if (!nameStart) label.style.opacity = '';
  return label.animate(
    nameStart
      ? [{ transform: nameStart }, { transform: place }]
      : [
          { opacity: 0, transform: `translateY(${RISE}px) ${place}` },
          { opacity: 1, transform: place }
        ],
    { ...timing, easing: EASE }
  ).finished;
}

export async function flyToProject(flight: Flight) {
  if (flying) return;
  flying = true;
  const { name, navigate } = flight;
  const { slug } = flight.project;
  const { dataset } = document.documentElement;
  dataset.viewTransition = 'route';
  const layer = element('flight');
  layer.setAttribute('aria-hidden', 'true');
  let hidden: string | null = null;
  let cover: HTMLElement | null = null;
  try {
    const air = takeOff(flight, layer);
    if (name && air.nameStart) {
      hidden = name.style.opacity;
      name.style.opacity = '0';
    }
    await new Promise((resolve) => setTimeout(resolve, COVERED_MS));
    navigate();
    await Promise.all([air.lifted.finished, waitForProject(slug, PAGE_WAIT_MS)]);
    const heading = projectHeading(slug);
    cover = await pageCover(slug);
    if (!heading || !cover) {
      // Gone back meanwhile, or the page is still on its way: uncover whatever is there.
      await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, ...BOTH }).finished;
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    // Let the page be laid out and drawn once behind the black before anything moves over it.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await land(air, heading, cover);
  } finally {
    const heading = projectHeading(slug);
    if (heading) heading.style.opacity = '';
    if (cover) {
      cover.style.visibility = '';
      // The picture is there; the board it lies in closes round it.
      cover.animate([{ backgroundColor: 'transparent', boxShadow: '0 0 0 transparent' }, {}], {
        duration: BOARD_MS,
        easing: 'ease-out'
      });
    }
    layer.remove();
    flying = false;
    reveal();
    if (dataset.viewTransition === 'route') delete dataset.viewTransition;
    if (name && hidden !== null) name.style.opacity = hidden;
  }
}
