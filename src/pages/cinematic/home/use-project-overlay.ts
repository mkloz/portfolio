import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { FEATURED_PROJECT } from '@/data/cinematic/featured-project';
import { clamp } from '@/lib/cinematic/easing';

import type { FindafewPageHandle } from '../project/findafew-page';
import { flyTitle, textBox } from '../project/title-flight';
import { fade, focusWhenReady, shownOpacity } from './dom';
import type { ReelHandle } from './reel/reel';

const OPEN_FLIGHT_MS = 1050;
const CLOSE_FLIGHT_MS = 900;
const OPEN_FADE_MS = 600;
const CLOSE_FADE_MS = 450;

type OverlayMode = 'opening' | 'open' | 'closing';
export interface Overlay {
  readonly mode: OverlayMode;
  /** Opened from the reel: the row's title flies into the page's name. */
  readonly flight: boolean;
}

interface ProjectOverlayOptions {
  /** The open project page's slug from the route, if any. */
  readonly project: string | null;
  readonly page: RefObject<FindafewPageHandle | null>;
  readonly reel: RefObject<ReelHandle | null>;
  readonly reducedMotion: RefObject<boolean>;
  /** Escape waits while the loader plays. */
  readonly loading: boolean;
  /** A page is about to open over the film. */
  readonly onOpening: () => void;
  /** Put the film on the project's row at once, drawn, so the title has somewhere to fly back to. */
  readonly showRow: () => void;
  /** The page has gone and the film can move again. */
  readonly onClosed: () => void;
}

/**
 * The project page over the film. The route decides whether it is open; opening flies the reel row's title into the
 * page's name, closing flies it back, and focus follows whoever is using the keyboard.
 */
export function useProjectOverlay({
  project,
  page,
  reel,
  reducedMotion,
  loading,
  onOpening,
  showRow,
  onClosed
}: ProjectOverlayOptions) {
  const navigate = useNavigate();
  const location = useLocation();
  const [overlay, setOverlay] = useState<Overlay | null>(() => (project ? { mode: 'opening', flight: false } : null));
  const overlayRef = useRef(overlay);
  // First of the layout effects: the close flight redraws the film, which reads this, in the same commit.
  useLayoutEffect(() => {
    overlayRef.current = overlay;
  }, [overlay]);
  const keyboardInput = useRef(false);

  // Opened from the film, closing steps back, so Back and Forward keep their meaning; arrived directly, it replaces.
  const close = useRef(() => {});
  useLayoutEffect(() => {
    close.current = () => {
      const state = location.state as { flight?: boolean } | null;
      if (state?.flight) navigate(-1);
      else navigate('/', { replace: true });
    };
  });

  // Adjusted during render, so the page mounts in the same commit as the route change.
  const [routedProject, setRoutedProject] = useState(project);
  if (project !== routedProject) {
    setRoutedProject(project);
    if (project && (!overlay || overlay.mode === 'closing')) {
      const state = location.state as { flight?: boolean } | null;
      setOverlay({ mode: 'opening', flight: !!state?.flight });
    } else if (!project && overlay && overlay.mode !== 'closing') setOverlay({ ...overlay, mode: 'closing' });
  }

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (overlay && overlay.mode !== 'closing') root.dataset.projectOpen = '';
    else delete root.dataset.projectOpen;
  }, [overlay]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      keyboardInput.current = true;
      if (event.key === 'Escape' && overlayRef.current?.mode === 'open' && !loading) close.current();
    };
    const onPointer = () => {
      keyboardInput.current = false;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [loading]);

  // The flights run on each change of mode, and read the rest as it stands then.
  const mode = overlay?.mode;
  const flies = useEffectEvent(() => overlay?.flight ?? false);
  const opening = useEffectEvent(() => onOpening());
  const toRow = useEffectEvent(() => showRow());
  const closed = useEffectEvent(() => onClosed());

  useLayoutEffect(() => {
    if (!mode || mode === 'open') return;
    const pageRoot = page.current?.root();
    const title = page.current?.title();
    const reelTitle = reel.current?.title(FEATURED_PROJECT.reelRow) ?? null;
    if (!pageRoot) return;
    const keyboard = keyboardInput.current;
    const reduced = reducedMotion.current;
    let cancel = () => {};

    if (mode === 'opening') {
      const opened = () => {
        setOverlay({ mode: 'open', flight: false });
        requestAnimationFrame(() => page.current?.focusBack(keyboard));
      };
      opening();
      const source = reelTitle ? textBox(reelTitle) : null;
      const onScreen =
        !!source &&
        !!reelTitle &&
        source.width > 4 &&
        source.top + source.height > 0 &&
        source.top < innerHeight &&
        shownOpacity(reelTitle) > 0.5;
      if (reduced || !flies()) {
        pageRoot.style.opacity = '1';
        opened();
      } else if (!onScreen || !source || !title || !reelTitle) {
        page.current?.startIntro(performance.now());
        pageRoot.style.opacity = '0';
        cancel = fade(pageRoot, 0, 1, OPEN_FADE_MS, opened);
      } else {
        const fromColor = getComputedStyle(reelTitle).color;
        pageRoot.style.opacity = '0';
        title.name.style.visibility = 'hidden';
        reelTitle.style.visibility = 'hidden';
        page.current?.startIntro(performance.now() + OPEN_FLIGHT_MS * 0.42);
        cancel = flyTitle(
          title.name,
          title.glyphs,
          source,
          textBox(title.glyphs),
          OPEN_FLIGHT_MS,
          ({ progress, clone, square }) => {
            pageRoot.style.opacity = String(clamp((progress - 0.12) / 0.5));
            clone.style.color = progress < 0.5 ? fromColor : '#fff';
            if (square) square.style.opacity = String(clamp((progress - 0.6) / 0.4));
          },
          (clone) => {
            title.name.style.visibility = '';
            reelTitle.style.visibility = '';
            clone.remove();
            opened();
          }
        );
      }
      return () => cancel();
    }

    // Closing: the name flies back only while it is still on screen at the top of the page.
    const nameShown = !!title && (page.current?.screens() ?? 1) < 0.32 && !reduced;
    const from = nameShown && title ? textBox(title.glyphs) : null;
    // The scroll lock goes first, so the film can be scrolled to the row.
    delete document.documentElement.dataset.projectOpen;
    toRow();
    const finished = () => {
      if (reelTitle) reelTitle.style.visibility = '';
      setOverlay(null);
      focusWhenReady(() => reel.current?.link(FEATURED_PROJECT.reelRow));
      closed();
    };
    const target = reelTitle ? textBox(reelTitle) : null;
    if (reduced) finished();
    else if (!from || !title || !reelTitle || !target || target.width < 4) {
      cancel = fade(pageRoot, 1, 0, CLOSE_FADE_MS, finished);
    } else {
      const toColor = getComputedStyle(reelTitle).color;
      reelTitle.style.visibility = 'hidden';
      title.name.style.visibility = 'hidden';
      cancel = flyTitle(
        title.name,
        title.glyphs,
        from,
        target,
        CLOSE_FLIGHT_MS,
        ({ progress, clone, square }) => {
          pageRoot.style.opacity = String(1 - clamp(progress / 0.5));
          clone.style.color = progress < 0.55 ? '#fff' : toColor;
          if (square) square.style.opacity = String(1 - clamp(progress / 0.35));
        },
        (clone) => {
          clone.remove();
          finished();
        }
      );
    }
    return () => cancel();
  }, [mode, page, reel, reducedMotion]);

  return { overlay, overlayRef, close };
}
