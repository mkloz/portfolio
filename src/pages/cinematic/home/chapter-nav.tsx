import './chapter-nav.css';

import { type Ref, useImperativeHandle, useRef } from 'react';

import { ExperienceSwitch } from '@/experience/experience-switch';

import type { Chapter } from './chapters';

const chapters = [
  ['top', 'Intro', 0],
  ['process', 'The build', 0.85],
  ['work', 'Projects', 8.71],
  ['skills', 'Skills', 12.85],
  ['contact', 'Contact', 16.15]
] as const;

export interface ChapterNavHandle {
  paint(outerTime: number): void;
}

export function ChapterNav({
  onJump,
  ref
}: {
  onJump: (chapter: Chapter, keyboard: boolean) => void;
  ref: Ref<ChapterNavHandle>;
}) {
  const linksRef = useRef<(HTMLButtonElement | null)[]>([]);
  const activeRef = useRef(-1);
  useImperativeHandle(
    ref,
    () => ({
      paint(outerTime) {
        let index = 0;
        for (let i = 1; i < chapters.length && outerTime >= chapters[i][2]; i++) index = i;
        if (activeRef.current === index) return;
        linksRef.current[activeRef.current]?.removeAttribute('aria-current');
        linksRef.current[index]?.setAttribute('aria-current', 'location');
        activeRef.current = index;
      }
    }),
    []
  );
  return (
    <nav className="cin-chapters" aria-label="Portfolio chapters" data-cursor="">
      {chapters.map(([key, label], index) => (
        <button
          type="button"
          key={key}
          className="cin-chapter"
          ref={(node) => {
            linksRef.current[index] = node;
          }}
          onClick={(event) => onJump(key, event.detail === 0)}>
          <span>{label}</span>
        </button>
      ))}
      <ExperienceSwitch className="cin-chapter-switch" />
    </nav>
  );
}
