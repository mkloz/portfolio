import { forwardRef } from 'react';

import { accessibleSkills } from '@/data/cinematic/home-copy';

import { READING_IDS } from './reading-order';

/** The skills as a plain list for screen readers. */
export const SkillsSummary = forwardRef<HTMLElement>(function SkillsSummary(_, ref) {
  return (
    <section id={READING_IDS.skillList} ref={ref} className="cin-sr" aria-label="Skills">
      <h2>Skills</h2>
      {accessibleSkills.map(({ name, items }) => (
        <div key={name}>
          <h3>{name}</h3>
          <ul>
            {items.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
});
