import { RouteMetadata } from '@/components/common/route-metadata';
import { ClassicShell } from '@/experience/classic-shell';
import { ExperienceGate } from '@/experience/experience-gate';

export const App = () => (
  <>
    <RouteMetadata />
    <ExperienceGate>
      <ClassicShell />
    </ExperienceGate>
  </>
);
