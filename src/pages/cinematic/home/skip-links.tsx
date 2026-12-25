import type { Chapter } from './chapters';

/** Out of sight until focused; each jumps to its section and puts focus inside it. */
export const SkipLinks = ({ onSkip }: { readonly onSkip: (chapter: Chapter) => void }) => (
  <nav className="cin-skip" aria-label="Skip links">
    <button type="button" onClick={() => onSkip('work')}>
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
