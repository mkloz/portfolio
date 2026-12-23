import './cursor.css';

import { clamp, dampingFactor } from '@/lib/cinematic/easing';

// The animated version's pointer, in the film and on the pages it opens: a dot that is the pointer, and a ring that trails it and answers what is under it. Over a link or a
// button the ring goes round it and the link leans toward the pointer. Over something a click acts on
// (`data-cursor`), the ring fills with the word for what the click does. Over anything else that answers to the
// pointer, the ring grows. A press squeezes the ring, and a click sends a ring out from where it landed.
const RING_FOLLOW = 16;
const LEAN_FOLLOW = 14;
const HOVER_TARGETS = 'a,button,[data-hover],.tb,.mod,.wimg,.wt,.wt b,.sc,.proc-match,.lay,.proc-rhit';
const LINKS = 'a,button';
/** The ring goes round a link only up to this size, in pixels; a bigger one only leans. */
const WRAP_MOST = [440, 100] as const;
/** Room between a link and the ring that goes round it, across and down. */
const WRAP_ROOM = [12, 8] as const;
/** A link leans by this share of the pointer's offset from its middle, at most this many pixels, across and down. */
const LEAN_SHARE = [0.2, 0.3] as const;
const LEAN_MOST = [7, 5] as const;
const BURSTS = 3;
/** While the page scrolls under a still pointer, how often to look again at what is under it. */
const RESCAN_MS = 48;
/** Controls that mark their own place: the ring does not go round them. */
const UNWRAPPED = '.cin-chapters,.project-section-nav,.participant-picker';

/** Where the mouse was last seen, so the pointer is still there when another page takes over. */
let lastSeen: { x: number; y: number } | null = null;

export interface CursorScene {
  /** True when the element is part of the scene, where the custom pointer shows. */
  inScene(element: Element | null): boolean;
  /** Whether a link gives toward the pointer; every link does when left out. */
  leans?(element: Element): boolean;
  pointAt?(element: Element | null, x: number, y: number): void;
  /** Asked only when no link and no labelled element is under the pointer: a word for what a click does there,
   * true for the ring to grow, or false. */
  answers(x: number, y: number, target: Element | null): string | boolean;
}

export interface Cursor {
  /** Follow a mouse move. */
  move(event: PointerEvent): void;
  /** A press: the ring squeezes, and the click sends out a ring unless motion is reduced. */
  press(reducedMotion: boolean): void;
  release(): void;
  hide(): void;
  /** Whether the pointer inverts what is under it, where the film has white and big pictures. Blending makes the
   * browser draw the whole page into an image of its own each frame, so elsewhere the pointer is plain white. */
  invert(on: boolean): void;
  /** At the start of a frame, before anything is written: if the page has scrolled under a still pointer, look
   * again at what is under it. Done later in the frame, the look would make the browser lay out the page twice. */
  scan(scrollY: number, now: number, filmMoving: boolean): void;
  /** Ease the ring and any leaning link; true while something is still moving. Reads nothing from the page. */
  step(dt: number, reducedMotion: boolean): boolean;
  dispose(): void;
}

interface Lean {
  x: number;
  y: number;
  toX: number;
  toY: number;
  written: string;
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function createCursor(dot: HTMLElement | null, ring: HTMLElement | null, scene: CursorScene): Cursor {
  const label = ring?.querySelector<HTMLElement>('.cin-cursor-label') ?? null;
  const pointer = { x: lastSeen?.x ?? -100, y: lastSeen?.y ?? -100, in: !!lastSeen };
  const at = { x: pointer.x, y: pointer.y };
  const leans = new Map<HTMLElement, Lean>();
  /** The link under the pointer, its box without its lean, and whether the ring goes round it. */
  let link: HTMLElement | null = null;
  let box: Box | null = null;
  let wrapped = false;
  let labelled: HTMLElement | null = null;
  let word = '';
  let ringSize = '';
  let scanned = { y: 0, at: 0 };
  let rescanOnRest = pointer.in;
  const bursts = Array.from({ length: ring?.parentElement ? BURSTS : 0 }, () => {
    const burst = document.createElement('i');
    burst.className = 'cin-cursor-burst';
    burst.setAttribute('aria-hidden', 'true');
    ring?.parentElement?.append(burst);
    return burst;
  });
  let nextBurst = 0;
  let inverted = false;
  if (lastSeen && dot) dot.style.translate = `${lastSeen.x}px ${lastSeen.y}px`;

  const show = (shown: boolean) => {
    for (const node of [dot, ring]) if (node) node.style.opacity = shown ? '1' : '0';
  };
  const setWord = (next: string) => {
    if (word === next) return;
    word = next;
    if (label && label.textContent !== next) label.textContent = next;
    ring?.classList.toggle('is-label', !!next);
    dot?.classList.toggle('is-quiet', !!next);
  };
  /** Whether a link draws its own shape, a fill, an edge or padding, which the ring then goes round whole. */
  const framed = (element: HTMLElement) => {
    const look = getComputedStyle(element);
    return (
      !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(look.backgroundColor) ||
      look.backgroundImage !== 'none' ||
      parseFloat(look.borderTopWidth) > 0 ||
      parseFloat(look.paddingLeft) >= 6
    );
  };
  /** The link's box without the lean the cursor gave it: a framed link whole, any other round its text alone, so a
   * link laid out as a wide block is not wrapped to the width of its column. */
  const measure = (element: HTMLElement): Box => {
    let rect = element.getBoundingClientRect();
    if (!framed(element)) {
      const range = document.createRange();
      range.selectNodeContents(element);
      const content = range.getBoundingClientRect();
      if (content.width > 0 && content.height > 0) rect = content;
    }
    const lean = leans.get(element);
    return {
      x: rect.left + rect.width / 2 - (lean?.x ?? 0),
      y: rect.top + rect.height / 2 - (lean?.y ?? 0),
      width: rect.width,
      height: rect.height
    };
  };
  const aimLean = (reducedMotion = false) => {
    for (const [element, lean] of leans) {
      if (element !== link) lean.toX = lean.toY = 0;
    }
    if (!link || !box || reducedMotion || scene.leans?.(link) === false) return;
    let lean = leans.get(link);
    if (!lean) leans.set(link, (lean = { x: 0, y: 0, toX: 0, toY: 0, written: '' }));
    lean.toX = clamp((pointer.x - box.x) * LEAN_SHARE[0], -LEAN_MOST[0], LEAN_MOST[0]);
    lean.toY = clamp((pointer.y - box.y) * LEAN_SHARE[1], -LEAN_MOST[1], LEAN_MOST[1]);
  };
  const aim = (element: Element | null, rescan = false) => {
    scene.pointAt?.(element, pointer.x, pointer.y);
    const under = element?.closest(UNWRAPPED) ? null : (element?.closest<HTMLElement>(LINKS) ?? null);
    const marked = element?.closest<HTMLElement>('[data-cursor]') ?? null;
    // A link inside a labelled element is still a link.
    labelled = marked && !(under && under !== marked && marked.contains(under)) ? marked : null;
    const reply = labelled || under ? false : scene.answers(pointer.x, pointer.y, element);
    setWord(labelled?.dataset.cursor ?? (typeof reply === 'string' ? reply : ''));
    if (under !== link || rescan) {
      link = under;
      box = link ? measure(link) : null;
    }
    wrapped = !word && !!box && box.width > 0 && box.width <= WRAP_MOST[0] && box.height <= WRAP_MOST[1];
    ring?.classList.toggle('is-wrap', wrapped);
    ring?.classList.toggle(
      'is-big',
      !word &&
        !wrapped &&
        !element?.closest('.participant-picker') &&
        (!!element?.closest(HOVER_TARGETS) || reply === true)
    );
    aimLean();
  };
  const leave = () => {
    scene.pointAt?.(null, pointer.x, pointer.y);
    link = labelled = null;
    box = null;
    wrapped = false;
    setWord('');
    ring?.classList.remove('is-wrap', 'is-big', 'is-pressed');
    dot?.classList.remove('is-pressed');
    aimLean();
  };

  return {
    move(event) {
      // Read before this handler writes anything, so the read costs no style work.
      scanned = { y: window.scrollY, at: event.timeStamp };
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const element = event.target instanceof Element ? event.target : null;
      lastSeen = { x: pointer.x, y: pointer.y };
      pointer.in = scene.inScene(element);
      show(pointer.in);
      if (dot) dot.style.translate = `${event.clientX}px ${event.clientY}px`;
      if (pointer.in) aim(element);
      else leave();
    },
    press(reducedMotion) {
      if (!pointer.in) return;
      ring?.classList.add('is-pressed');
      dot?.classList.add('is-pressed');
      if (reducedMotion || !bursts.length) return;
      const burst = bursts[nextBurst++ % bursts.length];
      burst.style.translate = `${pointer.x}px ${pointer.y}px`;
      burst.animate(
        [
          { opacity: 0.9, scale: '0.25' },
          { opacity: 0, scale: '1.8' }
        ],
        { duration: 560, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
      );
    },
    release() {
      ring?.classList.remove('is-pressed');
      dot?.classList.remove('is-pressed');
    },
    hide() {
      lastSeen = null;
      pointer.in = false;
      show(false);
      leave();
    },
    invert(on) {
      if (on === inverted) return;
      inverted = on;
      for (const node of [dot, ring, ...bursts]) node?.classList.toggle('is-invert', on);
    },
    scan(scrollY, now, filmMoving) {
      // The spring keeps moving the images after native scroll stops. Always check the final frame.
      if (!pointer.in) return;
      const scrolled = scrollY !== scanned.y;
      if (!filmMoving && !rescanOnRest && !scrolled) return;
      // This look comes before the frame draws the new scroll position, so a jump needs one more look after it.
      rescanOnRest = filmMoving || scrolled;
      if (filmMoving && now - scanned.at <= RESCAN_MS) return;
      scanned = { y: scrollY, at: now };
      const element = document.elementFromPoint(pointer.x, pointer.y);
      pointer.in = scene.inScene(element);
      show(pointer.in);
      if (pointer.in) aim(element, true);
      else leave();
    },
    step(dt, reducedMotion) {
      // The word can change while the pointer rests, as Copy does to Copied.
      if (labelled && (labelled.dataset.cursor ?? '') !== word) setWord(labelled.dataset.cursor ?? '');
      if (reducedMotion) aimLean(true);

      let moving = false;
      const lean = reducedMotion ? 1 : dampingFactor(dt, LEAN_FOLLOW);
      for (const [element, offset] of leans) {
        offset.x += (offset.toX - offset.x) * lean;
        offset.y += (offset.toY - offset.y) * lean;
        const settled = Math.abs(offset.toX - offset.x) + Math.abs(offset.toY - offset.y) < 0.05;
        if (settled) {
          offset.x = offset.toX;
          offset.y = offset.toY;
        } else moving = true;
        const written = offset.x || offset.y ? `${offset.x.toFixed(2)}px ${offset.y.toFixed(2)}px` : '';
        if (written !== offset.written) {
          offset.written = written;
          element.style.translate = written;
        }
        if (settled && !written) leans.delete(element);
      }

      let toX = pointer.x;
      let toY = pointer.y;
      let size = '';
      if (wrapped && link && box) {
        const offset = leans.get(link);
        toX = box.x + (offset?.x ?? 0);
        toY = box.y + (offset?.y ?? 0);
        const width = Math.round(box.width + 2 * WRAP_ROOM[0]);
        const height = Math.round(box.height + 2 * WRAP_ROOM[1]);
        const round = Math.abs(width - height) < 6 ? width / 2 : Math.min(height / 2, 14);
        size = `${width} ${height} ${round}`;
        if (ring && size !== ringSize) {
          Object.assign(ring.style, {
            width: `${width}px`,
            height: `${height}px`,
            margin: `${-height / 2}px 0 0 ${-width / 2}px`,
            borderRadius: `${round}px`
          });
        }
      } else if (ring && ringSize) {
        Object.assign(ring.style, { width: '', height: '', margin: '', borderRadius: '' });
      }
      ringSize = size;
      const follow = reducedMotion || word ? 1 : dampingFactor(dt, RING_FOLLOW);
      at.x += (toX - at.x) * follow;
      at.y += (toY - at.y) * follow;
      if (ring) ring.style.translate = `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`;
      return moving || rescanOnRest || Math.abs(toX - at.x) + Math.abs(toY - at.y) > 0.1;
    },
    dispose() {
      for (const burst of bursts) burst.remove();
      for (const element of leans.keys()) element.style.translate = '';
      leans.clear();
    }
  };
}
