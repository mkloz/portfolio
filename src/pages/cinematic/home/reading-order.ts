// The film's sections stack in the order their pictures need, which is not the order a visitor meets them in.
// Two empty elements hand screen readers the film's order instead, through aria-owns, and nothing moves on screen:
// one before the build takes the introduction and the projects, one right after it takes the rest. The build stays
// where it is, because it is laid out with display: contents, which aria-owns cannot move. Neither owner is the
// sections' parent, as Chrome leaves an owner's own children in place.
export const READING_IDS = {
  hero: 'cin-read-hero',
  reel: 'cin-read-reel',
  bridge: 'cin-read-bridge',
  skillGroups: 'cin-read-skill-groups',
  skillBands: 'cin-read-skill-bands',
  skillList: 'cin-read-skill-list',
  footer: 'cin-read-footer'
} as const;

export const READ_BEFORE_BUILD = [READING_IDS.hero, READING_IDS.reel, READING_IDS.bridge].join(' ');
export const READ_AFTER_BUILD = [
  READING_IDS.skillGroups,
  READING_IDS.skillBands,
  READING_IDS.skillList,
  READING_IDS.footer
].join(' ');
