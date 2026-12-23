import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { footer } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { cn } from '@/lib/utils';

const CLOSING_WORDS = footer.heading.split(' ');

export const Contact = () => {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const copyTimerRef = useRef<number | undefined>(undefined);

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

          {/* On a phone the details sit in a hairline grid like the email row below: number and city on one row,
              the four links as two by two cells. From the small tablet up they are two plain lists. */}
          <div className="grid gap-8 border-t border-rule pt-6 sm:grid-cols-2 sm:gap-6 lg:col-span-4 lg:grid-cols-2">
            <div>
              <h3 className="text-sm text-muted-foreground">Reach me</h3>
              <ul className="mt-3 grid grid-cols-2 border-y border-rule-soft text-base sm:block sm:space-y-1 sm:border-0">
                <li className="min-w-0 border-r border-rule-soft pr-4 sm:border-0 sm:pr-0">
                  <a
                    href={footer.phoneHref}
                    className="reactive-link flex min-h-14 items-center whitespace-nowrap max-[23rem]:text-sm sm:inline-flex sm:min-h-11">
                    <RollText text={footer.phone} hover />
                  </a>
                </li>
                <li className="flex min-h-14 min-w-0 items-center pl-4 text-foreground/70 max-[23rem]:text-sm sm:min-h-11 sm:pl-0">
                  {footer.location}
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm text-muted-foreground">Elsewhere</h3>
              <ul className="mt-3 grid grid-cols-2 border-t border-rule-soft text-base sm:block sm:space-y-1 sm:border-0">
                {footer.elsewhere.map(([label, href], index) => {
                  const name = label.replace(/\s*↗$/, '');
                  return (
                    <li
                      key={href}
                      className={cn(
                        'min-w-0 border-b border-rule-soft sm:border-0 sm:p-0',
                        index % 2 === 0 ? 'border-r pr-4' : 'pl-4'
                      )}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="reactive-link flex min-h-14 items-center justify-between gap-2 text-foreground/80 transition-colors hover:text-foreground focus-visible:text-foreground sm:inline-flex sm:min-h-11 sm:justify-start sm:gap-[0.3em]">
                        <RollText text={name} hover />
                        <span aria-hidden="true">↗</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>

        <div className="email-rule mt-9 grid md:mt-20 md:grid-cols-[1fr_auto]">
          <a
            href={`mailto:${footer.email}`}
            data-cursor="Write an email"
            data-signal
            className="group/email flex min-h-16 min-w-0 items-center justify-between gap-5 overflow-hidden py-3 pr-5 sm:min-h-20 sm:py-4 md:min-h-32 md:py-5 md:pr-8">
            <span className="contact-email min-w-0 whitespace-nowrap">
              <RollText text={footer.email} hover />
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
            className="copy-email-control flex min-h-14 min-w-40 items-center justify-center gap-2 border-t border-rule-strong bg-foreground px-5 font-medium text-background sm:min-h-16 md:min-h-full md:border-l md:border-t-0"
            aria-live="polite">
            {copyStatus === 'idle' ? <Copy aria-hidden="true" /> : <Check aria-hidden="true" />}
            <RollText text={copyLabel} hover />
          </button>
        </div>
      </div>

      <footer className="border-t border-rule-soft px-5 md:px-8 lg:px-12">
        <div className="content-shell grid min-h-16 grid-cols-[1fr_auto] items-center gap-2 py-4 text-sm max-[23rem]:text-xs text-muted-foreground sm:gap-6 lg:grid-cols-3">
          <p>{footer.copyright}</p>
          <ExperienceSwitch className="hidden min-h-11 items-center justify-self-center whitespace-nowrap text-foreground/80 hover:text-foreground sm:inline-flex" />
          <a
            href="#hero"
            className="group col-end-[-1] inline-flex min-h-11 items-center gap-2 justify-self-end text-foreground/80 hover:text-foreground">
            <RollText text="Back to the top" hover />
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
