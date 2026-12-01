import { createEffect } from "remotion";

type Params = { amount: number };
type State = {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  texture: WebGLTexture;
  source: WebGLUniformLocation | null;
  amount: WebGLUniformLocation | null;
};

const vertexShader = `#version 300 es
layout(location=0) in vec2 position;
layout(location=1) in vec2 uv;
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }`;

const fragmentShader = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 color;
uniform sampler2D source;
uniform float amount;
void main() {
  vec2 centered = vUv * 2.0 - 1.0;
  vec2 warped = centered;
  warped.x *= 1.0 - amount * centered.y * centered.y;
  warped.y *= 1.0 - amount * centered.x * centered.x;
  vec2 uv = warped * 0.5 + 0.5;
  color = any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))
    ? vec4(0.0) : texture(source, uv);
}`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Unable to create monitor shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(
      gl.getShaderInfoLog(shader) ?? "Unable to compile monitor shader",
    );
  }
  return shader;
}

export const convexBarrelDistortion = createEffect<Params, State>({
  type: "midisprite.convex-barrel-distortion",
  label: "convexBarrelDistortion()",
  documentationLink: null,
  backend: "webgl2",
  calculateKey: ({ amount }) => `convex-barrel-${amount}`,
  schema: {
    amount: {
      type: "number",
      min: 0,
      max: 1,
      step: 0.01,
      default: 0.06,
      description: "Amount",
      hiddenFromList: false,
    },
  },
  validateParams: ({ amount }) => {
    if (!Number.isFinite(amount) || amount < 0 || amount > 1) {
      throw new RangeError("Monitor curvature must be between 0 and 1");
    }
  },
  setup: (target) => {
    const gl = target.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      stencil: false,
    });
    if (!gl) throw new Error("WebGL2 is required for monitor curvature");
    const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexShader);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShader);
    const program = gl.createProgram();
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    const texture = gl.createTexture();
    if (!program || !vao || !buffer || !texture) {
      throw new Error("Unable to initialize monitor curvature");
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(
        gl.getProgramInfoLog(program) ?? "Unable to link monitor shader",
      );
    }
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return {
      gl,
      program,
      vao,
      buffer,
      texture,
      source: gl.getUniformLocation(program, "source"),
      amount: gl.getUniformLocation(program, "amount"),
    };
  },
  apply: ({ state, source, width, height, params, flipSourceY }) => {
    const { gl } = state;
    gl.viewport(0, 0, width, height);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipSourceY);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, state.texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      source as TexImageSource,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(state.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, state.texture);
    if (state.source) gl.uniform1i(state.source, 0);
    if (state.amount) gl.uniform1f(state.amount, params.amount);
    gl.bindVertexArray(state.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(null);
  },
  cleanup: ({ gl, program, vao, buffer, texture }) => {
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteVertexArray(vao);
    gl.deleteProgram(program);
  },
});
