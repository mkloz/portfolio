import { clamp, easeInOutCubic, lerp } from '@/lib/cinematic/easing';

// The reel's row title and the page's name are the same word: opening flies one into the other.

export interface TextBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** The box of the glyphs themselves, not of their element. */
export function textBox(element: Element): TextBox {
  const range = document.createRange();
  const first = element.firstChild;
  range.selectNodeContents(first && first.nodeType === Node.TEXT_NODE ? first : element);
  const { left, top, width, height } = range.getBoundingClientRect();
  return { left, top, width, height };
}

interface FlightStep {
  /** Linear progress, 0 to 1. */
  readonly progress: number;
  readonly clone: HTMLElement;
  readonly square: HTMLElement | null;
}

/**
 * Fly a copy of `name` (the page's title element, laid out at its real size) from one glyph box to another.
 * `glyphs` is the element whose text box matches `from` and `to` at scale 1.
 */
export function flyTitle(
  name: HTMLElement,
  glyphs: HTMLElement,
  from: TextBox,
  to: TextBox,
  duration: number,
  onStep: (step: FlightStep) => void,
  done: (clone: HTMLElement) => void
): () => void {
  const nameBox = name.getBoundingClientRect();
  const style = getComputedStyle(name);
  // The page draws its name inside the scaled stage; the copy flies outside it, so it takes the stage's scale into
  // its type. Without it, the copy is smaller than both words wherever the stage is scaled, and snaps on landing.
  const stage = name.offsetWidth > 0 ? nameBox.width / name.offsetWidth : 1;
  const scaled = (value: string) => (value.endsWith('px') ? `${parseFloat(value) * stage}px` : value);
  const clone = document.createElement('div');
  clone.className = 'cin-pj-flight';
  clone.setAttribute('aria-hidden', 'true');
  clone.innerHTML = name.innerHTML;
  Object.assign(clone.style, {
    left: `${nameBox.left}px`,
    top: `${nameBox.top}px`,
    fontSize: scaled(style.fontSize),
    lineHeight: scaled(style.lineHeight),
    letterSpacing: scaled(style.letterSpacing)
  });
  document.body.appendChild(clone);
  const square = clone.querySelector('i');

  const own = textBox(glyphs);
  const offsetX = own.left - nameBox.left;
  const offsetY = own.top - nameBox.top + own.height / 2;
  const place = (box: TextBox) => {
    const scale = box.width / own.width;
    return [box.left - nameBox.left - scale * offsetX, box.top + box.height / 2 - nameBox.top - scale * offsetY, scale];
  };
  const a = place(from);
  const b = place(to);
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const progress = clamp((now - start) / duration);
    const eased = easeInOutCubic(progress);
    const x = lerp(a[0], b[0], eased);
    const y = lerp(a[1], b[1], eased);
    const scale = Math.exp(lerp(Math.log(a[2]), Math.log(b[2]), eased));
    clone.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(5)})`;
    onStep({ progress, clone, square });
    if (progress < 1) frame = requestAnimationFrame(step);
    else done(clone);
  };
  // The first step places the clone now; each step asks for the next, so there is one chain to cancel.
  step(start);
  return () => {
    cancelAnimationFrame(frame);
    clone.remove();
  };
}
