import './chapter-nav.css';
import './chapter-layers.css';

import { Fragment, type Ref, useEffect, useImperativeHandle, useRef } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { cornerOpen, footCounts } from '@/components/secrets/switches';
import { layers } from '@/data/cinematic/home-process';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { beatAt } from '@/lib/cinematic/score';
import type { HomeFrame } from '@/lib/cinematic/types';
import { isKeyboardClick } from '@/lib/plain-click';
import { countWords, secretsFor, useFoundSecrets } from '@/lib/secrets';

import type { Chapter } from './chapters';
import { attribute, setInert, style } from './frame-dom';
import type { ProcessHandle } from './process/process';
import type { Layer } from './process/tours';

const chapters = [
  ['top', 'Intro', 0],
  ['work', 'Projects', beatAt('land')],
  ['process', 'The build', beatAt('arrive')],
  ['skills', 'Skills', beatAt('word')],
  ['contact', 'Contact', beatAt('contact')]
] as const;
/** The menu shows the layers while they can be seen. */
const LAYERS_SHOW = [beatAt('arrive'), beatAt('turns')] as const;
/** From the one on top down, as they lie. */
const downward = layers.map(([name], layer) => ({ name, layer: layer as Layer })).reverse();

export interface ChapterNavHandle {
  paint(frame: HomeFrame, playing: ReturnType<ProcessHandle['playing']>): void;
}

interface ChapterNavProps {
  readonly onJump: (chapter: Chapter, keyboard: boolean) => void;
  readonly onPlay: (layer: Layer) => void;
  readonly ref: Ref<ChapterNavHandle>;
}

export function ChapterNav({ onJump, onPlay, ref }: ChapterNavProps) {
  const found = useFoundSecrets();
  const linksRef = useRef<(HTMLButtonElement | null)[]>([]);
  const activeRef = useRef(-1);
  const layersRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const footRef = useRef<HTMLDivElement>(null);
  useEffect(() => () => footCounts.set(false), []);
  useImperativeHandle(
    ref,
    () => ({
      paint({ scrollUnits }, playing) {
        const index = chapters.filter(([, , start]) => scrollUnits >= start).length - 1;
        if (activeRef.current !== index) {
          linksRef.current[activeRef.current]?.removeAttribute('aria-current');
          linksRef.current[index]?.setAttribute('aria-current', 'location');
          activeRef.current = index;
          // The foot of the page has both of these itself.
          const there = chapters[index]?.[0] === 'contact';
          footRef.current?.parentElement?.toggleAttribute('data-at-foot', there);
          if (footRef.current) setInert(footRef.current, there);
          footCounts.set(there);
        }
        const node = layersRef.current;
        if (!node) return;
        const open = scrollUnits >= LAYERS_SHOW[0] && scrollUnits < LAYERS_SHOW[1];
        attribute(node, 'data-open', String(open));
        setInert(node, !open);
        rowsRef.current.forEach((row, i) => {
          if (!row) return;
          const plays = playing?.layer === downward[i].layer;
          attribute(row, 'data-plays', String(plays));
          const mark = row.firstElementChild as HTMLElement;
          style(mark, 'transform', `scaleX(${plays ? playing.played.toFixed(3) : 0})`);
        });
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
            onClick={(event) => onJump(key, isKeyboardClick(event))}>
            <span data-glass="word">{label}</span>
          </button>
          {key === 'process' && (
            <div ref={layersRef} className="cin-layers" data-open="false" role="group" aria-label="Layers of the build">
              {downward.map(({ name, layer }, i) => (
                <button
                  type="button"
                  key={name}
                  className="cin-layer"
                  aria-label={`${name}: play`}
                  ref={(node) => {
                    rowsRef.current[i] = node;
                  }}
                  onClick={() => onPlay(layer)}>
                  <i />
                  <span data-glass="word">{name}</span>
                </button>
              ))}
            </div>
          )}
        </Fragment>
      ))}
      <div className="cin-chapters-foot" ref={footRef}>
        <button type="button" className="cin-chapters-count" onClick={() => cornerOpen.set(true)}>
          <RollText text={countWords(found.length, secretsFor('film', true, found).length)} hover />
        </button>
        <ExperienceSwitch />
      </div>
    </nav>
  );
}
