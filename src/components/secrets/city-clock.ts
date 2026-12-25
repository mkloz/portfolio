/** Manchester keeps London's time. */
const CITY_ZONE = 'Europe/London';

const NIGHT_FROM = 23;
const NIGHT_TO = 7;

const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: CITY_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23'
});

const cityParts = (now: Date) => {
  const of = Object.fromEntries(parts.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
  return { ...of, hour: of.hour } as Record<'year' | 'month' | 'day' | 'hour' | 'minute', number>;
};

/** How far the city is ahead of the visitor, in minutes; behind is negative. `offset` is their `getTimezoneOffset`. */
export function minutesAhead(now: Date, offset = now.getTimezoneOffset()): number {
  const { year, month, day, hour, minute } = cityParts(now);
  const city = Date.UTC(year, month - 1, day, hour, minute);
  const here = Math.floor(now.getTime() / 60_000) * 60_000 - offset * 60_000;
  return Math.round((city - here) / 60_000);
}

/** "3 h behind you", or nothing where the clocks agree. */
export function differenceWords(ahead: number): string {
  if (!ahead) return '';
  const total = Math.abs(ahead);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const length = [hours && `${hours} h`, minutes && `${minutes} min`].filter(Boolean).join(' ');
  return `${length} ${ahead > 0 ? 'ahead of' : 'behind'} you`;
}

/** What resting on the clock says: the difference, and at night a word about the hour. */
export function clockWords(now: Date, offset = now.getTimezoneOffset()): string {
  const { hour } = cityParts(now);
  const difference = differenceWords(minutesAhead(now, offset));
  if (hour < NIGHT_FROM && hour >= NIGHT_TO) return difference;
  return difference ? `${difference}, and too late to deploy` : 'Too late to deploy';
}
