import { type RefObject, useLayoutEffect, useRef } from 'react';

const FLOW_MS = 300;
const LEAVE_MS = 160;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Where a tile is drawn in the grid at this moment, wherever an earlier move has got to. */
interface Spot {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly transform: string;
  readonly opacity: string;
}

const px = (value: string | undefined) => (value ? parseFloat(value) || 0 : 0);

/**
 * The filter re-flows the wall: tiles that stay travel to their new places, tiles that go fade where they stood, and
 * the wall's height follows. All tiles stay in the document, so none loads its picture again. A second choice in the
 * middle of a move carries on from where each tile has got to. Call the returned function just before the change.
 */
export function useTileFlow(grid: RefObject<HTMLElement | null>, choice: string) {
  const from = useRef<{ spots: Map<HTMLElement, Spot>; height: number } | null>(null);
  const moves = useRef<Animation[]>([]);

  const settle = () => {
    for (const move of moves.current) move.cancel();
    moves.current = [];
    for (const tile of grid.current?.children ?? []) (tile as HTMLElement).removeAttribute('style');
  };

  const measure = () => {
    if (!grid.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const spots = new Map<HTMLElement, Spot>();
    for (const tile of grid.current.children as HTMLCollectionOf<HTMLElement>) {
      if (!tile.offsetWidth) continue;
      const { translate, transform, opacity } = getComputedStyle(tile);
      const [x, y] = translate.split(' ');
      spots.set(tile, {
        left: tile.offsetLeft + px(x),
        top: tile.offsetTop + px(y),
        width: tile.offsetWidth,
        height: tile.offsetHeight,
        transform,
        opacity
      });
    }
    from.current = { spots, height: grid.current.offsetHeight };
  };

  useLayoutEffect(() => {
    const before = from.current;
    from.current = null;
    if (!before || !grid.current) return;
    settle();
    const tiles = Array.from(grid.current.children) as HTMLElement[];
    const places = tiles.map((tile) => [tile.offsetLeft, tile.offsetTop] as const);
    const height = grid.current.offsetHeight;
    const flow = { duration: FLOW_MS, easing: EASE };

    if (height !== before.height) {
      moves.current.push(grid.current.animate({ height: [`${before.height}px`, `${height}px`] }, flow));
    }
    tiles.forEach((tile, i) => {
      const spot = before.spots.get(tile);
      if (tile.hidden) {
        if (!spot) return;
        const { left, top, width, height: tall } = spot;
        tile.style.cssText = `display:flex;position:absolute;z-index:-1;pointer-events:none;left:${left}px;top:${top}px;width:${width}px;height:${tall}px`;
        const leave = tile.animate(
          [
            { opacity: spot.opacity, scale: '1' },
            { opacity: 0, scale: '0.96' }
          ],
          { duration: LEAVE_MS, easing: 'ease-out', fill: 'forwards' }
        );
        leave.onfinish = () => {
          tile.removeAttribute('style');
          leave.cancel();
        };
        moves.current.push(leave);
        return;
      }
      if (!spot) {
        moves.current.push(
          tile.animate([{ offset: 0, opacity: 0, scale: '0.96' }], { ...flow, delay: FLOW_MS / 4, fill: 'backwards' })
        );
        return;
      }
      const [left, top] = places[i];
      // On a project's page in the animated version the tile also turns with the scroll: it ends as that has it.
      moves.current.push(
        tile.animate(
          [
            {
              offset: 0,
              translate: `${spot.left - left}px ${spot.top - top}px`,
              transform: spot.transform,
              opacity: spot.opacity
            }
          ],
          flow
        )
      );
    });
    // Nothing here depends on what was rendered but the choice itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choice]);

  useLayoutEffect(() => () => settle(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return measure;
}
