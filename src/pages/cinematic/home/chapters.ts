export const chapterTime = { top: 0, process: 1.6, work: 9.2, skills: 15.3, contact: 17.35 } as const;
export type Chapter = keyof typeof chapterTime;
