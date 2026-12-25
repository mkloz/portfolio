import {
  type PointerEvent,
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState
} from 'react';

import { content } from '@/lib/content';

import { formatPlaybackTime } from './playback';

/** The thumb's width: a range input keeps it whole at both ends, so its middle runs this much short of the track. */
const THUMB = 12;
/** How long the time stays beside the thumb after a key has moved it. */
const SHOWN_MS = 900;

export interface SeekHandle {
  /** Moves by this many seconds, from wherever a run of key presses has already got to. */
  skip(seconds: number): void;
}

/**
 * How far the recording has played, and where to go in it. The line runs with the video rather than in the four steps
 * a second a browser reports, and the time under the pointer stands over the line before a click goes there.
 */
export function RecordingSeek({
  ref,
  video,
  length,
  time,
  playing,
  disabled,
  onSeek
}: {
  ref: Ref<SeekHandle>;
  video: RefObject<HTMLVideoElement | null>;
  length: number;
  /** Whole seconds, for a screen reader. */
  time: number;
  playing: boolean;
  disabled: boolean;
  onSeek: (seconds: number) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const hideTimer = useRef(0);
  const [pressed, setPressed] = useState(false);

  const draw = useCallback(
    (seconds: number) => {
      if (!input.current || !root.current || !length) return;
      input.current.value = String(seconds);
      root.current.style.setProperty('--played', String(Math.min(1, seconds / length)));
    },
    [length]
  );

  useEffect(() => {
    if (!playing || pressed) return;
    let frame = 0;
    const run = () => {
      frame = requestAnimationFrame(run);
      const element = video.current;
      if (element && !element.seeking) draw(element.currentTime);
    };
    run();
    return () => cancelAnimationFrame(frame);
  }, [draw, playing, pressed, video]);

  /** The time over a place on the line, 0 to 1 along it. */
  const point = (share: number, seconds: number) => {
    window.clearTimeout(hideTimer.current);
    if (!root.current || !label.current) return;
    content(label.current, formatPlaybackTime(seconds));
    root.current.style.setProperty('--at', String(share));
    root.current.dataset.pointing = '';
  };
  const leave = () => {
    window.clearTimeout(hideTimer.current);
    if (root.current) delete root.current.dataset.pointing;
  };
  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  const seek = (seconds: number) => {
    draw(seconds);
    onSeek(seconds);
  };

  useImperativeHandle(ref, () => ({
    skip(by) {
      const element = video.current;
      if (disabled || !element || !input.current) return;
      const from = element.seeking ? input.current.valueAsNumber : element.currentTime;
      const next = Math.max(0, Math.min(length, from + by));
      seek(next);
      point(next / length, next);
      hideTimer.current = window.setTimeout(leave, SHOWN_MS);
    }
  }));

  const onPointer = (event: PointerEvent<HTMLInputElement>) => {
    // A finger shows the time only while it drags; there is no pointing before that.
    if (disabled || (event.pointerType !== 'mouse' && !pressed)) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const share = Math.max(0, Math.min(1, (event.clientX - left - THUMB / 2) / (width - THUMB)));
    point(share, share * length);
  };

  return (
    <div ref={root} className="recording-seek">
      <input
        ref={input}
        aria-label="Seek video"
        aria-keyshortcuts="ArrowLeft ArrowRight"
        type="range"
        min={0}
        max={length || 1}
        step={0.1}
        disabled={disabled}
        defaultValue={0}
        aria-valuetext={formatPlaybackTime(time)}
        onPointerDown={(event) => {
          if (event.button === 0) setPressed(true);
        }}
        onPointerMove={onPointer}
        onPointerUp={(event) => {
          setPressed(false);
          if (event.pointerType !== 'mouse') leave();
        }}
        onPointerCancel={() => {
          setPressed(false);
          leave();
        }}
        onPointerLeave={() => !pressed && leave()}
        onChange={(event) => {
          const seconds = event.target.valueAsNumber;
          seek(seconds);
          if (pressed) point(seconds / length, seconds);
        }}
      />
      <span ref={label} className="recording-scrub" aria-hidden="true" />
    </div>
  );
}
