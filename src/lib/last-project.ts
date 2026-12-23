/**
 * The project page last looked at since the site was opened. Coming back to the projects, both versions show that
 * one, so the visitor is where they left off.
 */
let lastProject: string | undefined;

export const rememberProject = (slug: string) => {
  lastProject = slug;
};

/** Its place in a list of slugs, or the first place. */
export const lastProjectIndex = (slugs: readonly string[]) =>
  lastProject === undefined ? 0 : Math.max(0, slugs.indexOf(lastProject));
