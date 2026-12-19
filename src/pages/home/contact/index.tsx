import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { footer } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';

const CLOSING_WORDS = footer.heading.split(' ');

export const Contact = () => {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const copyTimerRef = useRef<number | undefined>(undefined);
  const [emailName, emailDomain] = footer.email.split('@');

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(footer.email);
      setCopyStatus('copied');
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopyStatus('idle'), 1800);
    } catch {
      setCopyStatus('fallback');
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopyStatus('idle'), 2400);
      window.location.href = `mailto:${footer.email}`;
    }
  };

  const copyLabel = copyStatus === 'copied' ? 'Copied' : copyStatus === 'fallback' ? 'Email opened' : 'Copy email';

  return (
    <section id="contact" className="bg-background text-foreground">
      <div className="content-shell px-5 py-20 md:px-8 md:py-32 lg:px-12">
        <div className="grid gap-8 md:gap-12 lg:grid-cols-12 lg:items-end">
          <h2 aria-label={footer.heading} className="contact-question lg:col-span-8">
            {CLOSING_WORDS.map((word) => (
              <span key={word} data-contact-word aria-hidden="true" className="mr-[0.18em] inline-block">
                {word}
              </span>
            ))}
          </h2>

          <div className="grid gap-6 border-t border-current/30 pt-6 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-2">
            <div>
              <h3 className="text-sm text-muted-foreground">Reach me</h3>
              <ul className="mt-3 space-y-1 text-base">
                <li>
                  <a
                    href={footer.phoneHref}
                    className="reactive-link inline-flex min-h-11 items-center whitespace-nowrap">
                    {footer.phone}
                  </a>
                </li>
                <li className="flex min-h-11 items-center text-foreground/70">{footer.location}</li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm text-muted-foreground">Elsewhere</h3>
              <ul className="mt-3 space-y-1 text-base">
                {footer.elsewhere.map(([label, href]) => (
                  <li key={href}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="reactive-link inline-flex min-h-11 items-center text-foreground/80 transition-colors hover:text-foreground focus-visible:text-foreground">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-9 grid border-y border-current/40 md:mt-20 md:grid-cols-[1fr_auto]">
          <a
            href={`mailto:${footer.email}`}
            data-cursor="Write an email"
            data-signal
            className="group/email flex min-h-16 min-w-0 items-center justify-between gap-5 overflow-hidden py-3 pr-5 sm:min-h-20 sm:py-4 md:min-h-32 md:py-5 md:pr-8">
            <span className="contact-email min-w-0 whitespace-nowrap">
              {emailName}@{emailDomain}
            </span>
            <ArrowUpRight
              className="hidden size-10 shrink-0 stroke-[1.25] transition-transform duration-300 group-hover/email:rotate-45 group-focus-visible/email:rotate-45 sm:block"
              aria-hidden="true"
            />
          </a>
          <button
            type="button"
            onClick={copyEmail}
            data-magnetic
            data-signal
            data-cursor={
              copyStatus === 'copied' ? 'Copied' : copyStatus === 'fallback' ? 'Email opened' : 'Copy address'
            }
            data-state={copyStatus}
            className="copy-email-control flex min-h-14 min-w-40 items-center justify-center gap-2 border-t border-current/40 bg-foreground px-5 font-medium text-background sm:min-h-16 md:min-h-full md:border-l md:border-t-0"
            aria-live="polite">
            {copyStatus === 'idle' ? <Copy aria-hidden="true" /> : <Check aria-hidden="true" />}
            {copyLabel}
          </button>
        </div>
      </div>

      <footer className="border-t border-current/25 px-5 md:px-8 lg:px-12">
        <div className="content-shell grid min-h-16 grid-cols-[1fr_auto] items-center gap-6 py-4 text-sm text-muted-foreground sm:grid-cols-3">
          <p>{footer.copyright}</p>
          <ExperienceSwitch className="hidden min-h-11 items-center justify-self-center whitespace-nowrap text-foreground/80 underline-offset-4 hover:underline sm:inline-flex" />
          <a
            href="#hero"
            className="group inline-flex min-h-11 items-center gap-2 justify-self-end text-foreground/80 hover:text-foreground">
            Back to the top
            <ArrowUpRight
              className="size-4 -rotate-45 transition-transform duration-200 group-hover:-translate-y-1 group-focus-visible:-translate-y-1 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </a>
        </div>
      </footer>
    </section>
  );
};
