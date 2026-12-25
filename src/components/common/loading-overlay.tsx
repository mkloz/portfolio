import './loading-overlay.css';

import { useEffect, useEffectEvent } from 'react';

/** Where the picture starts to close, in ms: the start of the intro's way out. */
const WAY_OUT = 1285;

/** A tap or a click in a hurry goes straight to the way out, so the shutters still part as they should. */
const hurry = (intro: HTMLElement) => {
  for (const animation of intro.getAnimations({ subtree: true })) {
    if (Number(animation.currentTime) < WAY_OUT) animation.currentTime = WAY_OUT;
  }
};

export const LoadingOverlay = ({ onComplete }: { onComplete?: () => void }) => {
  const intro = !!onComplete;
  const finish = useEffectEvent(() => onComplete?.());

  useEffect(() => {
    if (!intro) return;
    // Escape also skips the intro. Never leave the page locked if an animation is cancelled.
    const timer = window.setTimeout(finish, 2400);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const skip = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish();
    };
    motion.addEventListener('change', finish);
    window.addEventListener('keydown', skip);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener('change', finish);
      window.removeEventListener('keydown', skip);
    };
  }, [intro]);

  return (
    <div
      role="status"
      aria-label="Loading portfolio"
      className="classic-loader"
      data-intro={intro}
      onPointerDown={(event) => {
        if (intro) hurry(event.currentTarget);
      }}
      onAnimationEnd={(event) => {
        if (event.animationName === 'classic-shutter') onComplete?.();
      }}>
      <div aria-hidden="true" className="classic-signature">
        <div className="classic-monogram">
          <svg className="classic-initial" viewBox="0 0 78 100" fill="currentColor">
            <path d="M0 100V0H30L39 59 48 0H78V100H59V31L48 100H30L19 31V100Z" />
          </svg>
          {intro && (
            <div className="classic-aperture">
              <img
                src="/editorial/portrait-signal.webp"
                alt=""
                width="600"
                height="480"
                fetchPriority="high"
                onError={(event) => event.currentTarget.parentElement?.setAttribute('hidden', '')}
              />
            </div>
          )}
          <svg className="classic-initial" viewBox="0 0 60 100" fill="currentColor">
            <path d="M0 0H21V42L36 0H59L40 46 60 100H36L21 53V100H0Z" />
          </svg>
        </div>
        {intro && (
          <div className="classic-meter">
            <span />
          </div>
        )}
      </div>
    </div>
  );
};
