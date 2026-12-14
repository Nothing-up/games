/**
 * Drake's World: the sea, drawn by the graphics card (look-and-feel plan, phase 4, 26 November).
 *
 * A second canvas under the game's own. It draws only water; land, ships, effects and the panels stay on the canvas
 * above, which is left clear where the sea shows. One small program runs for every pixel of sea, and is given:
 * - the chart: each tile's depth, and how far each bit of water lies from land (view/coast.ts);
 * - the time, the camera and the zoom; the wind (waves run downwind, whitecaps in a blow);
 * - the wakes, painted each frame into a quarter-size picture of the screen (view/fx.ts), which it turns into foam;
 * - the fog the game keeps, so unseen water lies darker and stiller;
 * - the light of the hour (view/light.ts): where the sun or moon is, and its colour.
 *
 * Without WebGL, or if the card drops the context, `ok` goes false and the game draws today's sea instead.
 */
import type { GameMap } from '../sim/map.ts';
import { depthOf, type Shores } from './coast.ts';

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform vec4 uCam;          // world x, y, w, h of the view
uniform vec2 uMapPx;        // the chart's size in world pixels
uniform vec4 uShoreBox;     // world x, y, w, h the shore picture covers
uniform sampler2D uDepth;   // r: depth, a tile a pixel
uniform sampler2D uShore;   // r: distance from land / 4 tiles, g: land field
uniform sampler2D uFog;     // a: fog, a tile a pixel
uniform sampler2D uWake;    // a: wake foam, a quarter of the screen
uniform vec2 uWakePx;       // one of its pixels, in screen fractions
uniform sampler2D uOcean;   // the painted ocean tile
uniform vec2 uOceanPx;      // its size in world pixels
uniform float uTime;
uniform vec3 uWind;         // the way it blows (x, y) and its strength
uniform vec3 uSun;          // toward the sun or moon (x, y, z)
uniform vec3 uSunCol;
uniform float uNight;
uniform float uTint;        // the hour's warmth, 0 to 1

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }

// a few long swells running downwind, and a chop across them; returns the slope (dh/dx, dh/dy)
vec2 slope(vec2 p, float calm) {
  vec2 w = length(uWind.xy) > 0.001 ? normalize(uWind.xy) : vec2(1.0, 0.0);
  float k = 0.35 + uWind.z;
  vec2 g = vec2(0.0);
  vec2 d; float f, a, ph;
  d = rot(w, 0.25);  f = 0.021; a = 0.55 * k; ph = dot(d, p) * f - uTime * 1.05; g += d * f * a * cos(ph);
  d = rot(w, -0.4);  f = 0.033; a = 0.35 * k; ph = dot(d, p) * f - uTime * 1.4 + 1.7; g += d * f * a * cos(ph);
  d = rot(w, 0.9);   f = 0.061; a = 0.16 * k; ph = dot(d, p) * f - uTime * 2.1 + 4.1; g += d * f * a * cos(ph);
  d = rot(w, -1.3);  f = 0.097; a = 0.08;     ph = dot(d, p) * f - uTime * 2.9 + 2.3; g += d * f * a * cos(ph);
  // small ripples, broken up
  float n1 = noise(p * 0.045 + w * uTime * 0.6), n2 = noise(p * 0.045 + vec2(17.0, 3.0) + w * uTime * 0.6);
  g += (vec2(n1, n2) - 0.5) * 0.05;
  return g * calm * 12.0;
}

void main() {
  vec2 world = uCam.xy + vUv * uCam.zw;
  if (world.x < 0.0 || world.y < 0.0 || world.x > uMapPx.x || world.y > uMapPx.y) {
    gl_FragColor = vec4(0.035, 0.094, 0.149, 1.0);
    return;
  }
  vec2 tuv = world / uMapPx;
  float depth = texture2D(uDepth, tuv).r;
  vec2 shore = texture2D(uShore, (world - uShoreBox.xy) / uShoreBox.zw).rg;
  float dist = shore.r * 4.0;          // tiles from land
  float fog = texture2D(uFog, tuv).a;  // 0 seen, 0.41 explored, 0.87 never seen
  float calm = 1.0 - fog * 0.85;

  vec2 g = slope(world, calm);
  vec3 n = normalize(vec3(-g, 1.0));

  // colour by depth, paling toward the beach
  vec3 deep = vec3(0.06, 0.2, 0.3), mid = vec3(0.09, 0.31, 0.4), shal = vec3(0.16, 0.5, 0.53), beach = vec3(0.45, 0.7, 0.62);
  vec3 c = mix(deep, mid, smoothstep(0.0, 0.45, depth));
  c = mix(c, shal, smoothstep(0.3, 0.6, depth));
  c = mix(c, beach, (1.0 - smoothstep(0.0, 0.9, dist)) * 0.75);
  // the painted tile under it all, mirrored so it never shows a seam
  vec2 o = world / uOceanPx;
  o = abs(fract(o * 0.5) * 2.0 - 1.0);
  // only its broad light and shade: its painted crests, clipped, would read as foam where there is none
  float paint = min(dot(texture2D(uOcean, o).rgb, vec3(0.33)), 0.42);
  c *= 0.9 + 0.35 * (paint - 0.28);

  // light: the slope toward the sun, and a glint where the surface mirrors it
  vec3 sun = normalize(uSun);
  float diff = 0.78 + 0.32 * dot(n, sun);
  vec3 h = normalize(sun + vec3(0.0, 0.0, 1.0));
  float glint = pow(max(dot(n, h), 0.0), 260.0) * (0.55 + 0.45 * uWind.z) * calm;
  c = c * diff + uSunCol * glint * 0.5;
  c += uSunCol * 0.05 * uTint;

  // foam: bands rolling in to the beach, white at the waterline
  float band = sin(dist * 7.0 - uTime * 1.7 + noise(world * 0.02) * 3.0);
  float shoreFoam = smoothstep(0.55, 1.0, band) * (1.0 - smoothstep(0.15, 1.3, dist)) * (0.5 + 0.5 * noise(world * 0.06 + uTime * 0.3));
  shoreFoam += 1.0 - smoothstep(0.02, 0.22, dist);
  // white water on reefs
  float reef = smoothstep(0.6, 0.72, depth) * (1.0 - smoothstep(0.72, 0.9, depth));
  float reefFoam = reef * smoothstep(0.45, 0.8, noise(world * 0.07 + vec2(uTime * 0.8, 0.0)));
  // whitecaps out at sea in a blow
  // small and few: the product of two noises only now and then comes near one
  float caps = smoothstep(0.84, 0.95, noise(world * 0.05 - uWind.xy * uTime * 1.2) * noise(world * 0.013 + vec2(7.0, 2.0)) + uWind.z * 0.08) * smoothstep(0.6, 1.0, uWind.z) * smoothstep(1.5, 3.0, dist);
  // wakes
  // softened over its neighbours, so its quarter-size pixels never show
  // (its strokes are white on clear, and arrive un-premultiplied: how much was painted is the alpha, not the colour)
  float wake = (texture2D(uWake, vUv).a * 2.0 + texture2D(uWake, vUv + vec2(uWakePx.x, 0.0)).a + texture2D(uWake, vUv - vec2(uWakePx.x, 0.0)).a
    + texture2D(uWake, vUv + vec2(0.0, uWakePx.y)).a + texture2D(uWake, vUv - vec2(0.0, uWakePx.y)).a) / 6.0;
  float foam = clamp(shoreFoam * 0.8 + reefFoam * 0.7 + caps * 0.3 + wake * 0.75, 0.0, 1.0) * calm;
  c = mix(c, vec3(0.86, 0.93, 0.95) * (0.7 + 0.3 * diff), foam * 0.85);

  // night: darker, and the moon's colour on the water
  c *= mix(1.0, 0.55, uNight);
  // unseen water lies darker
  c *= 1.0 - fog * 0.35;
  gl_FragColor = vec4(c, 1.0);
}`;

export interface SeaLight { sun: [number, number, number]; color: [number, number, number]; night: number; tint: number }

export class Sea {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext | null = null;
  ok = false;
  /** Where the wakes are painted each frame: a quarter of the screen. */
  wake: HTMLCanvasElement;
  wctx: CanvasRenderingContext2D;
  private prog: WebGLProgram | null = null;
  private tex: Record<string, WebGLTexture> = {};
  private loc: Record<string, WebGLUniformLocation | null> = {};
  private shoreBox: [number, number, number, number] = [0, 0, 1, 1];
  private mapPx: [number, number] = [1, 1];
  private oceanPx: [number, number] = [256, 256];
  private hasOcean = false;
  scale = 1;

  constructor(under: HTMLCanvasElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'sea';
    under.parentElement?.insertBefore(this.canvas, under);
    this.wake = document.createElement('canvas');
    // kept in ordinary memory, so handing it to the card each frame is a plain copy, not a read back from the card
    this.wctx = this.wake.getContext('2d', { willReadFrequently: true })!;
    try {
      const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' }) as WebGLRenderingContext | null;
      if (!gl) return;
      this.gl = gl;
      this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
      this.prog = this.build(gl);
      if (!this.prog) return;
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(this.prog, 'aPos');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(this.prog);
      for (const u of ['uCam', 'uMapPx', 'uShoreBox', 'uDepth', 'uShore', 'uFog', 'uWake', 'uOcean', 'uOceanPx', 'uTime', 'uWind', 'uSun', 'uSunCol', 'uNight', 'uTint', 'uWakePx']) this.loc[u] = gl.getUniformLocation(this.prog, u);
      ['uDepth', 'uShore', 'uFog', 'uWake', 'uOcean'].forEach((u, i) => { gl.uniform1i(this.loc[u], i); this.tex[u] = this.texture(i); });
      // a plain grey until the painted tile loads
      gl.activeTexture(gl.TEXTURE4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([90, 90, 90, 255]));
      this.ok = true;
    } catch {
      this.ok = false;
    }
  }

  private build(gl: WebGLRenderingContext): WebGLProgram | null {
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[drake sea]', gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!v || !f) return null;
    const p = gl.createProgram()!;
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[drake sea]', gl.getProgramInfoLog(p)); return null; }
    return p;
  }

  private texture(unit: number): WebGLTexture {
    const gl = this.gl!;
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** A new chart: its depths and its shores. */
  setChart(m: GameMap, s: Shores) {
    const gl = this.gl;
    if (!gl || !this.ok) return;
    this.mapPx = [m.pw, m.ph];
    const depth = new Uint8Array(m.w * m.h * 4);
    for (let i = 0; i < m.tiles.length; i++) { depth[i * 4] = Math.round(depthOf(m.tiles[i]) * 255); depth[i * 4 + 3] = 255; }
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, depth);
    const { gw, gh, step, ox, oy } = s.landField;
    const shore = new Uint8Array(gw * gh * 4);
    for (let i = 0; i < gw * gh; i++) {
      shore[i * 4] = Math.round((s.dist[i] / 4) * 255);
      shore[i * 4 + 1] = Math.round(Math.max(0, Math.min(1, s.landField.f[i])) * 255);
      shore[i * 4 + 3] = 255;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, shore);
    // texel centres sit on the grid points, so the picture covers half a step beyond them each side
    this.shoreBox = [ox - step / 2, oy - step / 2, gw * step, gh * step];
  }

  /** The painted ocean tile, once its picture has loaded. */
  setOcean(img: HTMLImageElement) {
    const gl = this.gl;
    if (!gl || !this.ok || !img.naturalWidth || this.hasOcean) return;
    gl.activeTexture(gl.TEXTURE4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    this.oceanPx = [img.naturalWidth * 2, img.naturalHeight * 2];
    this.hasOcean = true;
  }

  /** Match the stage: css pixels times the screen's density, held to 1.5 so the card is not asked too much. */
  resize(cssW: number, cssH: number, dpr: number) {
    const k = Math.min(dpr, 1.5) * this.scale;
    const w = Math.max(1, Math.round(cssW * k)), h = Math.max(1, Math.round(cssH * k));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const ww = Math.max(1, Math.round(cssW / 4)), wh = Math.max(1, Math.round(cssH / 4));
    if (this.wake.width !== ww || this.wake.height !== wh) { this.wake.width = ww; this.wake.height = wh; }
  }

  draw(cam: { x: number; y: number; w: number; h: number }, fog: HTMLCanvasElement, time: number, wind: { a: number; k: number } | undefined, light: SeaLight) {
    const gl = this.gl;
    if (!gl || !this.ok) return;
    if (gl.isContextLost()) { this.ok = false; return; }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    // the fog changes slowly: every fourth frame is enough
    if (this.frame++ % 4 === 0) { gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fog); }
    gl.activeTexture(gl.TEXTURE3);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.wake);
    const L = this.loc;
    gl.uniform4f(L.uCam, cam.x, cam.y, cam.w, cam.h);
    gl.uniform2f(L.uMapPx, this.mapPx[0], this.mapPx[1]);
    gl.uniform4f(L.uShoreBox, ...this.shoreBox);
    gl.uniform2f(L.uOceanPx, this.oceanPx[0], this.oceanPx[1]);
    gl.uniform1f(L.uTime, time % 10000);
    const k = wind?.k ?? 0;
    gl.uniform3f(L.uWind, Math.cos(wind?.a ?? 0), Math.sin(wind?.a ?? 0), k);
    gl.uniform3f(L.uSun, ...light.sun);
    gl.uniform3f(L.uSunCol, ...light.color);
    gl.uniform1f(L.uNight, light.night);
    gl.uniform1f(L.uTint, light.tint);
    gl.uniform2f(L.uWakePx, 1 / this.wake.width, 1 / this.wake.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private frame = 0;

  /** World pixels to the wake picture's pixels. */
  wakeTransform(cam: { x: number; y: number; w: number; h: number }) {
    const sx = this.wake.width / cam.w, sy = this.wake.height / cam.h;
    this.wctx.setTransform(sx, 0, 0, sy, -cam.x * sx, -cam.y * sy);
  }

  dispose() { this.canvas.remove(); }
}

