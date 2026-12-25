import './recordings.css';

import { ArrowUpRight, Play } from 'lucide-react';
import { useContext, useState } from 'react';

import { developPrint } from '@/components/motion/develop-print';
import { RollText } from '@/components/motion/roll-text';
import { StepTitle } from '@/components/motion/step-title';
import { getResponsiveImageSrcSet } from '@/data/project-summaries';
import type { Demo, Project } from '@/data/projects';
import { MotionContext } from '@/experience/experience-context';

import { RecordingPlayer } from './recording-player';

interface ProjectDemoSectionProps {
  project: Project;
  demos: Demo[];
  fallbackPoster: string;
}

// Place the widest capture first, then keep the other screens in descending size.
const deviceOrder = ['desktop', 'laptop', 'tablet', 'mobile'];

export const ProjectDemoSection = ({ project, demos, fallbackPoster }: ProjectDemoSectionProps) => {
  const motion = useContext(MotionContext);
  const [selected, setSelected] = useState<Demo | null>(null);
  const recordings = [...demos].sort((a, b) => deviceOrder.indexOf(a.device) - deviceOrder.indexOf(b.device));
  const single = recordings.length === 1;

  return (
    <section id="demo" aria-labelledby="recordings-title" className="section-rule pt-24 pb-16 md:py-24 lg:py-28">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="recording-heading">
          <h2 id="recordings-title" className="case-study-primary-type">
            <StepTitle text={single ? 'Screen recording' : 'Screen recordings'} />
          </h2>
          {project.website && (
            <a href={project.website} target="_blank" rel="noopener noreferrer" className="recording-live">
              <RollText text={'Open ' + project.title} hover />
              <ArrowUpRight size={17} aria-hidden />
            </a>
          )}
        </div>

        <div className="recording-strip" data-count={recordings.length}>
          {recordings.map((demo) => {
            const src = demo.preview ?? fallbackPoster;
            return (
              <button
                type="button"
                key={demo.device}
                className="recording-preview"
                data-cursor="Play"
                aria-haspopup="dialog"
                onClick={() => setSelected(demo)}>
                <span className="board recording-print">
                  <span className="board-inside" data-glass="shape">
                    <img
                      ref={motion ? developPrint : undefined}
                      src={src}
                      srcSet={getResponsiveImageSrcSet(src)}
                      sizes={
                        single
                          ? '100vw'
                          : demo.device === 'mobile'
                            ? '(max-width: 760px) 25vw, 16vw'
                            : '(max-width: 760px) 100vw, 50vw'
                      }
                      loading="lazy"
                      alt=""
                    />
                  </span>
                </span>
                <span className="recording-caption">
                  <span className="sr-only">Play recording, </span>
                  <span className="recording-play">
                    <Play fill="currentColor" size={14} aria-hidden />
                  </span>
                  <span className="capitalize">{demo.device}</span>{' '}
                  <span className="recording-length">{demo.length}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {selected && (
        <RecordingPlayer
          title={project.title}
          demo={selected}
          demos={recordings}
          fallbackPoster={fallbackPoster}
          onSelect={setSelected}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
};
