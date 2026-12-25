import type { ComponentType, ReactNode } from 'react';
import { Component, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useMatches, useNavigate, useNavigationType } from 'react-router-dom';

import { ExperienceSwitchContext, MotionContext, SkipIntroContext } from './experience-context';
import { forgetPlace } from './places';
import { useExperiencePreference } from './preference';
import { PORTFOLIO_ROUTE_IDS } from './route-ids';

export interface CinematicProps {
  reducedMotion: boolean;
  returnPosition?: { top: number; row?: number };
  onOpenProject: (slug: string, row?: number) => void;
  /** Another page is about to open: Back comes back to where the film is now. */
  onLeave: () => void;
}

type CinematicModule = { default: ComponentType<CinematicProps> };
type LoadResult = CinematicModule | 'failed';

export interface CinematicEntry {
  load: () => Promise<CinematicModule>;
}

const reloadDocument = () => window.location.reload();

/** If the Cinematic version throws while rendering or committing, the Classic site takes its place. */
class CinematicBoundary extends Component<
  { onError: (error: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export const ExperienceGate = ({
  children,
  cinematic,
  reload = reloadDocument
}: {
  children: ReactNode;
  cinematic?: CinematicEntry;
  reload?: () => void;
}) => {
  const [skipIntro, setSkipIntro] = useState(false);
  const { key } = useLocation();
  const navigate = useNavigate();
  const back = useNavigationType() === 'POP';
  const home = useMatches().at(-1)?.id === PORTFOLIO_ROUTE_IDS.home;
  // Only Back to this history entry should resume the film. Explicit home links have their own destinations.
  const [origin, setOrigin] = useState<{ key: string; top: number; row?: number }>();
  const { eligible, physicalMatch, preferred, reducedMotion, choose } = useExperiencePreference(Boolean(cinematic));
  const [loaded, setLoaded] = useState<LoadResult>();
  const load = cinematic?.load;
  const showCinematic = Boolean(
    home && eligible && preferred === 'cinematic' && loaded !== 'failed' && (loaded || physicalMatch)
  );
  // Home has a film of its own; every other page is one page for both versions, with motion added for this one.
  const motion = Boolean(cinematic && !home && eligible && preferred === 'cinematic' && !reducedMotion);
  const request = useRef<Promise<LoadResult> | undefined>(undefined);

  useEffect(() => {
    if (!showCinematic || !load || loaded) return;

    const importEntry = async (): Promise<LoadResult> => {
      try {
        return await load();
      } catch (error) {
        console.error('Could not load the Cinematic version.', error);
        return 'failed';
      }
    };
    request.current ??= importEntry();
    let active = true;
    void request.current.then((entry) => {
      if (active) setLoaded(entry);
    });
    return () => {
      active = false;
    };
  }, [showCinematic, load, loaded]);

  const previousMode = useRef(showCinematic);
  useLayoutEffect(() => {
    if (previousMode.current === showCinematic) return;
    previousMode.current = showCinematic;
    // The film restores its own scene on mount, and a page that is come back to its own place.
    if (showCinematic || (back && !home)) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [showCinematic, back, home]);

  const CinematicRoot = loaded && loaded !== 'failed' ? loaded.default : undefined;
  if (showCinematic) {
    if (!CinematicRoot) return null;
    const leave = (row?: number) => {
      setOrigin({ key, top: window.scrollY, row });
      setSkipIntro(true);
    };

    return (
      <ExperienceSwitchContext.Provider
        value={{
          label: 'Simple view',
          onSwitch: () => {
            setSkipIntro(true);
            // The simple version opens anew, and not where it once was left.
            forgetPlace(key);
            choose('classic');
          }
        }}>
        <CinematicBoundary
          onError={(error) => {
            console.error('The Cinematic version failed; showing the Classic one.', error);
            setLoaded('failed');
          }}>
          <SkipIntroContext.Provider value={skipIntro}>
            <CinematicRoot
              reducedMotion={reducedMotion}
              returnPosition={origin?.key === key ? origin : undefined}
              onOpenProject={(slug, row) => {
                leave(row);
                navigate(`/projects/${slug}`);
              }}
              onLeave={() => leave()}
            />
          </SkipIntroContext.Provider>
        </CinematicBoundary>
      </ExperienceSwitchContext.Provider>
    );
  }

  const switchToCinematic = () => {
    setSkipIntro(true);
    choose(!home && preferred === 'cinematic' ? 'classic' : 'cinematic');

    // The browser can cache a failed module import for this document.
    if (home && loaded === 'failed') reload();
  };

  const control = eligible &&
    cinematic && {
      label: 'Cinematic view' as const,
      pressed: home ? undefined : preferred === 'cinematic',
      onSwitch: switchToCinematic
    };

  return (
    <ExperienceSwitchContext.Provider value={control || undefined}>
      <MotionContext.Provider value={motion}>
        <SkipIntroContext.Provider value={skipIntro}>{children}</SkipIntroContext.Provider>
      </MotionContext.Provider>
    </ExperienceSwitchContext.Provider>
  );
};
