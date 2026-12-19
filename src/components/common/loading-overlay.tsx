import { type CSSProperties, useEffect, useMemo, useState } from 'react';

const GRID_COLUMNS = 12;
const GRID_ROWS = 8;
const TOTAL_TILES = GRID_COLUMNS * GRID_ROWS;

type LoadingPhase = 'entering' | 'visible' | 'exiting' | 'hidden';

type TileMotion = CSSProperties & {
  '--tile-column': number;
  '--tile-row': number;
  '--tile-enter-delay': string;
  '--tile-exit-delay': string;
  '--tile-x': string;
  '--tile-y': string;
  '--tile-rotation': string;
};

const getTileMotion = (index: number): TileMotion => {
  const column = index % GRID_COLUMNS;
  const row = Math.floor(index / GRID_COLUMNS);
  const horizontalDirection = column < GRID_COLUMNS / 2 ? -1 : 1;
  const verticalDirection = row < GRID_ROWS / 2 ? -1 : 1;
  const distanceFromCenter = Math.hypot(column - (GRID_COLUMNS - 1) / 2, row - (GRID_ROWS - 1) / 2);
  const edgeDistance = Math.min(column, GRID_COLUMNS - 1 - column, row, GRID_ROWS - 1 - row);
  const horizontalExit = (index + row) % 3 !== 1;

  return {
    '--tile-column': column + 1,
    '--tile-row': row + 1,
    '--tile-enter-delay': `${Math.round(edgeDistance * 38 + ((column * 17 + row * 29) % 72))}ms`,
    '--tile-exit-delay': `${Math.round(distanceFromCenter * 34 + ((column * 11 + row * 7) % 54))}ms`,
    '--tile-x': horizontalExit
      ? `${horizontalDirection * (72 + (column % 4) * 12)}vw`
      : `${horizontalDirection * 16}vw`,
    '--tile-y': horizontalExit ? `${verticalDirection * 18}vh` : `${verticalDirection * (82 + (row % 3) * 12)}vh`,
    '--tile-rotation': `${horizontalDirection * verticalDirection * (2 + ((column + row) % 4))}deg`
  };
};

export const LoadingOverlay = ({ initial = false, phase = 'visible' }: { initial?: boolean; phase?: LoadingPhase }) => {
  // Under reduced motion the first visit's counter starts complete instead of counting up.
  const [progress, setProgress] = useState(() =>
    initial ? (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 0) : 36
  );
  const tiles = useMemo(() => Array.from({ length: TOTAL_TILES }, (_, index) => getTileMotion(index)), []);

  useEffect(() => {
    if (!initial) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const startedAt = performance.now();
    const duration = 1640;
    let frame = 0;

    const updateProgress = (now: number) => {
      const elapsed = Math.min((now - startedAt) / duration, 1);
      setProgress(Math.min(100, Math.round(elapsed * 100)));

      if (elapsed < 1) frame = window.requestAnimationFrame(updateProgress);
    };

    frame = window.requestAnimationFrame(updateProgress);
    return () => window.cancelAnimationFrame(frame);
  }, [initial]);

  const initialPhaseClass = initial ? `initial-loading-overlay loading-overlay-${phase}` : 'loading-stage-loop';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading portfolio"
      className={`${initialPhaseClass} loading-stage fixed inset-0 z-[190] h-svh w-full overflow-hidden text-[#f2f2f2]`}
      data-loading-phase={initial ? phase : undefined}>
      <div className="loading-tile-matrix absolute inset-0" aria-hidden="true">
        {tiles.map((style, index) => (
          <span key={index} className="loading-tile" style={style} />
        ))}
      </div>

      {/* The motion version's loader, still: the mark, a thin line that fills, and the count. */}
      <div className="loading-stage-shell relative z-10 grid h-full place-items-center">
        <div className="loading-status-copy flex flex-col items-center gap-6">
          <span className="font-display text-[clamp(3.5rem,12vw,6rem)] leading-none" aria-hidden="true">
            MK
          </span>
          <span
            className="loading-progress-track relative block h-0.5 w-28 overflow-hidden bg-white/15"
            aria-hidden="true">
            <span
              className="loading-progress-fill absolute inset-y-0 left-0"
              style={initial ? { transform: `scaleX(${progress / 100})` } : undefined}
            />
          </span>
        </div>
        <span
          className="loading-progress-readout absolute bottom-6 right-5 font-mono text-xs tabular-nums text-white/55 md:right-8 lg:right-12"
          aria-hidden="true">
          {String(progress).padStart(3, '0')}
        </span>
      </div>
    </div>
  );
};
