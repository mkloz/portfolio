import { ChevronDown } from 'lucide-react';
import { type KeyboardEvent, useId, useRef, useState } from 'react';

import { MATCH_PARTICIPANT_COUNT } from '@/lib/cinematic/matching/scoring';
import { isKeyboardClick } from '@/lib/plain-click';

const columns = 9;
const last = MATCH_PARTICIPANT_COUNT - 1;
const rows = Array.from({ length: Math.ceil(MATCH_PARTICIPANT_COUNT / columns) }, (_, row) =>
  Array.from({ length: Math.min(columns, MATCH_PARTICIPANT_COUNT - row * columns) }, (_, col) => row * columns + col)
);
const number = (id: number) => String(id + 1).padStart(2, '0');

interface ParticipantPickerProps {
  readonly selected: number;
  readonly onChange: (id: number) => void;
}

export function ParticipantPicker({ selected, onChange }: ParticipantPickerProps) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  /** What the visitor is choosing with, so that a press alone does not show the keyboard's focus mark. */
  const [by, setBy] = useState<'pointer' | 'keys'>('keys');
  const prefixRef = useRef({ digit: '', time: 0 });
  const open = active !== null;
  const close = () => {
    prefixRef.current.digit = '';
    setActive(null);
  };
  const choose = (value: number) => {
    close();
    if (selected !== value) onChange(value);
  };
  const navigate = (event: KeyboardEvent) => {
    setBy('keys');
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const current = active ?? selected;
    const offset: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns };
    if (event.key === 'Escape' && open) close();
    else if (event.key === 'Home') setActive(0);
    else if (event.key === 'End') setActive(last);
    else if (event.key in offset) setActive(open ? Math.max(0, Math.min(last, current + offset[event.key])) : selected);
    else if (/^\d$/.test(event.key)) {
      const previous = event.timeStamp - prefixRef.current.time < 850 ? prefixRef.current.digit : '';
      const value = Number(previous + event.key);
      prefixRef.current = { digit: previous ? '' : event.key, time: event.timeStamp };
      if (value <= last + 1) setActive(value ? value - 1 : current);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      className="participant-picker"
      onBlur={() => {
        close();
        setBy('keys');
      }}>
      <span>Match as</span>
      <button
        type="button"
        role="combobox"
        aria-label={'Match as Person ' + number(selected)}
        aria-expanded={open}
        aria-haspopup="grid"
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + '-' + active : undefined}
        data-by={by}
        onPointerDown={(event) => {
          setBy('pointer');
          event.currentTarget.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          if (!open) setActive(selected);
          else if (isKeyboardClick(event)) choose(active);
          else close();
        }}
        onKeyDown={navigate}>
        <span>
          Person{' '}
          <span className="picked" key={selected}>
            {number(selected)}
          </span>
        </span>{' '}
        <ChevronDown size={16} aria-hidden />
      </button>
      {open && (
        <div id={id} role="grid" aria-label="Choose a person" onMouseDown={(event) => event.preventDefault()}>
          {rows.map((row) => (
            <div role="row" key={row[0]}>
              {row.map((value) => (
                <div
                  key={value}
                  role="gridcell"
                  id={id + '-' + value}
                  aria-label={'Person ' + number(value)}
                  aria-selected={value === selected}
                  data-active={active === value}
                  onPointerMove={() => setActive(value)}
                  onClick={() => choose(value)}>
                  {number(value)}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
