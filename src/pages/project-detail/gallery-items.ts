import type { GalleryItem } from '@/data/projects';

export const isDiagram = ({ title }: GalleryItem) => /diagram|schema|openapi|readme|stack/i.test(title);
export const galleryTitle = (gallery: GalleryItem[]) =>
  gallery.some(isDiagram) ? 'Screens and diagrams' : 'Screenshots';

export const imageKey = ({ image }: GalleryItem) =>
  image
    .split('/')
    .pop()
    ?.replace(/\.webp$/, '') ?? image;
export type ShowImage = (item: GalleryItem, filter?: string) => void;
