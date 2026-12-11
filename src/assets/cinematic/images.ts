export type CinematicAssetRole =
  | 'hero-portrait'
  | 'footer-portrait'
  | 'grain'
  | 'findafew-card'
  | 'reel-project'
  | 'findafew-loader';

export interface CinematicImageAsset {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly role: CinematicAssetRole;
  readonly loading: 'eager' | 'lazy';
}

// Import this module only from the lazy cinematic entry. Values mirror prototype intrinsic dimensions.
export const cinematicImages = {
  heroPortrait: {
    src: new URL('./images/portrait.jpg', import.meta.url).href,
    width: 480,
    height: 678,
    role: 'hero-portrait',
    loading: 'eager'
  },
  footerPortrait: {
    src: new URL('./images/me-cut.webp', import.meta.url).href,
    width: 832,
    height: 900,
    role: 'footer-portrait',
    loading: 'lazy'
  },
  grain: {
    src: new URL('./images/grain.png', import.meta.url).href,
    width: 256,
    height: 256,
    role: 'grain',
    loading: 'eager'
  },
  findafewLoader: {
    src: new URL('./images/ff/findafew.webp', import.meta.url).href,
    width: 1440,
    height: 810,
    role: 'findafew-loader',
    loading: 'lazy'
  },
  findafewCards: [
    {
      src: new URL('./images/ff-card1.jpg', import.meta.url).href,
      width: 834,
      height: 306,
      role: 'findafew-card',
      loading: 'lazy'
    },
    {
      src: new URL('./images/ff-card1-c.jpg', import.meta.url).href,
      width: 834,
      height: 306,
      role: 'findafew-card',
      loading: 'lazy'
    },
    {
      src: new URL('./images/ff-card2.jpg', import.meta.url).href,
      width: 590,
      height: 306,
      role: 'findafew-card',
      loading: 'lazy'
    },
    {
      src: new URL('./images/ff-card2-c.jpg', import.meta.url).href,
      width: 590,
      height: 306,
      role: 'findafew-card',
      loading: 'lazy'
    }
  ],
  reel: [
    {
      src: new URL('./images/uevent-app.jpg', import.meta.url).href,
      width: 960,
      height: 565,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/c-uevent.jpg', import.meta.url).href,
      width: 960,
      height: 565,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/webster-app.jpg', import.meta.url).href,
      width: 960,
      height: 511,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/c-webster.jpg', import.meta.url).href,
      width: 960,
      height: 511,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/chronos-app.jpg', import.meta.url).href,
      width: 960,
      height: 566,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/c-chronos.jpg', import.meta.url).href,
      width: 960,
      height: 566,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/usof-app.jpg', import.meta.url).href,
      width: 960,
      height: 665,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/c-usof.jpg', import.meta.url).href,
      width: 960,
      height: 665,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/citywheels-app.jpg', import.meta.url).href,
      width: 680,
      height: 472,
      role: 'reel-project',
      loading: 'lazy'
    },
    {
      src: new URL('./images/c-citywheels.jpg', import.meta.url).href,
      width: 680,
      height: 472,
      role: 'reel-project',
      loading: 'lazy'
    }
  ]
} as const satisfies Record<string, unknown>;
