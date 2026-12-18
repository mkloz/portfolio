export interface ProjectAccent {
  background: string;
  foreground: string;
}

// The motion version is black and white; only Findafew keeps its own teal.
const PROJECT_ACCENTS: Record<string, ProjectAccent> = {
  findafew: { background: '#14b8a6', foreground: '#000000' }
};

export const getProjectAccent = (slug: string): ProjectAccent =>
  PROJECT_ACCENTS[slug] ?? { background: '#f2f2f2', foreground: '#000000' };
