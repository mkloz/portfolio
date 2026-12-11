export const cinematicFontFamilies = {
  display: 'Cinematic Anton',
  mark: 'Cinematic Archivo Black',
  text: 'Cinematic DM Sans',
  code: 'Cinematic JetBrains Mono',
  reel: 'Cinematic Newsreader'
} as const;

/** Optional hint URLs for above-the-fold display faces. Attach only after cinematic selection. */
export const cinematicFontPreloads = [
  new URL('./fonts/1Ptgg87LROyAm3Kz-C8.woff2', import.meta.url).href,
  new URL('./fonts/HTxqL289NzCGg4MzN6KJ7eW6CYyF_g.woff2', import.meta.url).href
] as const;
