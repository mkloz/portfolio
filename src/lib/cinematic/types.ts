export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
}

/** A cached stage border box in client pixels. */
export interface StageClientRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface StageGeometry {
  readonly viewport: Viewport;
  readonly baseWidth: number;
  readonly baseHeight: number;
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
  /** Stage units free on each side of the stage where the window is wider than it, up to a limit. */
  readonly bleed: number;
  /** How much larger than its base size the build is drawn, to use that room. */
  readonly grow: number;
  readonly transform: string;
  readonly clientRect: StageClientRect;
}

export interface FrameTiming {
  /** Monotonic milliseconds on the same clock as animation deadlines. */
  readonly now: number;
  /** Seconds since this participant last drew, clamped to 50 ms. */
  readonly dt: number;
  readonly reducedMotion: boolean;
}

export interface HomeFrame<HandOff> extends FrameTiming {
  readonly targetUnits: number;
  readonly scrollUnits: number;
  /** Outer scene time. Focus holds and reduced-motion keys use this clock. */
  readonly T: number;
  /** Warped time. Most home keyframes use this clock. */
  readonly t: number;
  readonly geometry: StageGeometry;
  readonly pointer: {
    readonly stage: Point;
    readonly normalized: Point;
    readonly smoothed: Point;
    readonly on: boolean;
  };
  readonly handOff: HandOff | null;
  /** The loader still covers the film: intros that play in time wait for it to land. */
  readonly covered?: boolean;
}

export interface ProjectFrame extends FrameTiming {
  readonly progress: number;
  readonly screens: number;
  readonly direction: -1 | 0 | 1;
  readonly geometry: StageGeometry;
  readonly pointer: {
    readonly stage: Point | null;
    readonly smoothed: Point;
  };
  readonly intro: number;
}
