import { pipelineGates } from '@/data/cinematic/home-process';

export function Data() {
  return (
    <>
      {['M76 37H92Q99 37 99 44V69Q99 76 106 76H117', 'M76 123H92Q99 123 99 116V91Q99 84 106 84H117'].map((d) => (
        <g key={d}>
          <path d={d} />
          <path className="build-trace" d={d} pathLength="1" strokeWidth="2.5" />
        </g>
      ))}
      {(
        [
          ['User', 8, 6, 68],
          ['Group', 8, 92, 68],
          ['GroupMember', 117, 35, 115]
        ] as const
      ).map(([name, x, y, w], i) => (
        <g key={name} transform={'translate(' + x + ' ' + y + ')'}>
          <rect width={w} height={i === 2 ? 90 : 62} rx="4" />
          {i === 2 && <rect className="build-fill" width={w} height="22" rx="3" />}
          <path d={'M0 22H' + w} />
          <text
            className={i === 2 ? 'build-ink' : undefined}
            x="8"
            y="15"
            fill="currentColor"
            stroke="none"
            fontSize="12">
            {name}
          </text>
          {Array.from({ length: i === 2 ? 4 : 2 }, (_, row) => (
            <g key={row} transform={'translate(9 ' + (34 + row * 14) + ')'}>
              <circle r="2" cx="2" fill="currentColor" />
              <path d={'M11 0H' + w * (row % 2 ? 0.48 : 0.68)} strokeWidth="2.5" opacity=".55" />
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

const members = Array.from({ length: 6 }, (_, i) => {
  const angle = (i * Math.PI) / 3;
  return { x: 120 + Math.cos(angle) * 77, y: 80 + Math.sin(angle) * 77 };
});
export function Backend() {
  return (
    <>
      {members.map(({ x, y }, i) =>
        members
          .slice(i + 1)
          .map((other, j) => (
            <line
              className="build-pair"
              key={i + '-' + j}
              x1={x}
              y1={y}
              x2={other.x}
              y2={other.y}
              opacity={i === 0 ? 1 : 0.4}
            />
          ))
      )}
      <line
        className="build-trace"
        x1={members[0].x}
        y1={members[0].y}
        x2={members[2].x}
        y2={members[2].y}
        pathLength="1"
        strokeWidth="2"
      />
      {members.map(({ x, y }, i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="10" fill="#090909" />
          <circle cx={x} cy={y} r={i === 0 ? 7 : 3} fill="currentColor" />
          {(i === 0 || i === 2) && <circle className="build-fill" cx={x} cy={y} r="10" />}
        </g>
      ))}
    </>
  );
}

export function Interface() {
  return (
    <>
      <rect x="6" y="13" width="228" height="134" rx="6" />
      <path className="build-trace" d="M6 31V19Q6 13 12 13H228Q234 13 234 19V31" strokeWidth="2" pathLength="1" />
      <path d="M6 31H234M25 31V147M40 46H105" />
      {[14, 20, 26].map((x) => (
        <circle key={x} cx={x} cy="22" r="1" fill="currentColor" />
      ))}
      {[43, 54, 65, 135].map((y) => (
        <circle key={y} cx="15" cy={y} r="2.5" />
      ))}
      <text x="40" y="64" fill="currentColor" stroke="none" fontSize="11">
        Open plans
      </text>
      {[
        [40, 100],
        [146, 73]
      ].map(([x, w]) => (
        <g key={x} transform={'translate(' + x + ' 71)'}>
          <rect width={w} height="64" rx="3" />
          <path d={'M0 31H' + w + 'M1 1L' + (w - 1) + ' 31M1 31L' + (w - 1) + ' 1'} opacity=".55" />
          <path d="M6 40H39M6 46H27" strokeWidth="2" />
          <rect x={w - 24} y="52" width="18" height="7" rx="3.5" fill="currentColor" />
        </g>
      ))}
      <image
        className="build-screen"
        href="/project-media/findafew/findafew-dark-480.webp"
        x="7"
        y="32"
        width="226"
        height="114"
        preserveAspectRatio="xMidYMin slice"
      />
    </>
  );
}

export function Ship() {
  return (
    <>
      <path d="M14 80H96M124 80H180Q188 80 188 72V50Q188 42 196 42H219M180 80Q188 80 188 88V110Q188 118 196 118H219" />
      {pipelineGates.map(([name], i) => (
        <g key={name} transform={'translate(0 ' + (14 + i * 22) + ')'}>
          <path
            d={
              'M25 ' +
              (66 - i * 22) +
              ' C60 ' +
              (66 - i * 22) +
              ' 53 0 88 0 H103 M117 0 H126 C158 0 151 ' +
              (66 - i * 22) +
              ' 178 ' +
              (66 - i * 22)
            }
            opacity=".7"
          />
          <circle cx="110" r="7" fill="var(--background)" />
          <circle className="build-fill" cx="110" r="7" />
          <path className="build-ink" d="M107 0L109 2L113 -2" strokeWidth="1.5" />
        </g>
      ))}
      <circle cx="14" cy="80" r="5" fill="currentColor" />
      <path
        className="build-trace"
        d="M14 80H96 M124 80H180Q188 80 188 72V50Q188 42 196 42H219"
        pathLength="1"
        strokeWidth="2"
      />
      <path
        className="build-trace"
        d="M14 80H96 M124 80H180Q188 80 188 88V110Q188 118 196 118H219"
        pathLength="1"
        strokeWidth="2"
      />
      {[42, 118].map((y) => (
        <rect key={y} x="215" y={y - 7} width="14" height="14" rx="2" fill="currentColor" />
      ))}
    </>
  );
}
