import type { GalleryItem } from '@/data/projects';

/** By the file: the title is only what the visitor reads. */
export const isDiagram = ({ image }: GalleryItem) => /(diagram|schema|open-api|readme)\.webp$/.test(image);
export const galleryTitle = (gallery: GalleryItem[]) =>
  gallery.some(isDiagram) ? 'Screens and diagrams' : 'Screenshots';

export const imageKey = ({ image }: GalleryItem) =>
  image
    .split('/')
    .pop()
    ?.replace(/\.webp$/, '') ?? image;
export type ShowImage = (item: GalleryItem, filter?: string) => void;
