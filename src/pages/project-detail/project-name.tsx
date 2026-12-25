import { type CSSProperties, type Ref, useEffect, useRef } from 'react';

import { StepTitle } from '@/components/motion/step-title';
import type { Project } from '@/data/projects';
import { learnHint } from '@/lib/hints';
import { reducedMotion } from '@/lib/media';
import { findSecret } from '@/lib/secrets';

import { hasTrick, playName } from './name-tricks';

const HINT = 'Press it';
/** What marks a name that can be pressed, for its style and for the pointer. */
const NAME = { 'data-plays': true, 'data-hint': HINT, 'data-hover': '', 'data-glass': 'caps', 'data-secret': 'names' };

/** The page's heading, as wide as its column. Pressed, it shows what the project does (name-tricks.ts). */
export function ProjectName({ project: { slug, title }, ref }: { project: Project; ref: Ref<HTMLHeadingElement> }) {
  const word = useRef<HTMLSpanElement>(null);
  const plays = hasTrick(slug);

  useEffect(() => {
    const node = word.current;
    if (!node || !plays) return;
    const press = async () => {
      // Not over a selection, over itself, or while the letters are still stepping in.
      const busy = [node, ...node.querySelectorAll('.roll-ch')].some((part) => part.getAnimations().length);
      if (busy || !getSelection()?.isCollapsed || reducedMotion()) return;
      learnHint(HINT);
      node.dataset.playing = '';
      await playName(slug, node);
      delete node.dataset.playing;
      findSecret('names');
    };
    const onPress = () => void press();
    node.addEventListener('click', onPress);
    return () => node.removeEventListener('click', onPress);
  }, [slug, plays]);

  return (
    <h1
      ref={ref}
      tabIndex={-1}
      className="project-hero-type"
      translate="no"
      style={{ '--letters': title.length } as CSSProperties}>
      <span ref={word} className="project-name" {...(plays && NAME)}>
        <StepTitle text={title} split />
      </span>
    </h1>
  );
}
