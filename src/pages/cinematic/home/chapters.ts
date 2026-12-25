import { homeExternalTime } from '@/lib/cinematic/timeline';

import { reelTimeAt } from './reel/detent';

export const chapterTime = { top: 0, process: 1.6, work: 9.2, skills: 15.3, contact: 17.35 } as const;
export type Chapter = keyof typeof chapterTime;

/** The outer time at which a project's row stands in the middle of the reel. */
export const reelRowTime = (row: number) => homeExternalTime(reelTimeAt(row));
