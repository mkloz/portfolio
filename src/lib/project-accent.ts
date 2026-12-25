export interface ProjectAccent {
  background: string;
  foreground: string;
}

// The site is black and white; colour belongs to the products. Each project's own is taken from its screens: the
// button, the logo or the event that carries colour there.
const PROJECT_ACCENTS: Record<string, ProjectAccent> = {
  findafew: { background: '#14b8a6', foreground: '#000000' },
  uevent: { background: '#8b5cf6', foreground: '#000000' },
  webster: { background: '#f0623c', foreground: '#000000' },
  chronos: { background: '#f0a030', foreground: '#000000' },
  usof: { background: '#54a8f0', foreground: '#000000' },
  citywheels: { background: '#e0487a', foreground: '#000000' }
};

export const getProjectAccent = (slug: string): ProjectAccent =>
  PROJECT_ACCENTS[slug] ?? { background: '#f2f2f2', foreground: '#000000' };
