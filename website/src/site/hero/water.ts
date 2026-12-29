/**
 * The hero's "water": our own WebGL2 version of a pointer-driven wet reveal.
 *
 * Two layers of one scene, shot from the same camera, sit in one canvas: the room with the lights off, and the room with the candles lit. A small fluid field
 * (a half-float texture that is advected, diffused and dried every frame) records where the "hand" has been. Where the field is
 * wet the lit room shows through; at the edge of the wet it bends (refraction with a slight colour split) and catches a
 * highlight, so the reveal reads as a film of water rather than a mask. A fainter, slower "mark" remains after the water dries.
 * The hand is the pointer when there is one, and a slow scripted sweep when there is not (the intro, and now and then at idle),
 * so the page is alive on a phone as well.
 *
 * Needs WebGL2 with a renderable half-float target; returns null otherwise and the CSS photo stays as it is.
 */
type Vec = { x: number; y: number };

const VERT = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const STEP = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uField; uniform vec2 uPx, uA, uB; uniform float uAsp, uDt, uTime, uAmt, uRad;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec4 s = texture(uField, vUv);
  vec2 src = vUv - s.gb * uDt;
  vec4 a = texture(uField, src);
  float nb = (texture(uField, src + vec2(uPx.x, 0.)).r + texture(uField, src - vec2(uPx.x, 0.)).r + texture(uField, src + vec2(0., uPx.y)).r + texture(uField, src - vec2(0., uPx.y)).r) * .25;
  float r = mix(a.r, nb, .35);
  float n = vn(vUv * vec2(uAsp, 1.) * 9. + uTime * .12);
  r *= exp(-uDt * (.55 + .9 * n));
  vec2 v = a.gb * exp(-uDt * 2.2);
  v += (vec2(vn(vUv * 7. + uTime * .2), vn(vUv * 7. + 17. - uTime * .2)) - .5) * .02 * smoothstep(.1, .6, r);
  vec2 pa = (vUv - uA) * vec2(uAsp, 1.), ba = (uB - uA) * vec2(uAsp, 1.);
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
  vec2 d = pa - ba * t;
  float g = exp(-dot(d, d) / uRad);
  r += g * uAmt;
  v += g * (uB - uA) / max(uDt, 1e-3) * .25;
  r = min(r, 1.4);
  float mark = max(a.a * exp(-uDt * (.12 + .2 * n)), smoothstep(.3, .7, r));
  o = vec4(r, clamp(v, -1.5, 1.5), mark);
}`;

const COMP = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uField, uOff, uOn; uniform vec2 uPx, uImgSize, uView, uFocus;
vec2 cover(vec2 v){ float ra = uView.x / uView.y, ia = uImgSize.x / uImgSize.y; vec2 s = ra > ia ? vec2(1., ia / ra) : vec2(ra / ia, 1.); return (v - .5) * s + .5 + (uFocus - .5) * (1. - s); }
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
void main(){
  vec2 v = vec2(vUv.x, 1. - vUv.y);
  vec4 f = texture(uField, vUv);
  float h = f.r;
  float hx = texture(uField, vUv + vec2(uPx.x, 0.)).r - texture(uField, vUv - vec2(uPx.x, 0.)).r;
  float hy = texture(uField, vUv + vec2(0., uPx.y)).r - texture(uField, vUv - vec2(0., uPx.y)).r;
  float wet = smoothstep(.16, .5, h);
  float rev = max(wet, f.a * .5);
  vec2 off = vec2(hx, -hy) * .06;
  vec3 dark = texture(uOff, cover(v + off * .4)).rgb;
  dark = mix(vec3(lum(dark)), dark, .9) * .94;
  vec3 lit = vec3(texture(uOn, cover(v + off * 1.15)).r, texture(uOn, cover(v + off)).g, texture(uOn, cover(v + off * .85)).b);
  vec3 col = mix(dark, lit, rev);
  vec3 n = normalize(vec3(-vec2(hx, hy) * 6., 1.));
  vec3 L = normalize(vec3(-.45, .55, .7));
  float spec = pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 48.);
  float edge = smoothstep(.05, .3, h) * (1. - smoothstep(.55, .95, h));
  col += spec * edge * vec3(1., .93, .82) * .55;
  col *= 1. - smoothstep(.02, .2, h) * (1. - smoothstep(.2, .4, h)) * .18;
  o = vec4(col, 1.);
}`;

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram | null {
  const mk = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs);
  if (!a || !b) return null;
  const p = gl.createProgram()!; gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

export type Room = { off: string; on: string; offM: string; onM: string; focus: [number, number]; focusM: [number, number] };

export function startWater(canvas: HTMLCanvasElement, root: HTMLElement, room: Room): (() => void) | null {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
  const pStep = compile(gl, VERT, STEP), pComp = compile(gl, VERT, COMP);
  if (!pStep || !pComp) return null;
  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const us = { field: U(pStep, "uField"), px: U(pStep, "uPx"), a: U(pStep, "uA"), b: U(pStep, "uB"), asp: U(pStep, "uAsp"), dt: U(pStep, "uDt"), time: U(pStep, "uTime"), amt: U(pStep, "uAmt"), rad: U(pStep, "uRad") };
  const uc = { field: U(pComp, "uField"), off: U(pComp, "uOff"), on: U(pComp, "uOn"), px: U(pComp, "uPx"), size: U(pComp, "uImgSize"), view: U(pComp, "uView"), focus: U(pComp, "uFocus") };
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);

  // the room: two photographs from one camera (a portrait pair for tall screens), loaded together and swapped when the screen turns portrait or landscape
  const mkTex = () => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); return t; };
  const offTex = mkTex(), onTex = mkTex();
  let imgReady = false, imgW = 1, imgH = 1, portrait: boolean | null = null, focus = room.focus, gen = 0;
  const upload = (t: WebGLTexture, img: HTMLImageElement) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const load = (u: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.decoding = "async"; i.onload = () => res(i); i.onerror = () => rej(new Error("img")); i.src = u; });
  const chooseSet = () => {
    const p = canvas.clientHeight > canvas.clientWidth * 1.05;
    if (p === portrait) return; portrait = p;
    const my = ++gen, a = p ? room.offM : room.off, b = p ? room.onM : room.on;
    Promise.all([load(a), load(b)]).then(([ia, ib]) => {
      if (my !== gen || dead) return;
      upload(offTex, ia); upload(onTex, ib);
      imgW = ia.naturalWidth; imgH = ia.naturalHeight; focus = p ? room.focusM : room.focus; imgReady = true; kick();
    }).catch(() => { /* the CSS photo stays */ });
  };
  let dead = false;

  // the field: two half-float targets, ping-ponged
  let fw = 0, fh = 0, ping = 0;
  let tex: WebGLTexture[] = [], fb: WebGLFramebuffer[] = [];
  const freeField = () => { tex.forEach((t) => gl.deleteTexture(t)); fb.forEach((f) => gl.deleteFramebuffer(f)); tex = []; fb = []; };
  const makeField = (w: number, h: number): boolean => {
    freeField(); fw = w; fh = h; ping = 0;
    for (let i = 0; i < 2; i++) {
      const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      tex.push(t); fb.push(f);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return true;
  };
  let cw = 1, ch = 1;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    const k = Math.min(1, Math.sqrt(2.6e6 / (w * h))); w = Math.round(w * k); h = Math.round(h * k);
    if (w === cw && h === ch && fw) return true;
    cw = canvas.width = w; ch = canvas.height = h;
    return makeField(256, Math.max(64, Math.round(256 * h / w)));
  };
  if (!resize()) return null;
  chooseSet();

  // the hand: the pointer when there is one, a scripted sweep otherwise
  const hand: Vec = { x: .5, y: .5 }, prev: Vec = { x: .5, y: .5 }, user: Vec & { t: number } = { x: .5, y: .5, t: -1e9 };
  let pass = { t0: -1e9, dur: 1, dir: 1, y0: .5 }, nextIdle = 0, wasActive = false;
  const startPass = (now: number, dur: number) => {
    const n = Math.floor(now * 7.3);
    pass = { t0: now, dur, dir: n % 2 ? 1 : -1, y0: .4 + .2 * (((Math.sin(n * 12.9898) * 43758.5453) % 1 + 1) % 1) };
    nextIdle = now + dur + 8 + (n % 5);
  };
  const scripted = (now: number): Vec | null => {
    const tt = (now - pass.t0) / pass.dur; if (tt < 0 || tt > 1) return null;
    const e = tt * tt * (3 - 2 * tt);
    return { x: pass.dir > 0 ? .08 + .84 * e : .92 - .84 * e, y: pass.y0 + .17 * Math.sin(tt * 7.5 + pass.y0 * 9) };
  };
  const onMove = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width, y = 1 - (ev.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    user.x = x; user.y = y; user.t = performance.now() / 1000;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  const onIntro = () => startPass(performance.now() / 1000 + .25, 3.6);
  if (document.documentElement.dataset.intro === "1") onIntro(); else window.addEventListener("22n-intro", onIntro, { once: true });

  // loop
  let raf = 0, last = 0, visible = true, drawn = false;
  const t00 = performance.now() / 1000;
  const frame = () => {
    raf = 0;
    if (!visible || document.hidden || !imgReady) return;
    const now = performance.now() / 1000;
    const dt = Math.min(.033, Math.max(.001, last ? now - last : .016)); last = now;
    if (now > nextIdle && now - user.t > 4 && nextIdle > 0) startPass(now, 4);
    if (nextIdle === 0) nextIdle = now + 6;
    let target: Vec | null = null;
    if (now - user.t < 2.5) target = user; else target = scripted(now);
    let amt = 0;
    prev.x = hand.x; prev.y = hand.y;
    if (target) {
      if (!wasActive) { hand.x = prev.x = target.x; hand.y = prev.y = target.y; }
      else { const k = Math.min(1, dt * 14); hand.x += (target.x - hand.x) * k; hand.y += (target.y - hand.y) * k; }
      const sp = Math.hypot(hand.x - prev.x, hand.y - prev.y) / dt;
      if (wasActive && sp > .01) amt = Math.min(.5, .12 + sp * .35) * dt * 60 * .5;
    }
    wasActive = !!target;

    gl.viewport(0, 0, fw, fh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb[1 - ping]);
    gl.useProgram(pStep);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[ping]); gl.uniform1i(us.field, 0);
    gl.uniform2f(us.px, 1 / fw, 1 / fh); gl.uniform2f(us.a, prev.x, prev.y); gl.uniform2f(us.b, hand.x, hand.y);
    gl.uniform1f(us.asp, cw / ch); gl.uniform1f(us.dt, dt); gl.uniform1f(us.time, now - t00); gl.uniform1f(us.amt, amt); gl.uniform1f(us.rad, .0035);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ping = 1 - ping;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
    gl.useProgram(pComp);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[ping]); gl.uniform1i(uc.field, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, offTex); gl.uniform1i(uc.off, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, onTex); gl.uniform1i(uc.on, 2);
    gl.uniform2f(uc.px, 1 / fw, 1 / fh); gl.uniform2f(uc.size, imgW, imgH); gl.uniform2f(uc.view, cw, ch); gl.uniform2f(uc.focus, focus[0], focus[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!drawn) { drawn = true; canvas.classList.add("is-live"); }
    raf = requestAnimationFrame(frame);
  };
  function kick() { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }, { threshold: 0 });
  io.observe(root);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener("visibilitychange", onVis);
  let rz = 0;
  const ro = new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { resize(); chooseSet(); kick(); }); });
  ro.observe(canvas);
  const onLost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; visible = false; canvas.classList.remove("is-live"); };
  canvas.addEventListener("webglcontextlost", onLost);
  kick();

  return () => {
    cancelAnimationFrame(raf); cancelAnimationFrame(rz); raf = 0; visible = false;
    window.removeEventListener("pointermove", onMove); window.removeEventListener("22n-intro", onIntro);
    document.removeEventListener("visibilitychange", onVis); canvas.removeEventListener("webglcontextlost", onLost);
    io.disconnect(); ro.disconnect(); dead = true; gen++;
    // free what we made, but do not lose the context itself: React (dev) mounts, unmounts and mounts again on the same canvas, and a lost context cannot be reused
    freeField(); gl.deleteTexture(offTex); gl.deleteTexture(onTex); gl.deleteProgram(pStep); gl.deleteProgram(pComp); gl.deleteVertexArray(vao);
  };
}
