import { ArrowUpRight, Check, Copy } from 'lucide-react';

import { Link } from '@/components/common/link';
import { RollText } from '@/components/motion/roll-text';
import { NegativeSwitch } from '@/components/secrets/negative-switch';
import { RainButton } from '@/components/secrets/rain-button';
import { SecretsCounter } from '@/components/secrets/secrets-counter';
import { StepText } from '@/components/secrets/step-text';
import { useCopyEmail } from '@/components/secrets/use-copy-email';
import { footer } from '@/data/cinematic/home-copy';
import { ExperienceSwitch } from '@/experience/experience-switch';
import { LOST_PAGE, NAME_PAGE } from '@/lib/secrets';
import { cn } from '@/lib/utils';

/** Where the things to find are, when they are not on this page. */
const PLACES = {
  combo: () => document.getElementById('hero')?.scrollIntoView(),
  stop: LOST_PAGE,
  names: NAME_PAGE,
  turn: LOST_PAGE
};

const CLOSING_WORDS = footer.heading.split(' ');

export const Contact = () => {
  const { status, times, copy } = useCopyEmail();
  const copyLabel =
    status === 'copied' ? (times > 1 ? 'And again' : 'Copied') : status === 'fallback' ? 'Email opened' : 'Copy email';

  return (
    <section id="contact" className="text-foreground">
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
              <ul
                data-links
                className="mt-3 grid grid-cols-2 border-y border-rule-soft text-base sm:block sm:space-y-1 sm:border-0">
                <li className="min-w-0 border-r border-rule-soft pr-4 sm:border-0 sm:pr-0">
                  <a
                    href={footer.phoneHref}
                    className="flex min-h-14 items-center whitespace-nowrap max-[23rem]:text-sm sm:inline-flex sm:min-h-11">
                    <RollText text={footer.phone} hover />
                  </a>
                </li>
                <li className="min-w-0 pl-4 sm:pl-0">
                  <RainButton
                    city={footer.location}
                    className="flex min-h-14 w-full items-center whitespace-nowrap text-foreground/70 max-[23rem]:text-sm sm:inline-flex sm:min-h-11 sm:w-auto"
                  />
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm text-muted-foreground">Elsewhere</h3>
              <ul
                data-links
                className="mt-3 grid grid-cols-2 border-t border-rule-soft text-base sm:block sm:space-y-1 sm:border-0">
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
                        className="flex min-h-14 items-center justify-between gap-2 text-foreground/80 hover:text-foreground focus-visible:text-foreground sm:inline-flex sm:min-h-11 sm:justify-start sm:gap-[0.3em]">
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
            <span className="contact-email relative min-w-0 whitespace-nowrap">
              <RollText text={footer.email} hover />
              {/* The block that shows what was copied; a new one for each press. */}
              {status === 'copied' && <span key={times} className="copy-sweep" aria-hidden="true" />}
            </span>
            <ArrowUpRight
              className="hidden size-10 shrink-0 stroke-[1.25] transition-transform duration-300 group-hover/email:rotate-45 group-focus-visible/email:rotate-45 sm:block"
              aria-hidden="true"
            />
          </a>
          <button
            type="button"
            onClick={() => void copy()}
            data-signal
            data-cursor={status === 'copied' ? 'Copied' : status === 'fallback' ? 'Email opened' : 'Copy address'}
            data-state={status}
            data-white
            className="key copy-email-control flex min-h-14 min-w-40 items-center justify-center gap-2 border-t border-rule-strong px-5 font-medium sm:min-h-16 md:min-h-full md:border-l md:border-t-0"
            aria-live="polite">
            {status === 'idle' ? <Copy aria-hidden="true" /> : <Check aria-hidden="true" />}
            {/* As wide as its first words, so the icon stays where it is while the words change. */}
            <span className="grid justify-items-start">
              <span className="invisible col-start-1 row-start-1" aria-hidden="true">
                Copy email
              </span>
              <StepText text={copyLabel} hover className="col-start-1 row-start-1" />
            </span>
          </button>
        </div>
      </div>

      <footer className="border-t border-rule-soft px-5 md:px-8 lg:px-12">
        <div className="content-shell grid min-h-16 grid-cols-[1fr_auto] items-center gap-x-2 py-4 text-sm max-[23rem]:text-xs text-muted-foreground sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
          <NegativeSwitch line={footer.copyright} className="justify-self-start" />
          {/* Beside the copyright; under it on a phone, where the list opens straight below. */}
          <SecretsCounter
            version="simple"
            onReach={() => document.getElementById('contact')?.scrollIntoView({ block: 'end' })}
            places={PLACES}
            className="order-3 inline-flex min-h-11 items-center justify-self-start whitespace-nowrap text-foreground/80 hover:text-foreground sm:order-none sm:justify-self-center lg:justify-self-start"
          />
          <ExperienceSwitch className="order-2 hidden min-h-11 items-center justify-self-end whitespace-nowrap text-foreground/80 hover:text-foreground sm:inline-flex lg:order-none lg:justify-self-start" />
          <Link
            to="#hero"
            className="group order-2 col-end-[-1] inline-flex min-h-11 items-center gap-2 justify-self-end text-foreground/80 hover:text-foreground sm:order-3 lg:order-none">
            <RollText text="Back to the top" hover />
            <ArrowUpRight
              className="size-4 -rotate-45 transition-transform duration-200 group-hover:-translate-y-1 group-focus-visible:-translate-y-1 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </Link>
        </div>
      </footer>
    </section>
  );
};
