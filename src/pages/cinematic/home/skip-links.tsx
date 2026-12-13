import { forwardRef } from 'react';

export type SkipTarget = 'projects' | 'skills' | 'contact';

/** Out of sight until focused; each jumps to its section and puts focus inside it. */
export const SkipLinks = forwardRef<HTMLElement, { onSkip: (target: SkipTarget) => void }>(function SkipLinks(
  { onSkip },
  ref
) {
  return (
    <nav ref={ref} className="cin-skip" aria-label="Skip links">
      <button type="button" onClick={() => onSkip('projects')}>
        Skip to the projects
      </button>
      <button type="button" onClick={() => onSkip('skills')}>
        Skip to the skills
      </button>
      <button type="button" onClick={() => onSkip('contact')}>
        Skip to contact
      </button>
    </nav>
  );
});
