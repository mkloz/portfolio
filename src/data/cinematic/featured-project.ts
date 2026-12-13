// The one project with an animated page of its own. Everything in the film that treats it specially reads this,
// so a second such page is an addition rather than a search for every place that assumes Findafew.
export const FEATURED_PROJECT = {
  slug: 'findafew',
  /** Its row in the reel. */
  reelRow: 0,
  /** Where the film shows that row, in outer scene time; the page closes back to it. */
  rowSceneTime: 9.2
} as const;
