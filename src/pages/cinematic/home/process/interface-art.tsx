import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { interfaceButtons, interfaceFilters, interfaceText } from '@/data/cinematic/home-interface';

import { createOdometer, type Odometer } from '../odometer';
import { Icon, type InterfaceIcon } from './icons';
import { ARTFIELD_HEIGHT, ARTFIELD_WIDTH, chipPositions } from './interface-layout';

/** The blank shapes of a screen that has no words and pictures yet: what holds others is darker than they are. */
const HOLDS = '#262626';
const HELD = '#474747';
const blank = ([x, y, width, height, rx]: readonly number[], fill: string) => (
  <rect key={x + ',' + y} x={x} y={y} width={width} height={height} rx={rx} fill={fill} />
);

const placeholders = [
  [133, 135, 110, 18],
  [133, 161, 210, 8],
  [800, 160, 57, 8],
  [147, 352, 190, 22],
  [147, 385, 230, 8],
  [575, 352, 210, 22],
  [575, 385, 160, 8],
  [161, 419, 105, 7],
  [161, 435, 80, 7],
  [360, 419, 50, 7],
  [360, 435, 30, 7],
  [590, 419, 110, 7],
  [590, 435, 80, 7],
  [727, 419, 60, 7],
  [727, 435, 30, 7]
] as const;

const ruleRects = [
  [37, 0, 1, 511, 'hl'],
  [5, 42, 28, 1, 'hl'],
  [113, 70, 767, 1, 'hl'],
  [113, 110, 767, 1, 'hl'],
  [147, 408, 391, 1, 'hl2'],
  [575, 408, 268, 1, 'hl2']
] as const;

const textLayout = [
  ...interfaceText.slice(0, 4),
  ...interfaceFilters.map(([text, x]) => [x, 84, text, 'font:500 8px/10px var(--text);color:#cfcfcf'] as const),
  ...interfaceText.slice(4)
].map(([x, y, text, rules, alignment]) => {
  const placement: CSSProperties = alignment
    ? { top: y, left: x, translate: '-100% 0', textAlign: 'right' }
    : { top: y, left: x };
  const textStyle = Object.fromEntries(
    rules
      .replace('var(--text)', 'var(--process-text)')
      .split(';')
      .map((rule) => {
        const [property, value] = rule.split(':');
        return [property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()), value];
      })
  );
  return { key: x + ',' + y, x, y, text, style: { ...placement, ...textStyle } };
});

const railIcons = [
  ['home', 64],
  ['compass', 94],
  ['chat', 124],
  ['user', 153],
  ['bell', 417],
  ['gear', 452],
  ['cal', 487]
] as const;
const filterIcons = [
  ['pin', 133],
  ['lock', 184],
  ['clock', 238],
  ['pulse', 289],
  ['users', 337],
  ['monitor', 404]
] as const;
const detailIcons = [
  ['cal', 147, 416],
  ['users', 147, 432],
  ['pin', 346, 416],
  ['ticket', 346, 432],
  ['cal', 575, 416],
  ['users', 575, 432],
  ['pin', 713, 416],
  ['ticket', 713, 432]
] as const;
/** Two people in each plan, and which of the four faces is theirs. */
const avatars = [
  [154, 466, 0],
  [166, 466, 1],
  [582, 466, 2],
  [594, 466, 3]
] as const;
const AVATAR_STEP = 12;
/** Findafew's own colours, read from its screens: what can be pressed, the place it is on, and its mark. */
const GREEN = '#36826d';
const HERE = '#1a2b25';
const HERE_EDGE = '#4a9b84';
const AMBER = '#f59e0b';
const CARD_TOP = 184;
const CARD_HEIGHT = 307;
const previews = [
  [133, 235],
  [378, 235],
  [623, 234]
] as const;

function ArtworkIcon({
  name,
  x,
  y,
  size,
  color = '#cfcfcf'
}: {
  readonly name: InterfaceIcon;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly color?: string;
}) {
  return (
    <div data-icon style={{ left: x, top: y, transformOrigin: '50% 50%', lineHeight: 0 }}>
      <Icon name={name} size={size} color={color} />
    </div>
  );
}

function Photos({ card }: { readonly card: 1 | 2 }) {
  const [mono, tint] = card === 1 ? cinematicImages.findafewCards.slice(0, 2) : cinematicImages.findafewCards.slice(2);
  return (
    <>
      <img src={mono.src} width={mono.width} height={mono.height} alt="" loading={mono.loading} decoding="async" />
      <img
        src={tint.src}
        width={tint.width}
        height={tint.height}
        alt=""
        className="c"
        loading={tint.loading}
        fetchPriority="low"
        decoding="async"
      />
    </>
  );
}

/** A small picture with its grey under it. */
function Tinted({ src }: { readonly src: string }) {
  return (
    <>
      <img src={src} alt="" className="grey" decoding="async" />
      <img src={src} alt="" className="c" decoding="async" />
    </>
  );
}

function MainCard({ card, x, width }: { readonly card: 1 | 2; readonly x: number; readonly width: number }) {
  return (
    <div className="card" data-fill style={{ left: x, top: CARD_TOP, width, height: CARD_HEIGHT }}>
      <Photos card={card} />
      <div className="gl">
        <Tinted src={cinematicImages.findafewBodies[card - 1]} />
      </div>
    </div>
  );
}

function Rule({ rect: [x, y, width, height, name] }: { readonly rect: (typeof ruleRects)[number] }) {
  return <div className={name} data-fill style={{ left: x, top: y, width, height }} />;
}

function Avatar({ x, y, face }: Readonly<{ x: number; y: number; face: number }>) {
  const picture = {
    backgroundImage: `url("${cinematicImages.findafewFaces}")`,
    backgroundPosition: `${(face * 100) / 3}% 0`
  };
  return (
    <div className="fill avatar" data-icon style={{ left: x - 7, top: y - 7 }}>
      <div className="face grey" style={picture} />
      <div className="face c" style={picture} />
    </div>
  );
}

/** A number that rolls to its next value. */
function Count({ value }: { readonly value: number }) {
  const node = useRef<HTMLSpanElement>(null);
  const odometer = useRef<Odometer | null>(null);
  useLayoutEffect(() => {
    if (!node.current) return;
    odometer.current ??= createOdometer(node.current);
    odometer.current.set(String(value));
  }, [value]);
  return <span className="n" ref={node} />;
}

function Mark({ dot, className, style }: Readonly<{ dot: string; className?: string; style: CSSProperties }>) {
  return (
    <div className={className} style={{ width: 16, height: 16, borderRadius: 4, ...style }}>
      <svg width={16} height={16} viewBox="0 0 16 16">
        <path d="M6.7 8.3 5.4 0H16v7.1zM6.7 8.3 0 10.3V16h8.4z" fill="#fff" opacity=".07" />
        <path
          d="M6.7 8.3 5.3 2.2M6.7 8.3l6.4-1.1M6.7 8.3 2.1 10M6.7 8.3 8 13.9"
          fill="none"
          stroke="#f4f4f4"
          strokeWidth={1.25}
          strokeLinecap="round"
        />
        <circle cx={6.7} cy={8.3} r={1.35} fill={dot} stroke="#f4f4f4" strokeWidth={0.5} />
      </svg>
    </div>
  );
}

/** What each plan's button does, and what it says once done. An open plan takes you at once; the other asks first. */
const plans = [
  { card: 1, x: 133, width: 418, done: 'Joined', doneIcon: 'check', joins: true },
  { card: 2, x: 562, width: 295, done: 'Requested', doneIcon: 'clock', joins: false }
] as const;
const JOINED = /^(\d+)( joined • )(\d+)( left)$/;

function Plan({ plan, onPress }: { readonly plan: (typeof plans)[number]; readonly onPress?: () => void }) {
  const [done, setDone] = useState(false);
  const { card, x, width, joins } = plan;
  const within = (left: number, top: number) => left >= x && left <= x + width && top >= CARD_TOP && top < 491;
  const texts = textLayout.filter((text) => within(text.x, text.y));
  const title = texts.find(({ y }) => y === 348)?.text ?? '';
  const people = avatars.filter(([left, top]) => within(left, top));
  const [[buttonX, buttonY, buttonWidth, label, icon]] = interfaceButtons.filter(([left, top]) => within(left, top));
  const added = joins && done ? 1 : 0;
  return (
    <div className="plan">
      {/* The pointer answers to the card's place at rest, so its lower edge does not slip out from under it. */}
      <div className="plan-hit" style={{ left: x, top: CARD_TOP, width, height: CARD_HEIGHT }} />
      <div className="plan-lift">
        <MainCard card={card} x={x} width={width} />
        {ruleRects
          .filter(([left, top]) => within(left, top))
          .map((rect) => (
            <Rule key={rect[0]} rect={rect} />
          ))}
        {texts.map(({ key, text, style }) => {
          const joined = JOINED.exec(text);
          return (
            <div className="tx" key={key} style={style} aria-hidden="true">
              {joined ? (
                <>
                  <Count value={Number(joined[1]) + added} />
                  {joined[2]}
                  <Count value={Number(joined[3]) - added} />
                  {joined[4]}
                </>
              ) : (
                text
              )}
            </div>
          );
        })}
        <button
          type="button"
          className="btn"
          aria-label={label + ', ' + title}
          aria-pressed={done}
          style={{ left: buttonX, top: buttonY, width: buttonWidth, height: 23 }}
          onClick={(event) => {
            event.stopPropagation();
            setDone(!done);
            onPress?.();
          }}>
          <span className="bf" />
          <span className="bf c" />
          <span className="bt" aria-hidden="true">
            <span>
              <Icon name={icon} size={9} weight={2.4} />
              {label}
            </span>
            <span>
              <Icon name={plan.doneIcon} size={9} weight={2.8} />
              {plan.done}
            </span>
          </span>
        </button>
        {detailIcons
          .filter(([, left, top]) => within(left, top))
          .map(([name, left, top]) => (
            <ArtworkIcon key={left + ',' + top} name={name} x={left} y={top} size={9} />
          ))}
        <ArtworkIcon
          name={card === 1 ? 'ball' : 'laptop'}
          x={x + (card === 1 ? 14 : 13)}
          y={196}
          size={10}
          color="#fff"
        />
        {people.map(([left, top, face]) => (
          <Avatar key={left} x={left} y={top} face={face} />
        ))}
        {/* You, who has not added a photo yet. */}
        {joins && (
          <div
            className={'fill avatar you' + (done ? ' is-in' : '')}
            style={{ left: people[people.length - 1][0] + AVATAR_STEP - 7, top: 459, background: '#8a8a8a' }}>
            <div className="c" style={{ background: GREEN }} />
            <Icon name="user" size={8} color="#fff" weight={2.2} />
          </div>
        )}
      </div>
    </div>
  );
}

export function InterfaceArtwork({ onPress }: { readonly onPress?: () => void }) {
  const inPlan = (y: number) => y >= CARD_TOP && y < 491;
  return (
    <>
      <svg className="proc-blanks" width={ARTFIELD_WIDTH} height={ARTFIELD_HEIGHT} viewBox="0 0 960 511">
        {blank([11, 13, 16, 16, 4], HELD)}
        {railIcons.map(([, y]) => (
          <circle key={y} cx={18} cy={y} r={7} fill={HELD} />
        ))}
        {[
          [133, 38, 540, 23, 11.5],
          [679, 38, 117, 23, 11.5],
          [803, 38, 54, 23, 11.5]
        ].map((box) => blank(box, HOLDS))}
        {chipPositions.map(([x, width]) => (
          <rect data-chip key={x} x={x} y={82} width={width} height={14} rx={7} fill={HELD} />
        ))}
        {[
          [133, 184, 418, 307, 14],
          [562, 184, 295, 307, 14]
        ].map((box) => blank(box, HOLDS))}
        {[
          [482, 455, 56, 23, 11.5],
          [744, 455, 99, 23, 11.5]
        ].map((box) => blank(box, HELD))}
        {[
          [133, 500, 235, 40, 12],
          [378, 500, 235, 40, 12],
          [623, 500, 234, 40, 12]
        ].map((box) => blank(box, HOLDS))}
      </svg>
      {placeholders.map(([x, y, width, height]) => (
        <div className="ph" key={x + ',' + y} style={{ left: x, top: y, width, height }} />
      ))}
      <div
        className="fill"
        data-fill
        style={{ left: 6, top: 81, width: 25, height: 26, borderRadius: 8, background: '#1e1e1e' }}>
        <div className="c" style={{ background: HERE }} />
      </div>
      <div
        className="fill"
        data-fill
        style={{ left: 6, top: 87, width: 2, height: 14, borderRadius: 2, background: '#e8e8e8' }}>
        <div className="c" style={{ background: HERE_EDGE }} />
      </div>
      {[
        [133, 540],
        [679, 117],
        [803, 54]
      ].map(([x, width]) => (
        <div className="fill" key={x} data-fill style={{ left: x, top: 38, width, height: 23 }} />
      ))}
      {previews.map(([x, width], i) => (
        <div className="card peek" data-fill key={x} style={{ left: x, top: 500, width, height: 40 }}>
          <Tinted src={cinematicImages.findafewNext[i]} />
        </div>
      ))}
      {ruleRects
        .filter(([, y]) => !inPlan(y))
        .map((rect) => (
          <Rule key={rect[0] + ',' + rect[1]} rect={rect} />
        ))}
      <div className="fill" data-fill style={{ left: 11, top: 13, width: 16, height: 16, borderRadius: 4 }}>
        <Mark dot="#d0d0d0" style={{ background: '#6a6a6a' }} />
        <Mark
          className="c"
          dot={AMBER}
          style={{
            background:
              'conic-gradient(from 78deg at 42% 52%, #0a6e68 0 82deg, #078f80 0 172deg, #0d5f58 0 270deg, #0a9684 0)'
          }}
        />
      </div>
      {textLayout
        .filter(({ y }) => !inPlan(y))
        .map(({ key, text, style }) => (
          <div className="tx" key={key} style={style} aria-hidden="true">
            {text}
          </div>
        ))}
      {railIcons.map(([name, y]) => (
        <ArtworkIcon
          key={name}
          name={name}
          x={12}
          y={y - 6}
          size={12}
          color={name === 'compass' ? '#fff' : '#9a9a9a'}
        />
      ))}
      <ArtworkIcon name="search" x={142} y={44} size={10} color="#8d8d8d" />
      <ArtworkIcon name="updown" x={685} y={44} size={10} color="#a5a5a5" />
      <ArtworkIcon name="chev" x={782} y={45} size={9} color="#a5a5a5" />
      <ArtworkIcon name="sliders" x={811} y={44} size={10} />
      {filterIcons.map(([name, x]) => (
        <ArtworkIcon key={name} name={name} x={x} y={84} size={9} color="#bdbdbd" />
      ))}
      {[54, 407].map((y) => (
        <div
          className="badge"
          data-icon
          key={y}
          aria-hidden="true"
          style={{ left: 18.5, top: y, width: 9, height: 9, transformOrigin: '50% 50%' }}>
          2
          <div className="c" style={{ background: GREEN, color: '#fff' }}>
            2
          </div>
        </div>
      ))}
      {plans.map((plan) => (
        <Plan key={plan.card} plan={plan} onPress={onPress} />
      ))}
      <div className="proc-ripple" style={{ left: 482, top: 455 }} />
      <div className="proc-cur">
        <svg width={14} height={14} viewBox="0 0 14 14">
          <path
            d="M2 1.5v10.2l2.9-2.6 1.9 4.2 1.8-.8-1.9-4.1 3.9-.2z"
            fill="#fff"
            stroke="#000"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </>
  );
}
