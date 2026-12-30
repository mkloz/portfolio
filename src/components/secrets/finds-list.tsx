import './finds-list.css';

import type { CSSProperties } from 'react';

import { RollText } from '@/components/motion/roll-text';
import { footer } from '@/data/cinematic/home-copy';
import { type Secret, type SecretId, secretsFor, useFoundSecrets } from '@/lib/secrets';

import { Line } from './find-line';
import type { Places } from './switches';

const clueFor = (secret: Secret, version: 'film' | 'simple') => (version === 'simple' && secret.simply) || secret.clue;

/**
 * What there is to find, as a list to go through: how many are found, what to do for each of the rest, and the found
 * ones crossed out. Each line is a link straight to the thing: the page or the film goes there, and a dot flies to it
 * and picks it out (lead.ts). The links can be opened anywhere, and lead there from a fresh page too.
 */
export const FindsList = ({
  version,
  keyboard,
  places,
  open,
  beside,
  onGo,
  onLeave
}: {
  version: 'film' | 'simple';
  keyboard: boolean;
  places: Places;
  open: boolean;
  /** On this page, with nowhere to go first. */
  beside: readonly SecretId[];
  onGo: () => void;
  /** In the film, before another page opens. */
  onLeave?: () => void;
}) => {
  const found = useFoundSecrets();
  const secrets = secretsFor(version, keyboard, found);
  const all = found.length === secrets.length;
  /** They are crossed out one after another as the list opens. */
  const turn = (id: SecretId) => ({ '--turn': found.indexOf(id) }) as CSSProperties;
  return (
    <>
      {!all && <p className="secrets-way">Pick one and I&apos;ll take you there.</p>}
      <ul>
        {secrets.map((secret) => {
          const have = found.includes(secret.id);
          return (
            <li key={secret.id} data-found={have} style={have ? turn(secret.id) : undefined}>
              <span className="sr-only">{have ? 'Found: ' : 'Clue: '}</span>
              <span className="secrets-line">
                <Line
                  id={secret.id}
                  words={clueFor(secret, version)}
                  place={places[secret.id]}
                  open={open}
                  beside={beside}
                  onGo={onGo}
                  onLeave={onLeave}
                />
              </span>
            </li>
          );
        })}
      </ul>
      {all && (
        <p className="secrets-end">
          That&apos;s all of them. You check everything.
          <br />
          <a href={`mailto:${footer.email}`} aria-label="We should talk">
            <RollText text="We should talk ↗" hover />
          </a>
        </p>
      )}
    </>
  );
};
