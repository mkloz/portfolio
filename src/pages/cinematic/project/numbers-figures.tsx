import { Fragment } from 'react';

import { projectNumbers } from '@/data/cinematic/findafew';
import { ODOMETER_DIGITS } from '@/lib/cinematic/odometer';

import { FIGURE_SIZE, NUMBERS_BASE, type NumbersLayout } from './numbers';

interface NumbersFiguresProps {
  readonly layout: NumbersLayout;
  readonly figuresRef: { readonly current: (HTMLDivElement | null)[] };
  readonly columnsRef: { readonly current: (HTMLElement | null)[][] };
  readonly rulesRef: { readonly current: (HTMLDivElement | null)[] };
  readonly captionsRef: { readonly current: (HTMLParagraphElement | null)[] };
}

/** The numbers' figures, rules and captions; the first figure is the Tests fact flying in. */
export const NumbersFigures = ({
  layout: numbers,
  figuresRef,
  columnsRef,
  rulesRef,
  captionsRef
}: NumbersFiguresProps) =>
  projectNumbers.map(([value, caption], i) => (
    <Fragment key={value}>
      {i > 0 && (
        <div
          ref={(element) => {
            figuresRef.current[i] = element;
          }}
          className="cin-pj-figure"
          aria-hidden="true"
          style={{ left: numbers.x[i], top: NUMBERS_BASE - FIGURE_SIZE * 0.8 }}>
          {[...value].map((char, c) => {
            if (!/\d/.test(char)) return <span key={c}>{char}</span>;
            const column = [...value].slice(0, c).filter((d) => /\d/.test(d)).length;
            return (
              <span key={c} className="cin-pj-digit" style={{ width: numbers.digitWidth[i][c] || undefined }}>
                <i
                  ref={(element) => {
                    columnsRef.current[i][column] = element;
                  }}>
                  {ODOMETER_DIGITS.join('\n')}
                </i>
              </span>
            );
          })}
        </div>
      )}
      <div
        ref={(element) => {
          rulesRef.current[i] = element;
        }}
        className="cin-pj-rule"
        style={{ left: numbers.x[i], top: NUMBERS_BASE + 19, width: numbers.width[i] }}
      />
      <p
        ref={(element) => {
          captionsRef.current[i] = element;
        }}
        className="cin-pj-caption"
        aria-hidden="true"
        style={{ left: numbers.x[i], top: NUMBERS_BASE + 35 }}>
        {caption}
      </p>
    </Fragment>
  ));
