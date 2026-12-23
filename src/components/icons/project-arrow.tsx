import { cn } from '@/lib/utils';

export const ProjectArrow = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={cn('project-arrow shrink-0', className)}
    width="40"
    height="40"
    viewBox="0 0 96 96">
    <path
      className="project-arrow-face"
      fill="currentColor"
      d="M48 2 75 11 92 34 92 62 75 85 48 94 21 85 4 62 4 34 21 11Z"
    />
    <path className="project-arrow-mark" fill="var(--background)" d="M31 30H66V65H58V44L35 67 29 61 52 38H31Z" />
  </svg>
);
