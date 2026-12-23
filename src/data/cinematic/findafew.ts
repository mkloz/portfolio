// Values from the approved 01-process prototype. Tuple order is preserved.

export const projectDetails = {
  findafew: {
    i: 0,
    name: 'Findafew',
    hero: 'img/ff/findafew.webp',
    tag: 'Make the plan. Find your few.',
    desc: 'Say what you\u2019d like to do. Findafew finds the few people nearby who\u2019d enjoy it too, and gives the group what it needs to actually meet.',
    facts: [
      ['Runs on', 'Phone and desktop'],
      ['Since', 'Sep 2025'],
      ['Code', '565k lines'],
      ['Tests', '3,116']
    ],
    live: 'https://findafew.today'
  },
  uevent: { i: 1, name: 'UEvent' },
  webster: { i: 2, name: 'Webster' },
  chronos: { i: 3, name: 'Chronos' },
  usof: { i: 4, name: 'Usof' },
  citywheels: { i: 5, name: 'Citywheels' }
} as const;

export const projectNumbers = [
  ['3,116', 'tests, from unit to end-to-end'],
  ['28', 'backend modules'],
  ['287', 'HTTP routes'],
  ['127', 'database tables']
] as const;
