"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import "./loader.css";

/**
 * Loading screen: a paper plate grows out of the dark, and ink drops gather into our "O" (the Redmarsh O) as the percent climbs.
 * The O settles, its counter opens and widens until it is the whole page. Once per visit; skipped for reduced motion.
 * The mark is a small WebGL shader of our own (metaball drops that spiral out of a bud and melt into the real glyph). No WebGL: a plain ring.
 */
// The admin panel is a tool, not a storefront: it never shows the intro.
export default function Loader() {
  const path = usePathname();
  if (path?.startsWith("/admin")) return null;
  return <LoaderInner />;
}

const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
// 12 drops (6 big, 6 small) leave a central bud one after another, twist out to a ring, then the ring melts into the O glyph.
const FRAG = `precision highp float;
uniform vec2 uRes; uniform float uT; uniform float uGlyph; uniform sampler2D uTex;
float sm(float x){ x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
float eo(float x){ x = clamp(x, 0., 1.); return 1. - pow(1. - x, 3.); }
void main(){
  float m = min(uRes.x, uRes.y);
  vec2 p = (gl_FragCoord.xy - .5 * uRes) / m;
  float aa = 1.5 / m;
  float R = .27;
  float bud = .075 * eo(uT / .18) * (1. - sm((uT - .5) / .3));
  float f = bud * bud / (dot(p, p) + 1e-5);
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float big = 1. - mod(fi, 2.);
    float e = eo((uT - .07 - fi * .03) / .5);
    float ang = fi / 12. * 6.2831853 + (1. - e) * 2.7;
    vec2 c = R * e * vec2(cos(ang), sin(ang));
    float r = mix(.045, .064, big) * sm((uT - .04 - fi * .03) / .22);
    vec2 d = p - c;
    f += r * r / (dot(d, d) + 1e-5);
  }
  float meta = smoothstep(.95, 1.05, f);
  float ring = 1. - smoothstep(-aa, aa, abs(length(p) - R) - .048);
  float glyph = smoothstep(.32, .68, texture2D(uTex, p + .5).r);
  float end = mix(ring, glyph, uGlyph);
  float ink = mix(meta, end, sm((uT - .74) / .22));
  vec3 paper = vec3(.9529, .9294, .851), dark = vec3(.1216, .098, .0863);
  gl_FragColor = vec4(mix(paper, dark, ink), 1.);
}`;

/** The real "O" of the display font, as a white-on-black square texture, sized so its height is 62% of the square. */
function glyphCanvas(): HTMLCanvasElement | null {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d"); if (!g) return null;
  g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.font = '300px Redmarsh, serif';
  const m = g.measureText("O");
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  if (!(h > 0)) return null;
  const size = 300 * (512 * 0.62) / h;
  g.font = `${size}px Redmarsh, serif`;
  const k = g.measureText("O");
  g.fillText("O", 256, 256 + (k.actualBoundingBoxAscent - k.actualBoundingBoxDescent) / 2);
  return c;
}

function startMark(canvas: HTMLCanvasElement, progress: { current: number }, fontOk: boolean): (() => void) | null {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!; gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const gc = fontOk ? glyphCanvas() : null;
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  if (gc) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gc);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(prog, "uTex"), 0);
  gl.uniform1f(gl.getUniformLocation(prog, "uGlyph"), gc ? 1 : 0);
  const uRes = gl.getUniformLocation(prog, "uRes"), uT = gl.getUniformLocation(prog, "uT");

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const side = Math.max(2, Math.round(canvas.clientWidth * dpr));
  canvas.width = canvas.height = side;
  gl.viewport(0, 0, side, side); gl.uniform2f(uRes, side, side);

  let raf = 0, last = -1;
  const frame = () => {
    const t = progress.current;
    if (t !== last) { last = t; gl.uniform1f(uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
}

/** Tells the page (the home hero) that the intro has opened, or was skipped, so it can play its own reveal. */
function announceIntro() {
  document.documentElement.dataset.intro = "1";
  window.dispatchEvent(new Event("22n-intro"));
}

function LoaderInner() {
  const [phase, setPhase] = useState<"on" | "shut" | "out" | "off">("on");
  const [p, setP] = useState(0);
  const [noGL, setNoGL] = useState(false);
  const ready = useRef(false);
  const pRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let seen = false;
    try { seen = !!sessionStorage.getItem("22n-loaded"); sessionStorage.setItem("22n-loaded", "1"); } catch { /* storage blocked */ }
    const q = new URLSearchParams(window.location.search), replay = q.has("loader");
    if ((seen && !replay) || q.has("noloader") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setPhase("off"); announceIntro(); return; }

    Promise.all([
      document.readyState === "complete" ? Promise.resolve() : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true })),
    ]).then(() => { ready.current = true; });

    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 2300);
      const ramp = 1 - Math.pow(1 - t, 2.2);
      const next = ready.current ? ramp : Math.min(ramp, 0.9);
      pRef.current = Math.max(pRef.current, next);
      setP(pRef.current);
      if (pRef.current >= 1) { setPhase("shut"); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // The drawing starts once the display font is in (so the ink melts into the real O), but never waits more than 1.2s for it.
  useEffect(() => {
    if (phase === "off") return;
    let stop: (() => void) | null = null, dead = false;
    const font = document.fonts ? document.fonts.load("300px Redmarsh", "O").then((f) => f.length > 0).catch(() => false) : Promise.resolve(false);
    Promise.race([font, new Promise<boolean>((r) => window.setTimeout(() => r(false), 1200))]).then((ok) => {
      if (dead || !canvasRef.current) return;
      try { stop = startMark(canvasRef.current, pRef, ok); } catch { stop = null; }
      if (!stop) setNoGL(true);
    });
    return () => { dead = true; stop?.(); };
  }, [phase === "off"]);  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase === "shut") { const a = window.setTimeout(() => setPhase("out"), 420); return () => clearTimeout(a); }
    if (phase === "out") { announceIntro(); const a = window.setTimeout(() => setPhase("off"), 1050); return () => clearTimeout(a); }
  }, [phase]);

  useEffect(() => {
    if (phase === "off") return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [phase]);

  if (phase === "off") return null;
  const pct = Math.round(p * 100);
  const plate = 1 - Math.pow(1 - Math.min(1, p / 0.16), 3);
  return (
    <div className={`ld${phase === "shut" ? " ld-shut" : ""}${phase === "out" ? " ld-shut ld-out" : ""}`} style={{ "--p": p, "--plate": plate } as React.CSSProperties} role="status" aria-label={`Loading ${pct}%`}>
      <div className="ld-plate" aria-hidden="true">
        <canvas ref={canvasRef} className="ld-gl" />
        {noGL && <span className="ld-fb" style={{ opacity: Math.min(1, p * 2) }} />}
      </div>
      <p className="ld-l" aria-hidden="true">22° North</p>
      <p className="ld-r" aria-hidden="true">{pct}%</p>
    </div>
  );
}
