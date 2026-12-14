import type { ComponentType, ReactNode } from 'react';
import { Component, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { UIMatch } from 'react-router-dom';
import { useMatches } from 'react-router-dom';

import { ExperienceSwitchContext } from './experience-context';
import { useExperiencePreference } from './preference';
import { PORTFOLIO_ROUTE_IDS } from './route-ids';

type CinematicRoute = { kind: 'home' } | { kind: 'project'; slug: string };

export interface CinematicProps {
  route: CinematicRoute;
  reducedMotion: boolean;
}

type CinematicModule = { default: ComponentType<CinematicProps> };
type LoadResult = CinematicModule | 'failed';

export interface CinematicEntry {
  supportsProject: (slug: string) => boolean;
  load: () => Promise<CinematicModule>;
}

const getCinematicRoute = (match: UIMatch | undefined, cinematic?: CinematicEntry): CinematicRoute | undefined => {
  if (!match || !cinematic) return;

  if (match.id === PORTFOLIO_ROUTE_IDS.home) return { kind: 'home' };
  const { projectSlug } = match.params;
  if (match.id === PORTFOLIO_ROUTE_IDS.project && projectSlug && cinematic.supportsProject(projectSlug)) {
    return { kind: 'project', slug: projectSlug };
  }
};

const reloadDocument = () => window.location.reload();

/** If the Cinematic version throws while rendering or committing, the Classic site takes its place. */
class CinematicBoundary extends Component<
  { onError: (error: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  render() {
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
  const matches = useMatches();
  const { eligible, physicalMatch, preferred, reducedMotion, choose } = useExperiencePreference(Boolean(cinematic));
  const route = getCinematicRoute(matches[matches.length - 1], cinematic);
  const [loaded, setLoaded] = useState<LoadResult>();
  const load = cinematic?.load;
  const showCinematic = Boolean(
    eligible && preferred === 'cinematic' && route && loaded !== 'failed' && (loaded || physicalMatch)
  );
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
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [showCinematic]);

  const CinematicRoot = loaded && loaded !== 'failed' ? loaded.default : undefined;
  if (showCinematic && route) {
    if (!CinematicRoot) return null;

    return (
      <ExperienceSwitchContext.Provider value={{ label: 'View without motion', onSwitch: () => choose('classic') }}>
        <CinematicBoundary
          onError={(error) => {
            console.error('The Cinematic version failed; showing the Classic one.', error);
            setLoaded('failed');
          }}>
          <CinematicRoot route={route} reducedMotion={reducedMotion} />
        </CinematicBoundary>
      </ExperienceSwitchContext.Provider>
    );
  }

  const switchToCinematic = () => {
    choose(!route && preferred === 'cinematic' ? 'classic' : 'cinematic');

    // The browser can cache a failed module import for this document.
    if (route && loaded === 'failed') reload();
  };

  const control = eligible &&
    cinematic && {
      label: 'View with motion' as const,
      pressed: route ? undefined : preferred === 'cinematic',
      onSwitch: switchToCinematic
    };

  return <ExperienceSwitchContext.Provider value={control || undefined}>{children}</ExperienceSwitchContext.Provider>;
};
