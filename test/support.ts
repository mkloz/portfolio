import { expect, type Page } from '@playwright/test';

import { unitsAt } from '../src/lib/cinematic/score';
import { HOME_SCROLL_UNIT } from '../src/lib/cinematic/timeline';

export const SETTLE_MS = 20_000;

/** The film's intro has handed over once its loader is gone. */
export const settle = async (page: Page) => {
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
  await expect(page.locator('.cin-loader')).toHaveCount(0, { timeout: SETTLE_MS });
};

/** A page outside the film is there once the simple loader is gone. */
export const loaded = (page: Page) =>
  expect(page.getByRole('status', { name: /^Loading portfolio/ })).toHaveCount(0, { timeout: SETTLE_MS });

/** Where the page is scrolled to at a moment of the film's timeline. */
export const placeOf = (time: number) => Math.round(unitsAt(time) * HOME_SCROLL_UNIT);

export const standAt = (page: Page, time: number) => page.evaluate((top) => window.scrollTo(0, top), placeOf(time));
