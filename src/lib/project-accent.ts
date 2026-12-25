// The site is black and white; colour belongs to the products. Each project's own is taken from its screens: the
// button, the logo or the event that carries colour there.
const PROJECT_ACCENTS: Record<string, string> = {
  findafew: '#14b8a6',
  uevent: '#8b5cf6',
  webster: '#f0623c',
  chronos: '#f0a030',
  usof: '#54a8f0',
  citywheels: '#e0487a'
};

export const getProjectAccent = (slug: string) => PROJECT_ACCENTS[slug] ?? '#f2f2f2';
