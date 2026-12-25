// Values from the approved 01-process prototype. Tuple order is preserved.

export const processActs = [
  ['Data', 1.02, 2.9],
  ['Backend', 2.9, 4.6],
  ['Interface', 4.6, 6.12],
  ['Ship', 6.12, 7.64],
  ['Live', 7.64, 8.18]
] as const;

export const interfaceConnections = [
  [436, 89, 'explore'],
  [370, 401, 'plans'],
  [20, 170, 'chat']
] as const;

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
