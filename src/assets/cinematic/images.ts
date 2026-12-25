type CinematicAssetRole =
  'hero-portrait' | 'footer-portrait' | 'grain' | 'findafew-card' | 'reel-project' | 'findafew-loader';

export interface CinematicImageAsset {
  /** The file to load: the AVIF where the browser decodes AVIF, otherwise the fallback. */
  readonly src: string;
  /** The prototype's dimensions, which the layout's aspect ratios use; the files may be smaller. */
  readonly width: number;
  readonly height: number;
  readonly role: CinematicAssetRole;
  readonly loading: 'eager' | 'lazy';
}

// A 1×1 AVIF. If the browser decodes it, the film loads the AVIF files.
const AVIF_PROBE =
  'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAQAAAAEAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAKW1kYXQSAAoIGAAGiAhoNCAyExlHh4Yhh5555oAAAJBAyRxhQr4=';
let avif = false;
let settled: Promise<void> | undefined;

/** Decide once whether the film's pictures load as AVIF; call before the film first renders. */
export const settleImageFormat = (): Promise<void> =>
  (settled ??= new Promise<void>((resolve) => {
    const probe = new Image();
    probe.src = AVIF_PROBE;
    probe.decode().then(
      () => {
        avif = true;
        resolve();
      },
      () => resolve()
    );
  }));

interface PictureFiles extends Omit<CinematicImageAsset, 'src'> {
  readonly avif?: string;
  readonly fallback: string;
}
const picture = ({ avif: avifSrc, fallback, ...asset }: PictureFiles): CinematicImageAsset => ({
  ...asset,
  get src() {
    return avifSrc && avif ? avifSrc : fallback;
  }
});
const reel = (avifSrc: string, fallback: string, width: number, height: number) =>
  picture({ avif: avifSrc, fallback, width, height, role: 'reel-project', loading: 'lazy' });
const card = (avifSrc: string, fallback: string, width: number) =>
  picture({ avif: avifSrc, fallback, width, height: 306, role: 'findafew-card', loading: 'lazy' });

// Import this module only from the lazy cinematic entry. Dimensions mirror the prototype's.
export const cinematicImages = {
  heroPortrait: picture({
    avif: new URL('./images/portrait.avif', import.meta.url).href,
    fallback: new URL('./images/portrait.webp', import.meta.url).href,
    width: 1344,
    height: 896,
    role: 'hero-portrait',
    loading: 'eager'
  }),
  // The figure cut from the hero photo, laid exactly over it, so the wall behind can darken while he stays lit.
  heroFigure: picture({
    avif: new URL('./images/hero-figure.avif', import.meta.url).href,
    fallback: new URL('./images/hero-figure.webp', import.meta.url).href,
    width: 363,
    height: 644,
    role: 'hero-portrait',
    loading: 'eager'
  }),
  footerPortrait: picture({
    fallback: new URL('./images/me-cut.webp', import.meta.url).href,
    width: 832,
    height: 900,
    role: 'footer-portrait',
    loading: 'lazy'
  }),
  grain: picture({
    fallback: new URL('./images/grain.webp', import.meta.url).href,
    width: 256,
    height: 256,
    role: 'grain',
    loading: 'eager'
  }),
  findafewLoader: picture({
    avif: new URL('./images/ff/findafew.avif', import.meta.url).href,
    fallback: new URL('./images/ff/findafew.webp', import.meta.url).href,
    width: 1440,
    height: 810,
    role: 'findafew-loader',
    loading: 'lazy'
  }),
  findafewCards: [
    card(
      new URL('./images/ff-card1.avif', import.meta.url).href,
      new URL('./images/ff-card1.webp', import.meta.url).href,
      834
    ),
    card(
      new URL('./images/ff-card1-c.avif', import.meta.url).href,
      new URL('./images/ff-card1-c.webp', import.meta.url).href,
      834
    ),
    card(
      new URL('./images/ff-card2.avif', import.meta.url).href,
      new URL('./images/ff-card2.webp', import.meta.url).href,
      590
    ),
    card(
      new URL('./images/ff-card2-c.avif', import.meta.url).href,
      new URL('./images/ff-card2-c.webp', import.meta.url).href,
      590
    )
  ],
  // What the product shows round the two photos, cut from its own screens: the rest of each photo, blurred behind the
  // plan's words, the tops of the next three plans, and four of its people side by side.
  findafewBodies: [
    new URL('./images/ff-body1.webp', import.meta.url).href,
    new URL('./images/ff-body2.webp', import.meta.url).href
  ],
  findafewNext: [
    new URL('./images/ff-next1.webp', import.meta.url).href,
    new URL('./images/ff-next2.webp', import.meta.url).href,
    new URL('./images/ff-next3.webp', import.meta.url).href
  ],
  findafewFaces: new URL('./images/ff-faces.webp', import.meta.url).href,
  reel: [
    reel(
      new URL('./images/uevent-app.avif', import.meta.url).href,
      new URL('./images/uevent-app.webp', import.meta.url).href,
      960,
      565
    ),
    reel(
      new URL('./images/c-uevent.avif', import.meta.url).href,
      new URL('./images/c-uevent.webp', import.meta.url).href,
      960,
      565
    ),
    reel(
      new URL('./images/webster-app.avif', import.meta.url).href,
      new URL('./images/webster-app.webp', import.meta.url).href,
      960,
      511
    ),
    reel(
      new URL('./images/c-webster.avif', import.meta.url).href,
      new URL('./images/c-webster.webp', import.meta.url).href,
      960,
      511
    ),
    reel(
      new URL('./images/chronos-app.avif', import.meta.url).href,
      new URL('./images/chronos-app.webp', import.meta.url).href,
      960,
      566
    ),
    reel(
      new URL('./images/c-chronos.avif', import.meta.url).href,
      new URL('./images/c-chronos.webp', import.meta.url).href,
      960,
      566
    ),
    reel(
      new URL('./images/usof-app.avif', import.meta.url).href,
      new URL('./images/usof-app.webp', import.meta.url).href,
      960,
      665
    ),
    reel(
      new URL('./images/c-usof.avif', import.meta.url).href,
      new URL('./images/c-usof.webp', import.meta.url).href,
      960,
      665
    ),
    reel(
      new URL('./images/citywheels-app.avif', import.meta.url).href,
      new URL('./images/citywheels-app.webp', import.meta.url).href,
      680,
      472
    ),
    reel(
      new URL('./images/c-citywheels.avif', import.meta.url).href,
      new URL('./images/c-citywheels.webp', import.meta.url).href,
      680,
      472
    )
  ]
} as const satisfies Record<string, unknown>;
