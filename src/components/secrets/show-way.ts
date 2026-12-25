import type { Point } from '@/lib/cinematic/types';
import type { SecretId } from '@/lib/secrets';

/** Shows where it is, from the line that was pressed, or from the top of the window. */
export const showWay = (id: SecretId, at: Point | null, keyboard = false) =>
  void import('./lead').then(({ lead }) => lead(id, at, keyboard));
