import './gallery.css';

import { Maximize2 } from 'lucide-react';
import { useState } from 'react';

import { StepTitle } from '@/components/motion/step-title';
import { getResponsiveImageSrcSet } from '@/data/project-summaries';
import type { GalleryItem } from '@/data/projects';

import { galleryTitle, isDiagram, type ShowImage } from './gallery-items';

const filters = ['All', 'Screens', 'Diagrams'] as const;

export function ProjectGallery({ gallery, show }: { gallery: GalleryItem[]; show: ShowImage }) {
  const [filter, setFilter] = useState<(typeof filters)[number]>('All');
  const diagrams = gallery.filter(isDiagram);
  const screenshots = gallery.filter((item) => !isDiagram(item));
  const items = filter === 'All' ? gallery : filter === 'Screens' ? screenshots : diagrams;

  return (
    <section id="gallery" aria-labelledby="gallery-title" className="section-rule pt-24 pb-16 md:pb-24 lg:pt-28">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="gallery-heading">
          <h2 id="gallery-title" className="case-study-primary-type">
            <StepTitle text={galleryTitle(gallery)} />
          </h2>
          {diagrams.length > 0 && screenshots.length > 0 ? (
            <div className="gallery-filters" role="group" aria-label="Filter gallery">
              {filters.map((name, i) => (
                <button type="button" key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>
                  {name} <sup>{[gallery, screenshots, diagrams][i].length}</sup>
                </button>
              ))}
            </div>
          ) : (
            <span className="gallery-total">{items.length} images</span>
          )}
        </div>
        <div className="gallery-grid">
          {items.map((item) => (
            <button
              className="gallery-tile"
              data-cursor="View"
              key={item.image}
              type="button"
              aria-haspopup="dialog"
              aria-label={`Open ${item.title} full size`}
              onClick={() => show(item, filter)}>
              <span className="gallery-print" data-diagram={isDiagram(item)}>
                <img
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
                <span className="gallery-unavailable">Preview unavailable</span>
              </span>
              <span className="gallery-expand" aria-hidden="true">
                <Maximize2 size={16} />
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
