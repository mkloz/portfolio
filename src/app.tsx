import { RouteMetadata } from '@/components/common/route-metadata';
import { SecretsMount } from '@/components/secrets/secrets-mount';
import { cinematicEntry } from '@/experience/cinematic-entry';
import { ClassicShell } from '@/experience/classic-shell';
import { ExperienceGate } from '@/experience/experience-gate';

export const App = () => (
  <>
    <RouteMetadata />
    <ExperienceGate cinematic={cinematicEntry}>
      <ClassicShell />
    </ExperienceGate>
    <SecretsMount />
  </>
);
