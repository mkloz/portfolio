import { type CSSProperties, type RefObject, useEffect, useRef, useState } from 'react';

import { lookAgain } from '@/components/motion/look-again';
import { clockWords } from '@/components/secrets/city-clock';
import { RainButton } from '@/components/secrets/rain-button';
import { raining } from '@/components/secrets/switches';
import { footer } from '@/data/cinematic/home-copy';

import { content } from '../frame-dom';

const CITY = 'Manchester';
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

/** The time in the city. It is one more place to bring its weather from, and says so while it rains. */
export function FooterClock({ visible }: { readonly visible: RefObject<boolean> }) {
  const line = useRef<HTMLSpanElement>(null);
  const spokenTime = useRef<HTMLSpanElement>(null);
  const [firstTime] = useState(() => clock.format(new Date()));
  const [note, setNote] = useState(() => clockWords(new Date()));
  const wet = raining.use();

  // The clock ticks by writing its own figures. Each tick is set from the time itself, so it falls on the second and
  // none is skipped.
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      const now = new Date();
      if (visible.current && line.current) {
        const time = clock.format(now);
        line.current.querySelectorAll<HTMLElement>('[data-figure]').forEach((figure, i) => {
          if (figure.dataset.piece !== time[i]) figure.dataset.piece = time[i] ?? '';
        });
        if (spokenTime.current) content(spokenTime.current, `${CITY} ${time.slice(0, 5)}`);
        // The same words again change nothing.
        setNote(clockWords(now));
      }
      timer = window.setTimeout(tick, 1010 - now.getMilliseconds());
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [visible]);

  // The other line is longer, and the pointer's glass is round it.
  useEffect(lookAgain, [wet]);

  return (
    <RainButton city={footer.location} className="cin-foot-clock" data-hint={note || undefined} data-hint-key="clock">
      <span className="cin-foot-lines" data-wet={wet} data-glass="word" onTransitionEnd={lookAgain}>
        {/* The face has no figures of one width, so each stands in a place of its own and the line keeps still. */}
        <span className="cin-foot-time" aria-hidden="true">
          <span ref={line} className="roll" data-roll-hover="">
            {Array.from(`${CITY} ${firstTime}`, (letter, i) => (
              <span
                key={i}
                className="roll-ch"
                data-piece={letter}
                data-figure={i > CITY.length ? letter !== ':' : undefined}
                style={{ '--i': i } as CSSProperties}
              />
            ))}
          </span>
        </span>
        <span className="cin-foot-weather" aria-hidden={!wet}>
          Manchester, as advertised
        </span>
      </span>
      <span ref={spokenTime} className="cin-sr">
        {CITY} {firstTime.slice(0, 5)}
      </span>
      {note && <span className="cin-sr">{note}</span>}
    </RainButton>
  );
}
