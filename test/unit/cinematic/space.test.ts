import { describe, expect, it, vi } from 'vitest';

import { LIGHT, type Matrix, Pile } from '@/components/space/pile';
import { airView, placed } from '@/components/space/views';
import { createProgram } from '@/lib/cinematic/gl';
import { createViewport, fitStage } from '@/lib/cinematic/stage';

const geometry = fitStage(createViewport(1920, 940));

/** Where in the window a point of a view is seen, in CSS pixels. */
function seen(view: Matrix, [x, y, z]: readonly [number, number, number]) {
  const [across, down, , far] = [0, 1, 2, 3].map((i) => view[i] * x + view[4 + i] * y + view[8 + i] * z + view[12 + i]);
  const { width, height } = geometry.viewport;
  return { x: ((across / far + 1) * width) / 2, y: ((1 - down / far) * height) / 2 };
}

describe('the space behind the film', () => {
  it('keeps the stage where it is while the viewer leans, and moves what is far behind it', () => {
    const corner = { x: geometry.offsetX, y: geometry.offsetY };
    for (const [x, y] of [
      [0, 0],
      [150, -110]
    ]) {
      const at = seen(airView(geometry, x, y), [-720, -450, 0]);
      expect(at.x).toBeCloseTo(corner.x, 2);
      expect(at.y).toBeCloseTo(corner.y, 2);
    }
    const middle = { x: geometry.viewport.width / 2, y: geometry.viewport.height / 2 };
    expect(seen(airView(geometry, 0, 0), [0, 0, -1400])).toEqual({
      x: expect.closeTo(middle.x, 2),
      y: expect.closeTo(middle.y, 2)
    });
    // From the right, what is behind the middle of the window is seen farther to the right.
    expect(seen(airView(geometry, 100, 0), [0, 0, -1400]).x).toBeCloseTo(middle.x + 50 * geometry.scale, 2);
  });

  it('turns a thing about its own middle, and turns the light the other way', () => {
    const air = airView(geometry, 0, 0);
    const { view, light } = placed(air, [200, 100, -300], [0, 0, Math.PI / 2]);
    expect(seen(view, [0, 0, 0])).toEqual({
      x: expect.closeTo(seen(air, [200, 100, -300]).x, 2),
      y: expect.closeTo(seen(air, [200, 100, -300]).y, 2)
    });
    // A quarter turn in its own plane: what was to its right is now below it.
    const [right, below] = [seen(view, [50, 0, 0]), seen(air, [200, 150, -300])];
    expect(right.x).toBeCloseTo(below.x, 1);
    expect(right.y).toBeCloseTo(below.y, 1);
    expect(light[2]).toBeCloseTo(LIGHT[2]);
    expect(light[0]).toBeCloseTo(LIGHT[1]);
  });

  it('draws what follows in one go while it is of one kind and seen through one camera', () => {
    const pile = new Pile();
    const air = airView(geometry, 0, 0);
    const sheet = { x: 0, y: 0, z: 0, width: 10, height: 10, corner: 1, tone: 1, alpha: 1 };
    pile.open(air);
    pile.sheet(sheet);
    pile.sheet(sheet);
    pile.sheet({ ...sheet, alpha: 0 });
    pile.block({ ...sheet, tall: 2, bevel: 1 });
    pile.view = placed(air, [0, 0, -100], [0, 0, 0]).view;
    pile.block({ ...sheet, tall: 2, bevel: 1 });
    expect(pile.runs.map(({ kind, from, to }) => [kind, from, to])).toEqual([
      ['sheets', 0, 2],
      ['blocks', 0, 1],
      ['blocks', 1, 2]
    ]);
    pile.open(air);
    expect(pile.runs).toEqual([]);
    expect(pile.sheets.count).toBe(0);
  });
});

describe('a program for the graphics card', () => {
  const card = (parallel: boolean) => {
    const status = { done: !parallel, linked: true };
    const gl = {
      VERTEX_SHADER: 1,
      FRAGMENT_SHADER: 2,
      LINK_STATUS: 3,
      ACTIVE_UNIFORMS: 5,
      getExtension: () => (parallel ? { COMPLETION_STATUS_KHR: 4 } : null),
      createProgram: () => ({}),
      createShader: (type: number) => ({ type }),
      shaderSource: vi.fn(),
      compileShader: vi.fn(),
      attachShader: vi.fn(),
      deleteShader: vi.fn(),
      linkProgram: vi.fn(),
      useProgram: vi.fn(),
      getProgramParameter: (_: unknown, what: number) => ({ 3: status.linked, 4: status.done, 5: 1 })[what],
      getActiveUniform: () => ({ name: 'uView' }),
      getAttachedShaders: () => [{}],
      getShaderInfoLog: () => 'a word it does not know',
      getProgramInfoLog: () => '',
      getUniformLocation: vi.fn((_: unknown, name: string) => ({ name }))
    };
    return { status, gl, program: createProgram(gl as unknown as WebGL2RenderingContext, 'one', 'two') };
  };

  it('is not waited for while the browser compiles it', () => {
    const { status, program, gl } = card(true);
    expect(program.ready()).toBe(false);
    status.done = true;
    expect(program.ready()).toBe(true);
    // Its uniforms are looked up then and there, and not in the middle of a movement.
    expect(gl.getUniformLocation).toHaveBeenCalledOnce();
    program.begin();
    expect(gl.useProgram).toHaveBeenCalledOnce();
    program.at('uView');
    program.at('uView');
    expect(gl.getUniformLocation).toHaveBeenCalledOnce();
  });

  it('says why it cannot be used', () => {
    const { status, program } = card(false);
    status.linked = false;
    expect(() => program.ready()).toThrow('a word it does not know');
  });
});
