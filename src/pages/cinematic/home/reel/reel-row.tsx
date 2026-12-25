import type { CSSProperties, Ref } from 'react';

import { GithubMark } from '@/components/icons/github-mark';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { RollText } from '@/components/motion/roll-text';
import { githubBase, projectRows } from '@/data/cinematic/home-reel';
import { isPlainClick } from '@/lib/plain-click';

import { pictureFile } from '../pictures/picture-stage';

function Live() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3" />
    </svg>
  );
}

interface ReelRowProps {
  readonly index: number;
  /** Its list of repositories is open. */
  readonly menuOpen: boolean;
  readonly onMenu: (open: boolean) => void;
  /** Its picture or its text was pressed: the reel turns to it, or, in the middle, opens it. */
  readonly onPress: (index: number) => void;
  readonly onOpen: (slug: string, index: number) => void;
  readonly title: Ref<HTMLElement>;
  readonly link: Ref<HTMLAnchorElement>;
}

/** A project in the list: its picture and its words. */
export function ReelRow({ index, menuOpen, onMenu, onPress, onOpen, title, link }: ReelRowProps) {
  const { slug, name, years, picture, description, shift, repositories, site } = projectRows[index];

  return (
    <div data-row>
      {/* The film draws the picture (pictures/); this one takes the pointer, and shows until the film's is there. */}
      <div
        className="wimg"
        data-glass="drawn"
        style={{ '--shift': `${shift}px` } as CSSProperties}
        onClick={(event) => {
          if (isPlainClick(event)) onPress(index);
        }}
        data-testid={`cinematic-reel-image-${index}`}>
        <img src={pictureFile(picture, true)} alt={`${name} screen`} fetchPriority="low" />
      </div>
      <div
        className="wt"
        onClick={(event) => {
          if (!isPlainClick(event) || !(event.target instanceof Element) || event.target.closest('a,button,.wmenu'))
            return;
          onPress(index);
        }}>
        {' '}
        <div className="hd">
          <b ref={title}>{name}</b>
          <em>{years}</em>
        </div>
        <p>
          {description.split(' ').map((word, j) => (
            <span className="wt-word" data-piece={word + ' '} aria-hidden="true" key={j} />
          ))}
          <span className="selection-copy">{description}</span>
        </p>
        <div className="wact">
          <a
            className="wview"
            ref={link}
            href={`/projects/${slug}`}
            aria-label={`View project, ${name}`}
            onClick={(event) => {
              if (!isPlainClick(event)) return;
              event.preventDefault();
              onOpen(slug, index);
            }}>
            <RollText text="View project" hover />
            <ProjectArrow className="size-6" />
          </a>
          <div className="wicons">
            <a className="wib" href={site} target="_blank" rel="noopener noreferrer" aria-label={`${name} live site`}>
              <Live />
              <span className="wtip">Live site</span>
            </a>
            <button
              className="wib"
              type="button"
              aria-label={repositories.length ? `${name} source code` : `${name} source code is private`}
              aria-disabled={!repositories.length || undefined}
              aria-controls={repositories.length ? `reel-source-${index}` : undefined}
              aria-expanded={repositories.length ? menuOpen : undefined}
              onClick={(event) => {
                event.stopPropagation();
                if (repositories.length) onMenu(!menuOpen);
              }}>
              <GithubMark />
              <span className="wtip">{repositories.length ? 'Source code' : 'Private repository'}</span>
            </button>
            {repositories.length > 0 && (
              <div id={`reel-source-${index}`} className={`wmenu${menuOpen ? ' open' : ''}`} inert={!menuOpen}>
                {repositories.map((repository) => {
                  const label = repository.endsWith('frontend') ? 'Frontend repository' : 'Backend repository';
                  return (
                    <a
                      href={githubBase + repository}
                      target="_blank"
                      rel="noopener noreferrer"
                      key={repository}
                      aria-label={label}>
                      <GithubMark />
                      <RollText text={label} hover />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
