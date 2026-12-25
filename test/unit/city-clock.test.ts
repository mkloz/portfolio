import { describe, expect, it } from 'vitest';

import { clockWords, differenceWords, minutesAhead } from '@/components/secrets/city-clock';

// getTimezoneOffset counts minutes from local time to UTC, so east of Greenwich is negative.
const KYIV_WINTER = -120;
const NEW_YORK_WINTER = 300;
const NEW_YORK_SUMMER = 240;
const INDIA = -330;

describe('the clock in the footer', () => {
  const noon = new Date('2026-01-14T12:00:30Z');

  it('works out how far Manchester is from the visitor', () => {
    expect(minutesAhead(noon, 0)).toBe(0);
    expect(minutesAhead(noon, KYIV_WINTER)).toBe(-120);
    expect(minutesAhead(noon, NEW_YORK_WINTER)).toBe(300);
    expect(minutesAhead(noon, INDIA)).toBe(-330);
  });

  it('follows both sides through summer time, and the weeks when only one has changed', () => {
    const july = new Date('2026-07-14T12:00:00Z');
    expect(minutesAhead(july, -60)).toBe(0);
    expect(minutesAhead(july, INDIA)).toBe(-270);
    // New York changes its clocks three weeks before the UK does.
    expect(minutesAhead(new Date('2026-03-15T12:00:00Z'), NEW_YORK_SUMMER)).toBe(240);
  });

  it('is right across midnight and the new year', () => {
    expect(minutesAhead(new Date('2026-12-31T23:59:00Z'), KYIV_WINTER)).toBe(-120);
    expect(minutesAhead(new Date('2027-01-01T00:01:00Z'), NEW_YORK_WINTER)).toBe(300);
  });

  it('says it in words, and nothing where the clocks agree', () => {
    expect(differenceWords(0)).toBe('');
    expect(differenceWords(-180)).toBe('3 h behind you');
    expect(differenceWords(300)).toBe('5 h ahead of you');
    expect(differenceWords(-330)).toBe('5 h 30 min behind you');
    expect(differenceWords(45)).toBe('45 min ahead of you');
  });

  it('adds a word about the hour only at night there', () => {
    expect(clockWords(noon, 0)).toBe('');
    expect(clockWords(new Date('2026-01-14T22:59:00Z'), 0)).toBe('');
    expect(clockWords(new Date('2026-01-14T23:00:00Z'), 0)).toBe('Too late to deploy');
    expect(clockWords(new Date('2026-01-14T06:59:00Z'), KYIV_WINTER)).toBe('2 h behind you, and too late to deploy');
    expect(clockWords(new Date('2026-01-14T07:00:00Z'), KYIV_WINTER)).toBe('2 h behind you');
  });
});
