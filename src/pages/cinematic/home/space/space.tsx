import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

import { createSpaceHost, type SpaceHost } from '@/components/space/host';
import type { Pile } from '@/components/space/pile';
import { printWords } from '@/components/space/print-words';
import { reelHeading } from '@/data/cinematic/home-copy';
import type { FrameDemand } from '@/lib/cinematic/scheduler';
import { beatAt } from '@/lib/cinematic/score';
import type { HomeFrame } from '@/lib/cinematic/types';

import { NAME_CELLS, printNames } from '../process/key-names';
import { printTables } from '../process/table-headers';
import { FINDAFEW_PICTURES } from './around';

export interface SpaceHandle {
  /** Draws what the sections put on the pile in this frame, in the dust they all stand in. The dust goes by with the
   * scroll, and with the reel by as much as that is ahead of it. */
  paint(frame: HomeFrame, ahead: number): FrameDemand;
  /** Asks for the pictures round the app, which otherwise come once the build is on its way. */
  fetch(): void;
}

interface SpaceProps {
  readonly pile: Pile;
  readonly invalidate: () => void;
}

/** The pictures round the app come once the build is on its way. */
const PICTURES_FROM = beatAt('drop');
/** The blocks are there from the one to the other, or come before long. */
const BLOCKS = [beatAt('read'), beatAt('turns')] as const;

export const Space = forwardRef<SpaceHandle, SpaceProps>(function Space({ pile, invalidate }, ref) {
  const element = useRef<HTMLDivElement>(null);
  const host = useRef<SpaceHost | null>(null);
  const asked = useRef(false);
  const [missing, setMissing] = useState(false);
  // The build is drawn here and nowhere else: without it the simple version takes the film's place (experience-gate.tsx).
  if (missing) throw new Error('The film needs WebGL 2.');

  useEffect(() => {
    if (!element.current) return;
    const made = createSpaceHost({
      element: element.current,
      pile,
      prints: () => ({ tables: printTables(), names: [printNames(), NAME_CELLS], words: printWords(reelHeading[1]) }),
      invalidate,
      onMissing: () => setMissing(true)
    });
    host.current = made;
    asked.current = false;
    return () => {
      made.dispose();
      host.current = null;
    };
  }, [invalidate, pile]);

  useImperativeHandle(ref, () => {
    const fetch = () => {
      if (asked.current || !host.current) return;
      asked.current = true;
      host.current.load(FINDAFEW_PICTURES.map((name) => `/project-media/findafew/${name}-480.webp`));
    };
    return {
      fetch,
      paint({ scrollUnits, ...view }, ahead) {
        if (scrollUnits >= PICTURES_FROM) fetch();
        const soon = scrollUnits >= BLOCKS[0] && scrollUnits < BLOCKS[1];
        return host.current?.paint({ ...view, scrolled: scrollUnits + ahead, shown: 1, soon });
      }
    };
  }, []);

  return <div ref={element} className="contents" aria-hidden="true" />;
});
