/** Where each section stands, in the film's own time. */
export const chapterTime = { top: 0, work: 8.91, process: 2.55, skills: 14.8, contact: 16.9 } as const;
export type Chapter = keyof typeof chapterTime;

/** Where the build's layers stand, and each of them can be played. */
export const LAYERS_T = 3.25;
