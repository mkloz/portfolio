import { cinematicImages } from '@/assets/cinematic/images';

import { CARDS } from '../hero/cards-motion';
import { pictureFile } from '../pictures/picture-stage';
import type { LoaderDestination } from './destination';
import { loaderRowPictures } from './destination';

/** Count only cinematic loader assets. An unsuccessful request settles like the reference. */
export function settleLoaderAssets(
  destination: LoaderDestination,
  onProgress: (loaded: number, total: number) => void
): () => void {
  const urls = new Set([
    destination.image.src,
    cinematicImages.heroPortrait.src,
    cinematicImages.grain.src,
    ...loaderRowPictures.map(({ src }) => src),
    // The row opens into these.
    ...(destination.kind === 'hero' ? CARDS.map(({ picture }) => pictureFile(picture, true)) : [])
  ]);
  let active = true;
  let loaded = 0;
  const total = urls.size + 1;
  const images: HTMLImageElement[] = [];
  const one = () => {
    if (active) onProgress(++loaded, total);
  };
  onProgress(0, total);
  urls.forEach((url) => {
    const image = new Image();
    images.push(image);
    image.onload = one;
    image.onerror = one;
    image.src = url;
  });
  void Promise.allSettled([
    document.fonts.load("400 42px 'Cinematic Archivo Black'"),
    document.fonts.load("400 241px 'Cinematic Anton'"),
    document.fonts.load("400 24px 'Cinematic DM Sans'"),
    document.fonts.load("500 14.5px 'Cinematic JetBrains Mono'")
  ]).then(one);
  return () => {
    active = false;
    images.forEach((image) => {
      image.onload = null;
      image.onerror = null;
    });
  };
}
