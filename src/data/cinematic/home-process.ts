// Values from the approved 01-process prototype. Tuple order is preserved.

/** The layers of the build from the lowest up, each with a fact. */
export const layers = [
  ['Data', '127 tables'],
  ['Modules', '28 + core'],
  ['API', '287 routes'],
  ['Interface', 'phone and desktop']
] as const;

/** The modules that the interface calls while it stands over them. */
export const interfaceCalls = ['explore', 'plans', 'chat'] as const;

export const matchingFormula = 'score = round(54·traits + 40·interests + 6·type)' as const;

export const pipelineGates = [
  ['Static checks', 0.3],
  ['Contract tests', 0.22],
  ['Secret scan', 0.12],
  ['Unit tests', 0.34],
  ['Integration tests', 0.42],
  ['End-to-end tests', 0.5],
  ['Production build', 0.26]
] as const;

/** What each check runs: the npm script, or its file under `scripts/`. */
export const pipelineCommands = [
  'npm run check',
  'contract/pact.mjs',
  'security/gitleaks.mjs',
  'npm run test:unit',
  'npm run test:integration',
  'npm run test:e2e',
  'npm run build'
] as const;

export const deploymentSteps = [
  'Package for the ARM host',
  'Configure SSH',
  'Prepare the release',
  'Upload the bundle',
  'Deploy with systemd'
] as const;

export const frontendTestCounts = [
  ['Unit tests', 1758, 6.42, 6.72],
  ['Playwright journeys', 192, 6.45, 6.92]
] as const;
