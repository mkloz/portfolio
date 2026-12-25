import './paper.css';

import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';

import { footer, hero } from '@/data/cinematic/home-copy';
import { skillGroups, skillProjects } from '@/data/cinematic/home-skills';
import { cv } from '@/data/cv';
import { getProjectSummaryBySlug } from '@/data/project-summaries';
import { findSecret } from '@/lib/secrets';

const SITE = 'mkloz.com';
/** The browser offers it as the name of the file. */
const TITLE = `${hero.name} CV`;

const shortened = (href: string) => href.replace(/^https:\/\/(www\.)?/, '');
const contacts = [
  [footer.email, `mailto:${footer.email}`],
  [footer.phone, footer.phoneHref],
  [SITE, `https://${SITE}`],
  ...footer.elsewhere.slice(0, 2).map(([, href]) => [shortened(href), href])
];

/** The portfolio as a CV, on one sheet. It is on the page only while the browser prints it, in place of the rest. */
export function Paper() {
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    let title = '';
    const onPrint = () => {
      title = document.title;
      document.title = TITLE;
      // The browser prints the page as it is when the handler returns, so the sheet cannot wait for the next render.
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync
      flushSync(() => setPrinting(true));
    };
    const onPrinted = () => {
      if (title) document.title = title;
      setPrinting(false);
      findSecret('paper');
    };
    window.addEventListener('beforeprint', onPrint);
    window.addEventListener('afterprint', onPrinted);
    return () => {
      window.removeEventListener('beforeprint', onPrint);
      window.removeEventListener('afterprint', onPrinted);
    };
  }, []);

  if (!printing) return null;
  const [role, place] = hero.role.split(/\s+\/\s+/);
  return createPortal(
    <div className="paper">
      <header>
        <h1>{hero.name}</h1>
        <p>
          <b>{role}</b> · {place}
        </p>
        <ul>
          {contacts.map(([label, href]) => (
            <li key={href}>
              <a href={href}>{label}</a>
            </li>
          ))}
        </ul>
      </header>

      <h2>Summary</h2>
      <p>{cv.summary}</p>

      <h2>Skills</h2>
      <dl>
        {skillGroups.map(([group, names]) => (
          <div key={group}>
            <dt>{group}:</dt> <dd>{names.join(', ')}</dd>
          </div>
        ))}
      </dl>

      <h2>Projects</h2>
      {cv.projects.map(({ slug, points }) => {
        const project = getProjectSummaryBySlug(slug);
        const website = skillProjects[slug][1];
        return (
          project && (
            <article key={slug}>
              <div className="paper-row">
                <h3>{project.title}</h3>
                <span>
                  {project.kind}, {project.yearRange ?? project.year}
                </span>
                <a href={website}>{shortened(website)}</a>
              </div>
              <ul>
                {points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
                <li>Technologies: {project.technologies.join(', ')}.</li>
              </ul>
            </article>
          )
        );
      })}

      <h2>Education</h2>
      <div className="paper-row">
        <h3>{cv.education.school}</h3>
        <span>{cv.education.degree}</span>
        <span>
          {cv.education.place}, {cv.education.dates}
        </span>
      </div>
    </div>,
    document.body
  );
}
