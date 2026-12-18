import { Link } from '@/components/common/link';

// One quiet way home, as the motion version's project page has.
export const ProjectHeader = () => (
  <header className="content-shell flex min-h-16 items-center justify-between gap-6 px-5 pt-3 text-sm md:px-8 md:text-base lg:px-12">
    <Link to="/" unstyled className="simple-link inline-flex min-h-11 items-center">
      ← Mykhailo Kloz
    </Link>
    <Link to="/#projects" unstyled className="simple-link inline-flex min-h-11 items-center text-muted-foreground">
      All projects
    </Link>
  </header>
);
