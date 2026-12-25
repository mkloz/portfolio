import './motion-layer.css';

import { useEffect, useRef } from 'react';

import { createPageSpace } from '@/components/space/page-space';
import { dampingFactor } from '@/lib/cinematic/easing';
import type { Point } from '@/lib/cinematic/types';

import { createCursor } from './cursor';
import { createDepth } from './depth';
import { finishPrint } from './develop-print';
import { lookAgain, onLookAgain } from './look-again';
import { createTilt } from './tilt';

const PRINTS = '.gallery-print img,.recording-print img';
/** The rail of tools runs this much faster for each window height scrolled in a second, up to a limit. */
const RAIL_GAIN = 2.2;
const RAIL_MOST = 9;
/** Over a recording that plays (`data-rests`) a pointer that has stood still for this long goes away. */
const REST_MS = 1600;

/**
 * What the animated version adds to the pages both versions share: the film's pointer, the space behind the page,
 * pictures that turn to the pointer, and the rail of tools that runs with the scroll. The rest is in motion-layer.css.
 */
export default function MotionLayer() {
  const home = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    // Made here and not by React, as they move into a dialog and back.
    const [dot, ring] = ['dot', 'ring'].map((name) => {
      const node = document.createElement('div');
      node.className = `cin-cursor-${name}`;
      node.setAttribute('aria-hidden', 'true');
      home.current?.append(node);
      return node;
    });
    const cursor = createCursor(dot, ring, {
      inScene: (element) => !!element,
      answers: () => false,
      pointAt(element) {
        // One still developing finishes first.
        const picture = element?.closest('button')?.querySelector<HTMLImageElement>(PRINTS);
        if (picture) void finishPrint(picture);
      }
    });
    const tilt = createTilt();
    const depth = createDepth();
    // The pages have white rows and screenshots, where a white pointer would be lost.
    cursor.invert(true);
    root.dataset.pointer = 'film';

    let frame = 0;
    let timer = 0;
    let rest = 0;
    /** Something besides the dust moves. */
    let awake = false;
    let previous = 0;
    let scrollY = window.scrollY;
    let speed = 0;

    const runRail = (dt: number) => {
      const next = window.scrollY;
      const rate = dt > 0 ? Math.abs(next - scrollY) / dt / window.innerHeight : 0;
      scrollY = next;
      speed += (rate - speed) * dampingFactor(dt, rate > speed ? 12 : 3.5);
      if (speed < 0.01) speed = 0;
      const rail = document.querySelector('.signal-rail');
      const box = rail?.getBoundingClientRect();
      // Held or thrown, the rail runs by its own hand (rail-throw.ts).
      if (!rail || rail.hasAttribute('data-thrown') || !box || box.bottom < 0 || box.top > window.innerHeight) return;
      for (const animation of rail.getAnimations()) {
        animation.playbackRate = Math.min(RAIL_MOST, 1 + speed * RAIL_GAIN);
      }
    };
    const tick = (now: number) => {
      frame = 0;
      const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
      previous = now;
      let busy = false;
      if (awake) {
        awake = false;
        const scrolling = window.scrollY !== scrollY;
        // Reads come before the frame's writes, so the browser lays the page out once.
        cursor.scan(window.scrollY, now, scrolling);
        if (scrolling || speed) runRail(dt);
        const tilting = tilt.step(dt);
        // The glass lies on the card and turns with it.
        if (tilting) lookAgain();
        busy = cursor.step(dt, false) || tilting || scrolling || speed > 0;
      }
      const demand = space?.paint(now, dt);
      if (busy) wake();
      else if (demand === 'active') draw();
      else if (demand) timer = window.setTimeout(draw, Math.max(0, demand - performance.now()));
      else previous = 0;
    };
    const draw = () => {
      window.clearTimeout(timer);
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      awake = true;
      draw();
    };
    /** A dialog, or what fills the screen, is over everything outside it, so the pointer goes in there. */
    const stand = () => {
      const full = document.fullscreenElement;
      const over = full instanceof HTMLElement && !(full instanceof HTMLVideoElement) ? full : null;
      const host = over ?? document.querySelector<HTMLDialogElement>('dialog:modal') ?? home.current;
      if (host) cursor.stand(host);
      wake();
    };
    const forgetLooks = onLookAgain(wake);
    const dialogs = new MutationObserver(stand);
    dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    document.addEventListener('fullscreenchange', stand);
    const onLook = (at: Point) => {
      if (depth.look(at)) cursor.follow();
    };
    const space = behind.current && createPageSpace(behind.current, { invalidate: draw, onLook });

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      // Its dialog may have been taken off the page without being closed.
      if (!ring.isConnected) stand();
      cursor.move(event);
      window.clearTimeout(rest);
      if (event.target instanceof Element && event.target.closest('[data-rests]')) {
        rest = window.setTimeout(onLeave, REST_MS);
      }
      tilt.aim(event.target instanceof Element ? event.target : null, event.clientX, event.clientY);
      space?.aim({ x: event.clientX, y: event.clientY });
      wake();
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      cursor.press(false);
      wake();
    };
    const onUp = () => {
      cursor.release();
      wake();
    };
    const onLeave = () => {
      cursor.hide();
      tilt.aim(null, 0, 0);
      space?.aim(null);
      wake();
    };
    const passive = { passive: true } as const;
    window.addEventListener('pointermove', onMove, passive);
    window.addEventListener('pointerdown', onDown, passive);
    window.addEventListener('pointerup', onUp, passive);
    window.addEventListener('pointercancel', onUp, passive);
    window.addEventListener('scroll', wake, passive);
    window.addEventListener('blur', onLeave);
    document.addEventListener('visibilitychange', wake);
    root.addEventListener('pointerleave', onLeave);
    wake();

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.clearTimeout(rest);
      dialogs.disconnect();
      forgetLooks();
      document.removeEventListener('fullscreenchange', stand);
      document.removeEventListener('visibilitychange', wake);
      space?.dispose();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('blur', onLeave);
      root.removeEventListener('pointerleave', onLeave);
      delete root.dataset.pointer;
      cursor.dispose();
      for (const node of [dot, ring]) node.remove();
      tilt.dispose();
      depth.dispose();
    };
  }, []);

  return (
    <>
      <div ref={behind} className="page-space" aria-hidden="true" />
      <div ref={home} aria-hidden="true" />
    </>
  );
}
