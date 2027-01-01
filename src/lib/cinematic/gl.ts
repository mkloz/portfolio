/** A program whose uniforms are looked up once, by name; the browser may still be compiling it when this returns. */
export interface Program {
  begin(): void;
  /** Whether it is linked; asking does not make the browser wait. Throws once it is known that it will not be. */
  ready(): boolean;
  at(name: string): WebGLUniformLocation | null;
}

const GLSL = `#version 300 es
precision highp float;
precision highp int;
`;

export function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, GLSL + source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  const places = new Map<string, WebGLUniformLocation | null>();
  let linked = false;
  return {
    begin: () => gl.useProgram(program),
    ready() {
      if (linked) return true;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false;
      linked = gl.getProgramParameter(program, gl.LINK_STATUS);
      if (!linked) {
        const [log] = (gl.getAttachedShaders(program) ?? [])
          .map((shader) => gl.getShaderInfoLog(shader))
          .filter(Boolean);
        throw new Error(log ?? gl.getProgramInfoLog(program) ?? 'A shader did not link.');
      }
      // Asked for on the first drawing, each of them could hold up a frame in the middle of a movement.
      const count: number = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const name = gl.getActiveUniform(program, i)?.name;
        if (name) places.set(name, gl.getUniformLocation(program, name));
      }
      return linked;
    },
    at(name) {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      return places.get(name) ?? null;
    }
  };
}
