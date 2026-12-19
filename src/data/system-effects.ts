export type SystemEffectVariant = 'grid' | 'particles' | 'decrypt';

export const SYSTEM_EFFECT_META = {
  Frontend: {
    effect: 'grid',
    color: '#f2f2f2',
    canvasTint: [0.95, 0.95, 0.95] as [number, number, number]
  },
  Backend: {
    effect: 'particles',
    color: '#f2f2f2',
    canvasTint: [0.95, 0.95, 0.95] as [number, number, number]
  },
  Database: {
    effect: 'decrypt',
    color: '#f2f2f2',
    canvasTint: [0.95, 0.95, 0.95] as [number, number, number]
  },
  DevOps: {
    effect: 'particles',
    color: '#f2f2f2',
    canvasTint: [0.95, 0.95, 0.95] as [number, number, number]
  },
  Tools: {
    effect: 'decrypt',
    color: '#f2f2f2',
    canvasTint: [0.95, 0.95, 0.95] as [number, number, number]
  },
  'Full-Stack': {
    effect: 'grid',
    color: '#f2f2f2',
    canvasTint: [0.95, 0.95, 0.95] as [number, number, number]
  }
} as const satisfies Record<
  string,
  { effect: SystemEffectVariant; color: string; canvasTint: [number, number, number] }
>;
