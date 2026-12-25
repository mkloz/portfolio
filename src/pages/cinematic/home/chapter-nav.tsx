import './chapter-nav.css';

import { Fragment, type Ref, useImperativeHandle, useRef } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { listAsked } from '@/components/secrets/switches';
import { ExperienceSwitch } from '@/experience/experience-switch';
import type { HomeFrame } from '@/lib/cinematic/types';
import { countWords, secretsFor, useFoundSecrets } from '@/lib/secrets';

import { ChapterParts, type ChapterPartsHandle } from './chapter-parts';
import type { Chapter } from './chapters';

const chapters = [
  ['top', 'Intro', 0],
  ['process', 'The build', 0.85],
  ['work', 'Projects', 8.71],
  ['skills', 'Skills', 12.85],
  ['contact', 'Contact', 16.15]
] as const;

export interface ChapterNavHandle {
  /** True while something in it still moves. */
  paint(frame: HomeFrame): boolean;
}

export function ChapterNav({
  onJump,
  onSeek,
  invalidate,
  ref
}: {
  onJump: (chapter: Chapter, keyboard: boolean) => void;
  /** To a point of the build. */
  onSeek: (outerTime: number, smooth: boolean) => void;
  invalidate: () => void;
  ref: Ref<ChapterNavHandle>;
}) {
  const found = useFoundSecrets();
  const linksRef = useRef<(HTMLButtonElement | null)[]>([]);
  const activeRef = useRef(-1);
  const partsRef = useRef<ChapterPartsHandle>(null);
  useImperativeHandle(
    ref,
    () => ({
      paint(frame) {
        const moving = partsRef.current?.paint(frame) ?? false;
        let index = 0;
        for (let i = 1; i < chapters.length && frame.T >= chapters[i][2]; i++) index = i;
        if (activeRef.current === index) return moving;
        linksRef.current[activeRef.current]?.removeAttribute('aria-current');
        linksRef.current[index]?.setAttribute('aria-current', 'location');
        activeRef.current = index;
        return moving;
      }
    }),
    []
  );
  return (
    <nav className="cin-chapters" aria-label="Portfolio chapters" data-cursor="">
      {chapters.map(([key, label], index) => (
        <Fragment key={key}>
          <button
            type="button"
            className="cin-chapter"
            ref={(node) => {
              linksRef.current[index] = node;
            }}
            onClick={(event) => onJump(key, event.detail === 0)}>
            <span data-glass="word">{label}</span>
          </button>
          {key === 'process' && <ChapterParts ref={partsRef} onSeek={onSeek} invalidate={invalidate} />}
        </Fragment>
      ))}
      <button
        type="button"
        className="cin-chapter-switch"
        onClick={() => {
          listAsked.set(true);
          onJump('contact', false);
        }}>
        <RollText text={countWords(found.length, secretsFor('film', true, found).length)} hover />
      </button>
      <ExperienceSwitch className="cin-chapter-switch" />
    </nav>
  );
}
