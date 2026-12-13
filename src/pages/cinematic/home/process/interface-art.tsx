import type { CSSProperties } from 'react';

import { cinematicImages } from '@/assets/cinematic/images';
import { interfaceButtons, interfaceFilters, interfaceText } from '@/data/cinematic/home-interface';

import { Icon, type InterfaceIcon } from './icons';
import { ARTFIELD_HEIGHT, ARTFIELD_WIDTH, chipPositions } from './interface-layout';

const strokes = {
  fill: 'none',
  stroke: '#d8d8d8',
  strokeWidth: 0.9,
  pathLength: 1,
  strokeDasharray: 1,
  strokeDashoffset: 1
};
const wireRect = ([x, y, width, height, rx]: readonly number[]) => (
  <rect key={'rect' + x + ',' + y} {...strokes} x={x} y={y} width={width} height={height} rx={rx} />
);
const wireLine = (x1: number, y1: number, x2: number, y2: number) => (
  <line {...strokes} x1={x1} y1={y1} x2={x2} y2={y2} />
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
    ? { top: y, right: ARTFIELD_WIDTH - x, textAlign: 'right' }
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
  return { key: x + ',' + y, text, style: { ...placement, ...textStyle } };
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
const avatars = [
  [154, 466, '#c9c9c9,#5d5d5d'],
  [166, 466, '#ededed,#8e8e8e'],
  [582, 466, '#b5b5b5,#4f4f4f'],
  [594, 466, '#f2f2f2,#9a9a9a']
] as const;
const previews = [
  [133, 235, 2, '30% 40%', false],
  [378, 235, 1, '15% 30%', true],
  [623, 234, 1, '85% 35%', false]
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

function Photos({
  card,
  position,
  flip
}: {
  readonly card: 1 | 2;
  readonly position?: string;
  readonly flip?: boolean;
}) {
  const [mono, tint] = card === 1 ? cinematicImages.findafewCards.slice(0, 2) : cinematicImages.findafewCards.slice(2);
  const style = { objectPosition: position, transform: flip ? 'scaleX(-1)' : undefined };
  return (
    <>
      <img
        src={mono.src}
        width={mono.width}
        height={mono.height}
        alt=""
        loading={mono.loading}
        decoding="async"
        style={style}
      />
      <img
        src={tint.src}
        width={tint.width}
        height={tint.height}
        alt=""
        className="c"
        loading={tint.loading}
        fetchPriority="low"
        decoding="async"
        style={style}
      />
    </>
  );
}

function MainCard({ card, x, width }: { readonly card: 1 | 2; readonly x: number; readonly width: number }) {
  return (
    <div className="card" data-hover="" data-fill style={{ left: x, top: 184, width, height: 307 }}>
      <Photos card={card} />
      <div className="gr" />
      <div className="gl">
        <Photos card={card} />
        <i />
      </div>
    </div>
  );
}

export function InterfaceArtwork() {
  return (
    <>
      <svg className="proc-wires" width={ARTFIELD_WIDTH} height={ARTFIELD_HEIGHT} viewBox="0 0 960 511">
        {wireLine(37, 0, 37, 511)}
        {wireRect([11, 13, 16, 16, 4])}
        {railIcons.map(([, y]) => (
          <circle key={y} {...strokes} cx={18} cy={y} r={7} />
        ))}
        {[
          [133, 38, 540, 23, 11.5],
          [679, 38, 117, 23, 11.5],
          [803, 38, 54, 23, 11.5]
        ].map(wireRect)}
        {wireLine(113, 70, 880, 70)}
        {chipPositions.map(([x, width]) => (
          <rect data-chip key={x} {...strokes} x={x} y={82} width={width} height={14} rx={7} />
        ))}
        {wireLine(113, 110, 880, 110)}
        {[
          [133, 184, 418, 307, 14],
          [562, 184, 295, 307, 14],
          [482, 455, 56, 23, 11.5],
          [744, 455, 99, 23, 11.5]
        ].map(wireRect)}
        {wireLine(147, 408, 538, 408)}
        {wireLine(575, 408, 843, 408)}
        {[
          [133, 500, 235, 40, 12],
          [378, 500, 235, 40, 12],
          [623, 500, 234, 40, 12]
        ].map(wireRect)}
      </svg>
      {placeholders.map(([x, y, width, height]) => (
        <div className="ph" key={x + ',' + y} style={{ left: x, top: y, width, height }} />
      ))}
      <div
        className="fill"
        data-fill
        style={{ left: 6, top: 81, width: 25, height: 26, borderRadius: 8, background: '#1e1e1e' }}
      />
      <div
        className="fill"
        data-fill
        style={{ left: 6, top: 87, width: 2, height: 14, borderRadius: 2, background: '#e8e8e8' }}
      />
      {[
        [133, 540],
        [679, 117],
        [803, 54]
      ].map(([x, width]) => (
        <div className="fill" key={x} data-fill style={{ left: x, top: 38, width, height: 23 }} />
      ))}
      <MainCard card={1} x={133} width={418} />
      <MainCard card={2} x={562} width={295} />
      {previews.map(([x, width, card, position, flip]) => (
        <div className="card peek" data-hover="" data-fill key={x} style={{ left: x, top: 500, width, height: 40 }}>
          <Photos card={card} position={position} flip={flip} />
          <i />
        </div>
      ))}
      {ruleRects.map(([x, y, width, height, name]) => (
        <div className={name} data-fill key={x + ',' + y} style={{ left: x, top: y, width, height }} />
      ))}
      <div
        className="fill proc-ui-mark"
        data-fill
        style={{ left: 11, top: 13, width: 16, height: 16, borderRadius: 4 }}>
        <svg width={16} height={16} viewBox="0 0 16 16">
          <path d="M6.7 8.3 5.4 0H16v7.1zM6.7 8.3 0 10.3V16h8.4z" fill="#fff" opacity=".07" />
          <path
            d="M6.7 8.3 5.3 2.2M6.7 8.3l6.4-1.1M6.7 8.3 2.1 10M6.7 8.3 8 13.9"
            fill="none"
            stroke="#f4f4f4"
            strokeWidth={1.25}
            strokeLinecap="round"
          />
          <circle cx={6.7} cy={8.3} r={1.35} fill="currentColor" stroke="#f4f4f4" strokeWidth={0.5} />
        </svg>
      </div>
      {textLayout.map(({ key, text, style }) => (
        <div className="tx" key={key} style={style}>
          {text}
        </div>
      ))}
      {interfaceButtons.map(([x, y, width, label, icon]) => (
        <div className="btn" key={label} style={{ left: x, top: y, width, height: 23 }}>
          <div className="bf" />
          <div className="bt">
            <Icon name={icon} size={9} weight={2.4} />
            <span>{label}</span>
          </div>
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
      <ArtworkIcon name="updown" x={689} y={44} size={10} color="#a5a5a5" />
      <ArtworkIcon name="chev" x={782} y={45} size={9} color="#a5a5a5" />
      <ArtworkIcon name="sliders" x={811} y={44} size={10} />
      {filterIcons.map(([name, x]) => (
        <ArtworkIcon key={name} name={name} x={x} y={84} size={9} color="#bdbdbd" />
      ))}
      <ArtworkIcon name="shield" x={147} y={196} size={10} color="#fff" />
      <ArtworkIcon name="laptop" x={575} y={196} size={10} color="#fff" />
      {detailIcons.map(([name, x, y]) => (
        <ArtworkIcon key={x + ',' + y} name={name} x={x} y={y} size={9} />
      ))}
      {avatars.map(([x, y, gradient]) => (
        <div
          className="fill"
          key={x}
          data-icon
          style={{
            left: x - 7,
            top: y - 7,
            height: 14,
            width: 14,
            borderRadius: '50%',
            background: 'radial-gradient(circle at 40% 35%,' + gradient + ')',
            border: '1.5px solid #141414'
          }}
        />
      ))}
      {[54, 407].map((y) => (
        <div
          className="badge"
          data-icon
          key={y}
          style={{ left: 18.5, top: y, width: 9, height: 9, transformOrigin: '50% 50%' }}>
          2
        </div>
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
