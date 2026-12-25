import './idle.css';

import { clamp, easeInOutCubic, lerp, segmentProgress, smoothstep } from '@/lib/cinematic/easing';
import { pull, spring } from '@/lib/cinematic/spring';
import type { Point } from '@/lib/cinematic/types';
import { reducedMotion } from '@/lib/media';
import { findSecret } from '@/lib/secrets';

import { aimAtCorner, type Drift, nextLeg, type Room } from './bounce';
import { type Box, DIM, findHome, makeMark } from './idle-mark';
import { awaited, pageBusy } from './page-busy';
import { IDLE_MS, onAnything } from './stillness';
import { idling } from './switches';

// Do nothing in the film for a while and the lights go down, and the MK comes loose and drifts about as clear glass, as
// the old players' logo did: inside its letters the page is lit, and bends at their rim. It gives as it meets an edge,
// and bounce.ts sends it to a corner within the minute. The film draws its dust all
// the while, so moving the mark by hand costs next to nothing more.

const DIM_MS = 1500;
const LOOSE_MS = 1900;
const HOME_MS = 620;
/** Against an edge it is pressed flat this quickly, in its own widths a second, and grows along it; and how it springs
 * back. */
const GIVES = [2.1, 1.1] as const;
const GIVE = [11, 0.24] as const;
/** In a corner it stops for a moment, sends out rings, and sets off again. */
const CORNER_MS = 900;
const RINGS = 3;
const RING_MS = 1500;
const RING_GAP_MS = 170;

/** `?idle=2` waits two seconds instead, while developing. */
const patience = () => {
  const asked = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('idle')) : 0;
  return asked > 0 ? asked * 1000 : IDLE_MS;
};

/** Take the mark for a drift. Returns what ends it. */
function drift() {
  const layer = document.createElement('div');
  layer.className = 'idle';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML =
    '<div class="idle-dim"></div><div class="idle-mark"><div class="idle-letters"></div><div class="idle-glass"></div></div>';
  const [dim, mark] = Array.from(layer.children) as HTMLElement[];
  document.body.append(layer);
  const { letters, pane, fit: fitMark, dispose } = makeMark(mark);

  let size = { width: 1, height: 1 };
  let room: Room = { width: 0, height: 0 };
  const fit = () => {
    size = fitMark() ?? size;
    room = { width: innerWidth - size.width, height: innerHeight - size.height };
  };
  fit();

  const home = findHome();
  /** The footer's mark is far larger and stands behind the portrait, so the loose one fades in on its way out. */
  const behind = !!home && home.box.width > size.width * 2;
  const middle = home
    ? { x: home.box.x + home.box.width / 2, y: home.box.y + home.box.height / 2 }
    : { x: innerWidth / 2, y: innerHeight / 2 };
  const start = {
    x: Math.min(room.width - 8, Math.max(8, middle.x - size.width / 2)),
    y: Math.min(room.height - 8, Math.max(8, middle.y - size.height / 2 - innerHeight * 0.06))
  };

  let pause = 0;
  let over = false;
  /** What it is doing, for how long, and what comes then. Moved by the browser, Chrome would leave out the bend. */
  let act: { readonly from: number; readonly ms: number; draw(share: number): void; done(): void } | null = null;
  const play = (ms: number, draw: (share: number) => void, done: () => void) => {
    act = { from: performance.now(), ms, draw, done };
  };
  const put = ({ x, y, width, height }: Box) => {
    mark.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(width / size.width).toFixed(4)}, ${(height / size.height).toFixed(4)})`;
  };
  const between = (a: Box, b: Box, share: number): Box => ({
    x: lerp(a.x, b.x, share),
    y: lerp(a.y, b.y, share),
    width: lerp(a.width, b.width, share),
    height: lerp(a.height, b.height, share)
  });
  /** How much wider and higher it is than at rest: against an edge it is pressed flat, and it springs back. */
  const given = [spring(), spring()] as const;
  const press = (across: number, down: number) => {
    pane.style.transformOrigin = `${across > 0 ? 100 : 0}% ${down > 0 ? 100 : 0}%`;
    given[0].speed = across ? -GIVES[0] : GIVES[1];
    given[1].speed = down ? -GIVES[0] : GIVES[1];
  };
  let frame = 0;
  let last = performance.now();
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    for (const way of given) pull(way, 0, ...GIVE, Math.min(0.05, (now - last) / 1000));
    last = now;
    pane.style.transform = `scale(${(1 + given[0].value).toFixed(4)}, ${(1 + given[1].value).toFixed(4)})`;
    if (!act) return;
    const share = clamp((now - act.from) / act.ms);
    act.draw(share);
    if (share < 1) return;
    const { done } = act;
    act = null;
    done();
  };

  const celebrate = ({ x, y }: Point) => {
    for (let i = 0; i < RINGS; i++) {
      const ring = document.createElement('i');
      ring.className = 'idle-ring';
      ring.style.left = `${x > 0 ? innerWidth : 0}px`;
      ring.style.top = `${y > 0 ? innerHeight : 0}px`;
      mark.before(ring);
      ring.animate(
        [
          { transform: 'scale(0.05)', opacity: 0.9 },
          { transform: 'scale(1)', opacity: 0 }
        ],
        { duration: RING_MS, delay: i * RING_GAP_MS, easing: 'cubic-bezier(0.16, 0.8, 0.3, 1)' }
      ).onfinish = () => ring.remove();
    }
  };

  const go = (from: Drift) => {
    if (over) return;
    const leg = nextLeg(from, room);
    play(
      leg.seconds * 1000,
      (share) => put({ ...size, x: lerp(from.at.x, leg.at.x, share), y: lerp(from.at.y, leg.at.y, share) }),
      () => {
        const met = (before: number, after: number) => (Math.sign(before) === Math.sign(after) ? 0 : Math.sign(before));
        press(met(from.velocity.x, leg.velocity.x), met(from.velocity.y, leg.velocity.y));
        if (!leg.corner) {
          go(leg);
          return;
        }
        celebrate(leg.at);
        const away = { x: Math.sign(leg.velocity.x), y: Math.sign(leg.velocity.y) };
        pause = window.setTimeout(() => go(aimAtCorner(leg.at, room, away)), CORNER_MS);
      }
    );
  };

  const heading = { x: middle.x < innerWidth / 2 - 1 ? 1 : -1, y: -1 };
  dim.style.opacity = String(DIM);
  dim.animate([{ opacity: 0 }, { opacity: DIM }], { duration: DIM_MS, easing: 'ease-in-out' });
  if (home) home.element.style.opacity = '0';
  const loose = { ...size, ...start };
  play(
    LOOSE_MS,
    (share) => {
      put(between(home?.box ?? loose, loose, easeInOutCubic(share)));
      // White as it leaves, and clear by the time it is on its way.
      const there = home && !behind ? 1 : segmentProgress(share, 0, 0.35);
      letters.style.opacity = String(there * (1 - smoothstep(segmentProgress(share, 0.45, 1))));
      pane.style.opacity = String(smoothstep(segmentProgress(share, 0.4, 0.9)));
    },
    () => go(aimAtCorner(start, room, heading))
  );
  tick(last);

  const onResize = () => {
    // The walls have moved: carry on from where it is, if that is still inside them.
    const box = mark.getBoundingClientRect();
    window.clearTimeout(pause);
    act = null;
    fit();
    const at = { x: Math.min(room.width, Math.max(0, box.x)), y: Math.min(room.height, Math.max(0, box.y)) };
    go(aimAtCorner(at, room, { x: at.x < room.width / 2 ? 1 : -1, y: at.y < room.height / 2 ? 1 : -1 }));
  };
  window.addEventListener('resize', onResize);

  /** Any input: the mark goes home, or fades where its home is out of sight, and the light comes back. */
  return (atOnce: boolean) => {
    over = true;
    window.removeEventListener('resize', onResize);
    window.clearTimeout(pause);
    const box = mark.getBoundingClientRect();
    act = null;
    const back = atOnce ? null : findHome();
    const restore = () => {
      if (home) home.element.style.opacity = '';
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      restore();
      dispose();
      layer.remove();
    };
    if (atOnce) {
      leave();
      return;
    }
    dim.animate([{ opacity: DIM }, { opacity: 0 }], { duration: HOME_MS * 0.8, easing: 'ease-out', fill: 'forwards' });
    for (const ring of layer.querySelectorAll<HTMLElement>('.idle-ring')) ring.remove();
    const target = back && home && back.element === home.element ? back.box : null;
    if (behind || !target) restore();
    play(
      target ? HOME_MS : HOME_MS / 2,
      (share) => {
        put(target ? between(box, target, easeInOutCubic(share)) : box);
        const goes = segmentProgress(share, behind || !target ? 0.3 : 0.9, 1);
        letters.style.opacity = String(target ? segmentProgress(share, 0, 0.6) * (1 - (behind ? goes : 0)) : 0);
        pane.style.opacity = String(1 - segmentProgress(share, 0, 0.6));
      },
      leave
    );
  };
}

/** Watch for a visitor doing nothing. Returns a stop. */
export function watchIdle() {
  const wait = patience();
  let last = performance.now();
  let timer = 0;
  let end: ((atOnce: boolean) => void) | null = null;

  const check = () => {
    const left = last + wait - performance.now();
    if (left > 0) {
      timer = window.setTimeout(check, left);
      return;
    }
    const inFilm = document.documentElement.dataset.experience === 'cinematic';
    if (document.hidden || !inFilm || pageBusy() || awaited() || reducedMotion()) {
      last = performance.now();
      timer = window.setTimeout(check, wait);
      return;
    }
    end = drift();
    idling.set(true);
    findSecret('idle');
  };
  const wake = (atOnce = false) => {
    last = performance.now();
    if (!end) return;
    end(atOnce);
    end = null;
    idling.set(false);
    timer = window.setTimeout(check, wait);
  };
  const onVisibility = () => wake(true);
  const forget = onAnything(() => wake());
  document.addEventListener('visibilitychange', onVisibility);
  timer = window.setTimeout(check, wait);

  return () => {
    window.clearTimeout(timer);
    end?.(true);
    idling.set(false);
    forget();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
