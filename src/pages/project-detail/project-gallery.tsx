import './gallery.css';

import { Maximize2 } from 'lucide-react';
import { useContext, useRef, useState } from 'react';

import { developPrint } from '@/components/motion/develop-print';
import { RollText } from '@/components/motion/roll-text';
import { StepTitle } from '@/components/motion/step-title';
import { getResponsiveImageSrcSet } from '@/data/project-summaries';
import type { GalleryItem } from '@/data/projects';
import { MotionContext } from '@/experience/experience-context';

import { GalleryDialog } from './gallery-dialog';
import { galleryTitle, isDiagram } from './gallery-items';
import { useProjectViewer } from './use-project-viewer';
import { useTileFlow } from './use-tile-flow';

/** The sheets lie at different depths, so they move past each other as the pointer goes by. */
const DEPTHS = [5, 11, 3, 8, 13, 4, 9, 6, 12, 2, 7, 10] as const;
const filters = ['All', 'Screens', 'Diagrams'] as const;

export function ProjectGallery({ gallery }: { gallery: GalleryItem[] }) {
  const { show, dialog } = useProjectViewer(gallery);
  const motion = useContext(MotionContext);
  const grid = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<(typeof filters)[number]>('All');
  const beforeChange = useTileFlow(grid, filter);
  const diagrams = gallery.filter(isDiagram);
  const screenshots = gallery.filter((item) => !isDiagram(item));

  return (
    <section id="gallery" aria-labelledby="gallery-title" className="section-rule pt-24 pb-16 md:pb-24 lg:pt-28">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="gallery-heading">
          <h2 id="gallery-title" className="case-study-primary-type">
            <StepTitle text={galleryTitle(gallery)} />
          </h2>
          {diagrams.length > 0 && screenshots.length > 0 ? (
            <div className="gallery-filters" data-links role="group" aria-label="Filter gallery">
              {filters.map((name, i) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={filter === name}
                  onClick={() => {
                    if (name === filter) return;
                    beforeChange();
                    setFilter(name);
                  }}>
                  <RollText text={name} hover /> <sup>{[gallery, screenshots, diagrams][i].length}</sup>
                </button>
              ))}
            </div>
          ) : (
            <span className="gallery-total">{gallery.length} images</span>
          )}
        </div>
        <div ref={grid} className="gallery-grid">
          {gallery.map((item, i) => (
            <button
              className="gallery-tile"
              data-cursor="View"
              key={item.image}
              type="button"
              hidden={filter !== 'All' && isDiagram(item) !== (filter === 'Diagrams')}
              aria-haspopup="dialog"
              aria-label={`Open ${item.title} full size`}
              onClick={() => show(item, filter)}>
              <span
                className="gallery-print"
                data-glass="shape"
                data-diagram={isDiagram(item)}
                data-depth={DEPTHS[i % DEPTHS.length]}>
                <img
                  ref={motion && !isDiagram(item) ? developPrint : undefined}
                  src={item.image}
                  srcSet={getResponsiveImageSrcSet(item.image)}
                  sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, 50vw"
                  loading="lazy"
                  decoding="async"
                  alt=""
                  onError={(event) => {
                    event.currentTarget.hidden = true;
                  }}
                />
                <span className="gallery-unavailable">This one didn&apos;t load</span>
              </span>
              <span className="gallery-expand" aria-hidden="true">
                <Maximize2 size={16} />
              </span>
            </button>
          ))}
        </div>
      </div>
      {dialog && <GalleryDialog {...dialog} />}
    </section>
  );
}
