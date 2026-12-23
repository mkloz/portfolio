import { useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import type { GalleryItem } from '@/data/projects';

import { imageKey, isDiagram } from './gallery-items';

export function useProjectViewer(gallery: GalleryItem[]) {
  const navigate = useNavigate();
  const { search, state, hash } = useLocation();
  const source = useRef<HTMLElement | null>(null);
  const query = new URLSearchParams(search);
  const key = query.get('image');
  const filter = query.get('set');
  const items =
    filter === 'Diagrams'
      ? gallery.filter(isDiagram)
      : filter === 'Screens'
        ? gallery.filter((item) => !isDiagram(item))
        : gallery;
  const index = items.findIndex((item) => imageKey(item) === key);

  function show(item: GalleryItem, set = 'All', replace = false) {
    if (!replace) source.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    query.set('image', imageKey(item));
    if (set === 'All') query.delete('set');
    else query.set('set', set);
    void navigate(
      { search: query.toString(), hash },
      {
        replace,
        preventScrollReset: true,
        state: replace ? state : { ...state, fromProjectGallery: true }
      }
    );
  }

  function close() {
    if (state?.fromProjectGallery) {
      void navigate(-1);
      return;
    }
    query.delete('image');
    query.delete('set');
    void navigate({ search: query.toString(), hash }, { replace: true, preventScrollReset: true, state });
  }
  return {
    show,
    dialog:
      index < 0
        ? null
        : {
            gallery: items,
            index,
            source,
            onClose: close,
            onIndexChange: (next: number) => show(items[next], filter ?? 'All', true)
          }
  };
}
