import type { CSSProperties, MouseEvent, Ref } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { ProjectArrow } from '@/components/icons/project-arrow';
import { RollText } from '@/components/motion/roll-text';
import { FEATURED_PROJECT } from '@/data/cinematic/featured-project';
import { githubBase, projectRows, projectSlugs } from '@/data/cinematic/home-reel';

import { REEL_IMAGE_WIDTH } from './geometry';

const FEATURED = FEATURED_PROJECT.reelRow;
/** A picture's width in the window at most. */
const PICTURE_SIZES = `${Math.round((REEL_IMAGE_WIDTH / 1440) * 100)}vw`;
/** The same pictures at a size that stays sharp in the middle of a wide window. */
const SHARPER: Partial<Record<string, string>> = {
  uevent: '/project-media/uevent/uevent-dark.webp 960w',
  webster: '/project-media/webster/webster-dark.webp 960w',
  chronos: '/project-media/chronos/chronos-dark.webp 960w',
  usof: '/project-media/usof/usof-dark.webp 960w'
};

const plain = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

function Github() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"
      />
    </svg>
  );
}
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

/** A project on the reel: its picture, but for the first one, which is the finished build itself, and its words. */
export function ReelRow({ index, menuOpen, onMenu, onPress, onOpen, title, link }: ReelRowProps) {
  const row = projectRows[index];
  const [name, years, description, , shift, repositories, site] = row;
  const slug = projectSlugs[index];
  const featured = index === FEATURED;
  const open = featured ? 'Open the full project' : 'View project';
  const [grey, colour] = featured ? [] : cinematicImages.reel.slice((index - 1) * 2, index * 2);

  return (
    <div data-row>
      {grey && colour && (
        <div
          className="wimg"
          style={{ '--shift': `${shift}px` } as CSSProperties}
          onClick={(event) => {
            if (plain(event)) onPress(index);
          }}
          data-testid={`cinematic-reel-image-${index}`}>
          {/* The picture, and two blurred copies for when it is far from the middle. */}
          {[0, 1, 2].map((level) => (
            <div className={`reel-layer reel-layer-${level}`} key={level}>
              <img src={grey.src} alt={level === 0 ? `${name} screen` : ''} />
              <img
                className="c"
                src={colour.src}
                srcSet={level === 0 && SHARPER[slug] ? `${colour.src} 720w, ${SHARPER[slug]}` : undefined}
                sizes={PICTURE_SIZES}
                alt=""
                fetchPriority="low"
              />
            </div>
          ))}
          <div className="reel-dim" />
        </div>
      )}
      <div
        className="wt"
        onClick={(event) => {
          if (!plain(event) || !(event.target instanceof Element) || event.target.closest('a,button,.wmenu')) return;
          onPress(index);
        }}
        onPointerEnter={(event) => {
          if (featured) event.currentTarget.classList.add('chov');
        }}
        onPointerLeave={(event) => event.currentTarget.classList.remove('chov')}>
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
            aria-label={`${open}, ${name}`}
            onClick={(event) => {
              if (!plain(event)) return;
              event.preventDefault();
              onOpen(slug, index);
            }}>
            <RollText text={open} hover />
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
              <Github />
              <span className="wtip">{repositories.length ? 'Source code' : 'Private repository'}</span>
            </button>
            {repositories.length > 0 && (
              <div
                id={`reel-source-${index}`}
                className={`wmenu${menuOpen ? ' open' : ''}`}
                ref={(node) => {
                  if (node) node.inert = !menuOpen;
                }}>
                {repositories.map((repository) => {
                  const label = repository.endsWith('frontend') ? 'Frontend repository' : 'Backend repository';
                  return (
                    <a
                      href={githubBase + repository}
                      target="_blank"
                      rel="noopener noreferrer"
                      key={repository}
                      aria-label={label}>
                      <Github />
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
