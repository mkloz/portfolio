import type { TechnologyGroup } from './technology-groups';

interface TechStackSectionProps {
  /** The project's tools, grouped by the part of the product they serve. */
  technologyGroups: TechnologyGroup[];
}

// Every group at once, as on the home page.
export const TechStackSection = ({ technologyGroups }: TechStackSectionProps) => (
  <section id="tech-stack" className="content-shell px-5 py-16 md:px-8 md:py-28 lg:px-12">
    <h2 className="case-study-supporting-type">Tools</h2>
    <div className="mt-8 border-t border-current/20 md:mt-10">
      {technologyGroups.map((group) => (
        <div key={group.name} className="grid gap-3 border-b border-current/20 py-6 md:grid-cols-12 md:gap-10 md:py-7">
          <h3 className="simple-stage md:col-span-4 lg:col-span-3">{group.name}</h3>
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-base md:col-span-8 md:text-lg lg:col-span-9">
            {group.technologies.map((technology) => (
              <li key={technology}>{technology}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  </section>
);
