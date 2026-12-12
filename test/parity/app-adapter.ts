export type AppState = {
  ready: boolean;
  projectReady: boolean;
  mediaReady: boolean;
  activeRow: number;
  hoveredBand: number;
  [diagnostic: string]: unknown;
};

type AppAdapter = {
  home: {
    render(time: number): void;
    release(): void;
    goRow(index: number): void;
  };
  project: {
    draw(screens: number, now: number): void;
    toClient(x: number, y: number): [number, number];
  };
  getState(): AppState;
};

declare global {
  interface Window {
    __cinematicTest?: AppAdapter;
    __cinematicGrainRandom?: () => number;
  }
}
