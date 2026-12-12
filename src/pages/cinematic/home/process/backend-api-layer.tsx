import { moduleHasApi, modules, TILE_HEIGHT, TILE_WIDTH } from './backend-geometry';
import { WINDOW_HEIGHT, WINDOW_WIDTH } from './geometry';

export function BackendApiLayer({ clipId }: { readonly clipId: string }) {
  return (
    <svg className="proc-api-blocks" width={WINDOW_WIDTH} height={WINDOW_HEIGHT}>
      <defs>
        <clipPath id={clipId}>
          <rect className="proc-api-clip" width={0} height={WINDOW_HEIGHT} />
        </clipPath>
      </defs>
      <g clipPath={'url(#' + clipId + ')'}>
        {modules.filter(moduleHasApi).map(({ name, routes, centerX, centerY }) => {
          const x = centerX - TILE_WIDTH / 2;
          const y = centerY - TILE_HEIGHT / 2;
          const gateway = name === 'realtime';
          const width = TILE_WIDTH - 28;
          const spacing = routes > 1 ? Math.min(6, width / (routes - 1)) : 0;
          const first = x + 14 + (width - spacing * (routes - 1)) / 2;
          return (
            <g key={name}>
              <rect
                x={x}
                y={y}
                width={TILE_WIDTH}
                height={TILE_HEIGHT}
                rx={8}
                fill={gateway ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.035)'}
                stroke={gateway ? '#cfcfcf' : '#444'}
              />
              {gateway ? (
                <>
                  <circle cx={x + 26} cy={centerY} r={8} fill="none" stroke="#fff" strokeWidth={1.4} />
                  <circle cx={x + 26} cy={centerY} r={2.6} fill="#fff" />
                  <text x={x + 44} y={centerY + 5} fill="#fff" fontSize={13}>
                    Socket.IO
                  </text>
                </>
              ) : (
                <>
                  {Array.from({ length: routes }, (_, i) => {
                    const x = (first + i * spacing).toFixed(1);
                    const tall = i % 5 === 0;
                    const height = tall ? 17 : 11;
                    return (
                      <line
                        key={i}
                        x1={x}
                        x2={x}
                        y1={centerY + 8 - height}
                        y2={centerY + 8 + height}
                        stroke={tall ? '#f2f2f2' : '#8a8a8a'}
                      />
                    );
                  })}
                  <text x={x + 12} y={y + 19} fill="#a0a0a0" fontSize={11.5}>
                    {routes}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
