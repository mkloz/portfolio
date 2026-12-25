/** The pattern that comes on round the pointer over the picture of each group of technologies. */
export const SYSTEM_EFFECTS = {
  Frontend: 'grid',
  Backend: 'particles',
  Database: 'decrypt',
  DevOps: 'particles',
  Tools: 'decrypt',
  'Full-Stack': 'grid'
} as const;

export type SystemEffect = (typeof SYSTEM_EFFECTS)[keyof typeof SYSTEM_EFFECTS];
