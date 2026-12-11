import { clamp } from '../easing';
import { createSeededRandom } from '../random';

export const MATCH_PARTICIPANT_COUNT = 51;

// Synthetic traits cluster around the midpoint of the normalized trait scale.
const TRAIT_MIDPOINT = 0.5;
const TRAIT_SPREAD = 0.9;
// The prototype draws three to five distinct interests from four categories of four.
const MIN_INTERESTS = 3;
const INTEREST_COUNT_CHOICES = 3;
const INTEREST_POOL_SIZE = 16;
const INTEREST_CATEGORY_SHIFT = 2;

// Scores combine Big Five distance, harmonic interest coverage, and shared type flags.
const TRAIT_WEIGHT = 54;
const INTEREST_WEIGHT = 40;
const TYPE_WEIGHT = 6;
const RELATED_INTEREST_CREDIT = 0.45;

export interface MatchParticipant {
  readonly traits: readonly [number, number, number, number, number];
  readonly interests: readonly [number, ...number[]];
  readonly type: readonly [boolean, boolean, boolean, boolean];
}

function createMatchParticipant(random: () => number): MatchParticipant {
  const sampleTrait = () => clamp(TRAIT_MIDPOINT + (random() - TRAIT_MIDPOINT) * TRAIT_SPREAD);
  const traits: MatchParticipant['traits'] = [
    sampleTrait(),
    sampleTrait(),
    sampleTrait(),
    sampleTrait(),
    sampleTrait()
  ];
  const interestCount = MIN_INTERESTS + Math.floor(random() * INTEREST_COUNT_CHOICES);
  const interests: [number, ...number[]] = [Math.floor(random() * INTEREST_POOL_SIZE)];
  while (interests.length < interestCount) {
    const interest = Math.floor(random() * INTEREST_POOL_SIZE);
    if (!interests.includes(interest)) interests.push(interest);
  }
  const type: MatchParticipant['type'] = [random() < 0.5, random() < 0.5, random() < 0.5, random() < 0.5];

  return { traits, interests, type };
}

export function createMatchParticipants(seed: number): readonly MatchParticipant[] {
  const random = createSeededRandom(seed);
  return Array.from({ length: MATCH_PARTICIPANT_COUNT }, () => createMatchParticipant(random));
}

function coverage(interests: MatchParticipant['interests'], other: MatchParticipant['interests']): number {
  let exact = 0;
  let related = 0;
  for (const interest of interests) {
    const category = interest >> INTEREST_CATEGORY_SHIFT;
    if (other.includes(interest)) exact++;
    else if (other.some((value) => value >> INTEREST_CATEGORY_SHIFT === category)) related++;
  }
  return (exact + RELATED_INTEREST_CREDIT * related) / interests.length;
}

export function scoreMatchPair(a: MatchParticipant, b: MatchParticipant): number {
  let distance = 0;
  for (let index = 0; index < a.traits.length; index++) distance += Math.abs(a.traits[index] - b.traits[index]);
  const aCoverage = coverage(a.interests, b.interests);
  const bCoverage = coverage(b.interests, a.interests);
  const totalCoverage = aCoverage + bCoverage;
  const interestSimilarity = totalCoverage > 0 ? (2 * aCoverage * bCoverage) / totalCoverage : 0;
  let sharedType = 0;
  for (let index = 0; index < a.type.length; index++) {
    if (a.type[index] === b.type[index]) sharedType++;
  }
  return Math.round(
    TRAIT_WEIGHT * (1 - distance / a.traits.length) +
      INTEREST_WEIGHT * interestSimilarity +
      (TYPE_WEIGHT * sharedType) / a.type.length
  );
}
