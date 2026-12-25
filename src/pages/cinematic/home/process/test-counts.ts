import { frontendTestCounts } from '@/data/cinematic/home-process';

export const BACKEND_TESTS = 1166;
/** Every test that Findafew has to pass before it goes out. */
export const ALL_TESTS = frontendTestCounts.reduce((sum, [, count]) => sum + count, BACKEND_TESTS);
