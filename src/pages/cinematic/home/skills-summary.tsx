import { accessibleSkills } from '@/data/cinematic/home-copy';

import { READING_IDS } from './reading-order';

/** The skills as a plain list for screen readers. */
export const SkillsSummary = () => (
  <section id={READING_IDS.skillList} className="cin-sr" aria-label="Skills">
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
