import { useEffect, useRef, useState } from 'react';

import { footer } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';

// The motion version's footer, held still: one invitation, how to reach me, and where else I am.
const PAGE_LINKS = [
  ['The build', 'build'],
  ['Projects', 'projects'],
  ['Skills', 'skills'],
  ['Back to the top ↑', 'hero']
] as const;

export const Contact = () => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(footer.email);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${footer.email}`;
    }
  };

  return (
    <footer id="contact" className="content-shell px-5 pb-8 pt-20 md:px-8 md:pt-32 lg:px-12">
      <h2 className="simple-talk">
        <a href={`mailto:${footer.email}`} className="group inline-flex items-start gap-[0.12em]">
          {footer.heading}
          <span
            aria-hidden="true"
            className="text-[0.45em] leading-none transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1 motion-reduce:transition-none">
            ↗
          </span>
        </a>
      </h2>

      <div className="mt-14 grid gap-10 sm:grid-cols-2 md:mt-20 lg:grid-cols-4">
        <div>
          <h3 className="simple-small-title">Reach me</h3>
          <ul className="mt-3 space-y-1 text-base md:text-lg">
            <li>
              <button
                type="button"
                onClick={copyEmail}
                className="simple-link inline-flex min-h-11 items-center text-left">
                {footer.email}
              </button>
              <span aria-live="polite" className="ml-3 text-sm text-muted-foreground">
                {copied ? 'Copied' : ''}
              </span>
            </li>
            <li>
              <a href={footer.phoneHref} className="simple-link inline-flex min-h-11 items-center">
                {footer.phone}
              </a>
            </li>
            <li className="flex min-h-11 items-center text-muted-foreground">{footer.location}</li>
          </ul>
        </div>

        <div>
          <h3 className="simple-small-title">Elsewhere</h3>
          <ul className="mt-3 space-y-1 text-base md:text-lg">
            {footer.elsewhere.map(([label, href]) => (
              <li key={href}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="simple-link inline-flex min-h-11 items-center">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="On this page" className="lg:col-start-4 lg:text-right">
          <h3 className="simple-small-title">On this page</h3>
          <ul className="mt-3 space-y-1 text-base md:text-lg">
            {PAGE_LINKS.map(([label, id]) => (
              <li key={id}>
                <a href={`#${id}`} className="simple-link inline-flex min-h-11 items-center">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mt-16 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-current/20 pt-5 text-sm text-muted-foreground md:mt-24">
        <p>{footer.copyright}</p>
        <ExperienceSwitch className="inline-flex min-h-11 items-center transition-colors hover:text-foreground" />
      </div>
    </footer>
  );
};
