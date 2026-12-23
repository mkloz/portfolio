import { HOME_TIMELINE, homeExternalTime } from '@/lib/cinematic/timeline';

export const chapterTime = { top: 0, process: 1.6, work: 9.2, skills: 15.3, contact: 17.35 } as const;
export type Chapter = keyof typeof chapterTime;

/** The outer time at which a project's row stands in the middle of the reel. */
export const reelRowTime = (row: number) => homeExternalTime(row === 0 ? 8.9 : HOME_TIMELINE.list[row - 1][1] + 0.04);
