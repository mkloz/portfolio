/**
 * The rail of tools under a hand. It runs by its CSS animation; taken hold of, it moves with the pointer, thrown, it
 * runs on and friction brings it back to its own pace, or to a stop while the pointer or the keyboard rests on it.
 */

/** Per second: how fast friction takes a throw down, and how fast the rail slows for a pointer or picks up again. */
const FRICTION = 2.1;
const EASE = 5;
/** A press that moves less than this, in pixels, is a click on a tool. */
const CLICK_SLACK = 5;
/** The fastest throw, and what an arrow key gives, in pixels per second. */
const MOST = 4200;
const NUDGE = 760;

export function driveRail(wrap: HTMLElement, reverse: boolean, onThrow: () => void) {
  const rail = wrap.querySelector<HTMLElement>('.signal-rail');
  const way = reverse ? 1 : -1;
  let frame = 0;
  let previous = 0;
  /** Pixels per second, to the right. */
  let speed = 0;
  let resting = false;
  let held: { id: number; x: number; from: number; moved: boolean; trail: { x: number; time: number }[] } | null = null;

  const animation = () => rail?.getAnimations()[0];
  /** One round is half the rail, which holds its tools twice. */
  const round = () => {
    const duration = Number(animation()?.effect?.getTiming().duration) || 1;
    return { duration, length: (rail?.scrollWidth ?? 0) / 2 };
  };
  const pace = () => {
    const { duration, length } = round();
    return (way * length * 1000) / duration;
  };
  const shift = (pixels: number) => {
    const run = animation();
    const { duration, length } = round();
    if (!run || !length) return;
    const time = Number(run.currentTime ?? 0) + (way * pixels * duration) / length;
    run.currentTime = ((time % duration) + duration) % duration;
  };
  /** From here on the rail runs by hand, from the speed it had. */
  const take = () => {
    const run = animation();
    if (!run || !rail) return false;
    if (!rail.hasAttribute('data-thrown')) {
      speed = pace() * run.playbackRate * (run.playState === 'running' ? 1 : 0);
      rail.setAttribute('data-thrown', '');
      run.pause();
    }
    return true;
  };
  const giveBack = () => {
    const run = animation();
    if (!run || !rail) return;
    run.playbackRate = 1;
    run.play();
    rail.removeAttribute('data-thrown');
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 1 / 60;
    previous = now;
    const own = pace();
    const target = resting ? 0 : own;
    const rate = Math.abs(speed) > Math.abs(own) * 1.6 ? FRICTION : EASE;
    speed += (target - speed) * (1 - Math.exp(-dt * rate));
    shift(speed * dt);
    if (Math.abs(target - speed) > 1.5) wake();
    else {
      previous = 0;
      if (!resting) giveBack();
    }
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = previous = 0;
  };

  const rest = (still: boolean) => {
    if (resting === still) return;
    resting = still;
    if (!held && take()) wake();
  };
  const onEnter = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') rest(true);
  };
  const onLeave = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && !wrap.matches(':focus-visible')) rest(false);
  };
  const onFocus = () => wrap.matches(':focus-visible') && rest(true);
  const onBlur = () => !wrap.matches(':hover') && rest(false);

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || held || !take()) return;
    stop();
    held = { id: event.pointerId, x: event.clientX, from: event.clientX, moved: false, trail: [] };
  };
  const onMove = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) return;
    if (!held.moved) {
      if (Math.abs(event.clientX - held.from) < CLICK_SLACK) return;
      held.moved = true;
      wrap.setPointerCapture(event.pointerId);
      wrap.setAttribute('data-held', '');
    }
    shift(event.clientX - held.x);
    held.x = event.clientX;
    held.trail = [
      ...held.trail.filter(({ time }) => event.timeStamp - time < 90),
      { x: event.clientX, time: event.timeStamp }
    ];
  };
  const onUp = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) return;
    const { moved, trail } = held;
    held = null;
    wrap.removeAttribute('data-held');
    const first = trail[0];
    speed = 0;
    if (moved && first && event.type === 'pointerup') {
      const seconds = Math.max(0.016, (event.timeStamp - first.time) / 1000);
      speed = Math.max(-MOST, Math.min(MOST, (event.clientX - first.x) / seconds));
      onThrow();
    }
    wake();
  };
  const onKey = (event: KeyboardEvent) => {
    const push = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!push || event.altKey || event.ctrlKey || event.metaKey || !take()) return;
    event.preventDefault();
    speed = Math.max(-MOST, Math.min(MOST, (speed * push > 0 ? speed : 0) + push * NUDGE));
    wake();
  };

  wrap.addEventListener('pointerenter', onEnter);
  wrap.addEventListener('pointerleave', onLeave);
  wrap.addEventListener('focus', onFocus);
  wrap.addEventListener('blur', onBlur);
  wrap.addEventListener('pointerdown', onDown);
  wrap.addEventListener('pointermove', onMove);
  wrap.addEventListener('pointerup', onUp);
  wrap.addEventListener('pointercancel', onUp);
  wrap.addEventListener('keydown', onKey);
  return () => {
    stop();
    wrap.removeEventListener('pointerenter', onEnter);
    wrap.removeEventListener('pointerleave', onLeave);
    wrap.removeEventListener('focus', onFocus);
    wrap.removeEventListener('blur', onBlur);
    wrap.removeEventListener('pointerdown', onDown);
    wrap.removeEventListener('pointermove', onMove);
    wrap.removeEventListener('pointerup', onUp);
    wrap.removeEventListener('pointercancel', onUp);
    wrap.removeEventListener('keydown', onKey);
  };
}
