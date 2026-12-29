import { useSyncExternalStore } from "react";

// 22° North sound engine. Plays real recordings from ./assets/sounds/ when present, and otherwise synthesises each sound
// with the Web Audio API.
// Rules: off until the visitor turns it on with the speaker button (choice remembered and honoured on the order page too),
// one master output, quiet, short, max 6 voices, pauses when the tab is hidden. Levels need tuning by ear.

const KEY = "22n-sound";
const MAX_VOICES = 6;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let ambience: { gain: GainNode; stop: () => void } | null = null;
let voices = 0;
let waiting = 0;
let on = false;
const listeners = new Set<() => void>();

// Sound always starts off on every page load: browsers block audio before a click anyway, and on the canvas every storyboard
// shares this one engine, so a remembered "on" would start the bed from any frame. The choice is still saved (see setSound).

const emit = () => listeners.forEach((l) => l());

// When this file is hot-reloaded the old engine would keep playing with nobody holding its switch. Close it.
if (typeof window !== "undefined") {
  const w = window as any;
  try { w.__22nStop?.(); } catch { /* already closed */ }
  w.__22nStop = () => { try { ctx?.close(); } catch { /* closed */ } };
}

// ---- real recordings ----
// To use a recording: put the file in /public/assets/sounds and add it to `found` below by name, for example
// found.tap = "/assets/sounds/tap.mp3". Names: strike, snuff, tap, tick, slide-open, slide-close, breath, bell, ambience.
// A name with an entry plays the recording; a name without one falls back to the synthesised sound.
const found: Record<string, string> = {};
const buffers: Record<string, AudioBuffer> = {};
function preload(c: AudioContext) {
  Object.entries(found).forEach(([name, url]) => {
    fetch(url).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((buf) => { buffers[name] = buf; }).catch(() => { /* falls back to synth */ });
  });
}
/** Play a recording if one exists. One-shots return true; loops return a stop function. */
function sample(name: string, gain = 1, opts: { loop?: boolean; rate?: number } = {}): boolean | (() => void) {
  const c = ensure(); const buf = buffers[name];
  if (!c || !buf || !master) return false;
  if (voices >= MAX_VOICES) return true;
  const s = c.createBufferSource(); s.buffer = buf; s.loop = !!opts.loop;
  if (opts.rate) s.playbackRate.value = opts.rate;
  const g = c.createGain(); const t = c.currentTime;
  g.gain.setValueAtTime(opts.loop ? 0.0001 : gain, t);
  if (opts.loop) g.gain.exponentialRampToValueAtTime(gain, t + 0.6);
  s.connect(g); g.connect(master); s.start(t, opts.loop ? Math.random() * buf.duration : 0);
  voices++;
  const done = () => { voices--; try { s.disconnect(); g.disconnect(); } catch { /* gone */ } };
  if (!opts.loop) { s.onended = done; return true; }
  return () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.2); window.setTimeout(() => { try { s.stop(); } catch { /* stopped */ } done(); }, 900); };
}

function ensure(): AudioContext | null {
  if (!on) return null;
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    // warm bus: gentle high-cut, plus a small generated "room" so every sound has air around it
    const warm = ctx.createBiquadFilter(); warm.type = "lowpass"; warm.frequency.value = 5200; warm.Q.value = 0.4;
    master.connect(warm); warm.connect(ctx.destination);
    const room = ctx.createConvolver(); const rl = Math.floor(ctx.sampleRate * 1.8); const ir = ctx.createBuffer(2, rl, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < rl; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3.2); }
    room.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.22;
    master.connect(room); room.connect(wet); wet.connect(warm);
    preload(ctx);
    const len = ctx.sampleRate * 2;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
    });
  }
  if (ctx.state === "suspended") ctx.resume();
  master!.gain.setTargetAtTime(1, ctx.currentTime, 0.05);
  startAmbience();
  return ctx;
}

// ---- small building blocks ----
function src(c: AudioContext, loop = false) {
  const s = c.createBufferSource();
  s.buffer = noise;
  s.loop = loop;
  return s;
}
function voice(c: AudioContext, nodes: AudioNode[], gain: GainNode, life: number) {
  if (voices >= MAX_VOICES) return false;
  voices++;
  gain.connect(master!);
  window.setTimeout(() => { voices--; nodes.forEach((n) => { try { n.disconnect(); } catch { /* gone */ } }); gain.disconnect(); }, life * 1000 + 100);
  return true;
}
function burst(opts: { type: BiquadFilterType; freq: number; q?: number; peak: number; attack?: number; decay: number; delay?: number; sweepTo?: number }) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + (opts.delay ?? 0);
  const s = src(c); const f = c.createBiquadFilter(); const g = c.createGain();
  f.type = opts.type; f.frequency.setValueAtTime(opts.freq, t); f.Q.value = opts.q ?? 1;
  if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + opts.decay);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.peak, t + (opts.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + opts.decay);
  s.connect(f); f.connect(g);
  if (!voice(c, [s, f], g, opts.decay + (opts.delay ?? 0))) return;
  s.start(t, Math.random() * 1.5); s.stop(t + opts.decay + 0.05);
}
function tone(freq: number, peak: number, decay: number, opts: { type?: OscillatorType; delay?: number; glideTo?: number } = {}) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + (opts.delay ?? 0);
  const o = c.createOscillator(); const g = c.createGain();
  o.type = opts.type ?? "sine"; o.frequency.setValueAtTime(freq, t);
  if (opts.glideTo) o.frequency.exponentialRampToValueAtTime(opts.glideTo, t + decay);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  o.connect(g);
  if (!voice(c, [o], g, decay + (opts.delay ?? 0))) return;
  o.start(t); o.stop(t + decay + 0.05);
}

// ---- ambience: a very low, slow hum. Fades in after opt-in, fades out when sound is off. ----
function startAmbience() {
  if (ambience || !ctx || !master) return;
  if (found.ambience) {
    // recorded bed: wait for it to decode, then loop it quietly (guarded so only one waiter runs)
    if (waiting) return;
    waiting = window.setInterval(() => {
      if (!on) { window.clearInterval(waiting); waiting = 0; return; }
      if (!buffers.ambience) return;
      window.clearInterval(waiting); waiting = 0;
      const stop = sample("ambience", 0.35, { loop: true });
      if (typeof stop === "function") ambience = { gain: ctx!.createGain(), stop };
    }, 200);
    return;
  }
  // generated bed: a soft open chord (D, A, D, F#, A, E) breathing slowly, plus a rare bowl note from a D pentatonic scale
  const c = ctx; const t = c.currentTime;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 6);
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100; lp.Q.value = 0.3;
  lp.connect(g); g.connect(master);
  const nodes: AudioScheduledSourceNode[] = [];
  [[73.4, 0.05], [110, 0.045], [146.8, 0.04], [185, 0.03], [220, 0.03], [329.6, 0.012]].forEach(([f, peak], i) => {
    [-5, 5].forEach((cents) => {
      const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f; o.detune.value = cents;
      const v = c.createGain(); v.gain.value = peak / 2;
      const l = c.createOscillator(); l.frequency.value = 0.03 + i * 0.011; const lg = c.createGain(); lg.gain.value = peak / 2.6;
      l.connect(lg); lg.connect(v.gain);
      o.connect(v); v.connect(lp); o.start(t); l.start(t); nodes.push(o, l);
    });
  });
  const scale = [293.7, 330, 370, 440, 493.9, 587.3];
  const ring = window.setInterval(() => {
    if (!on || !ctx || ctx.state !== "running") return;
    const n = ctx.currentTime; const f = scale[Math.floor(Math.random() * scale.length)];
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
    const v = ctx.createGain(); v.gain.setValueAtTime(0.0001, n); v.gain.exponentialRampToValueAtTime(0.03, n + 0.04); v.gain.exponentialRampToValueAtTime(0.0001, n + 5);
    o.connect(v); v.connect(g); o.start(n); o.stop(n + 5.2);
  }, 9000);
  ambience = { gain: g, stop: () => { window.clearInterval(ring); nodes.forEach((o) => { try { o.stop(); } catch { /* stopped */ } }); g.disconnect(); } };
}
function stopAmbience() {
  if (!ambience || !ctx) return;
  const { gain, stop } = ambience; ambience = null;
  gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
  window.setTimeout(stop, 2000);
}

// ---- the sounds ----
export const sfx = {
  /** soft ceramic tap: add to cart. A struck glaze: a few inharmonic partials, each dying at its own speed */
  tap() {
    if (sample("tap", 0.8)) return;
    [[620, 0.05, 0.22], [1711, 0.028, 0.14], [3350, 0.012, 0.08], [215, 0.04, 0.1]].forEach(([f, p, d]) => tone(f, p, d));
    burst({ type: "bandpass", freq: 2600, q: 1.2, peak: 0.012, decay: 0.012 });
  },
  /** faint tick: chips, sizes, ritual buttons. Steps up a pentatonic scale so scents feel different */
  tick(n = 0) { if (sample("tick", 0.6, { rate: 1 + n * 0.04 })) return; const sc = [1, 1.125, 1.25, 1.5, 1.667, 2]; tone(1320 * sc[n % sc.length], 0.05, 0.07); tone(2640 * sc[n % sc.length], 0.008, 0.04); },
  /** paper or wood slide: menu open (true) / close (false) */
  slide(open = true) { if (sample(open ? "slide-open" : "slide-close", 0.6)) return; burst({ type: "bandpass", freq: open ? 500 : 1500, sweepTo: open ? 1500 : 500, q: 0.6, peak: 0.075, attack: 0.07, decay: 0.34 }); },
  /** tin lid: a slow metal slide that ends in a small "tink" (open) or "tock" (closed). Timed to the 1.15s / 0.9s lid animation */
  lid(open = true) {
    if (sample(open ? "lid-open" : "lid-close", 0.6)) return;
    const d = open ? 0.95 : 0.75;
    burst({ type: "bandpass", freq: open ? 1800 : 3000, sweepTo: open ? 3000 : 1800, q: 2.2, peak: 0.03, attack: d * 0.5, decay: d });
    if (open) { tone(2350, 0.03, 0.22, { delay: d }); tone(3720, 0.012, 0.14, { delay: d }); }
    else { tone(980, 0.035, 0.12, { delay: d }); burst({ type: "bandpass", freq: 2400, q: 1.5, peak: 0.012, decay: 0.03, delay: d }); }
  },
  /** soft wood tap: a shelf item is clicked */
  wood() {
    if (sample("wood", 0.7)) return;
    tone(190, 0.07, 0.09, { glideTo: 120 });
    burst({ type: "bandpass", freq: 900, q: 1.4, peak: 0.02, decay: 0.05 });
  },
  /** store room tone: very quiet filtered air with a slow swell, for the 3D store. Returns a stop function. */
  room(): () => void {
    const c = ensure(); if (!c || !master) return () => {};
    const s = src(c, true); const f = c.createBiquadFilter(); const g = c.createGain();
    f.type = "lowpass"; f.frequency.value = 260; f.Q.value = 0.3;
    g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.03, c.currentTime + 3);
    const l = c.createOscillator(); l.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 0.012; l.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(master); s.start(); l.start();
    return () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.4); window.setTimeout(() => { try { s.stop(); l.stop(); } catch { /* stopped */ } g.disconnect(); }, 2000); };
  },
  /** breath: search opens */
  breath() { if (sample("breath", 0.5)) return; burst({ type: "bandpass", freq: 800, q: 0.5, peak: 0.11, attack: 0.18, decay: 0.6 }); },
  /** match strike: sound switched on */
  strike() {
    if (sample("strike", 0.8)) return;
    burst({ type: "bandpass", freq: 3000, q: 0.7, peak: 0.05, decay: 0.1 });
    burst({ type: "lowpass", freq: 2200, peak: 0.03, attack: 0.1, decay: 0.7, delay: 0.1 });
    tone(110, 0.05, 0.3, { delay: 0.12, glideTo: 70 });
  },
  /** snuff: soft out */
  snuff() { if (sample("snuff", 0.7)) return; burst({ type: "lowpass", freq: 1500, sweepTo: 180, peak: 0.05, decay: 0.4 }); },
  /** one quiet singing-bowl note: free shipping unlocked */
  bell() { if (sample("bell", 0.5)) return; [[392, 0.035, 3.2], [1058, 0.014, 2.2], [2040, 0.006, 1.4]].forEach(([f, p, d]) => tone(f, p, d)); },
  /** while hovering a product photo: "ember" crackle, "flame" hush or "paper" rustle. Returns a stop function. */
  hover(kind: "ember" | "flame" | "paper"): () => void {
    // Disabled: looping hover textures read as gimmicky, not luxury. Remove this line to bring them back.
    if (kind) return () => {};
    const c = ensure(); if (!c || !master) return () => {};
    const rec = sample("hover-" + kind, 0.4, { loop: true });
    if (typeof rec === "function") return rec;
    if (kind === "flame") {
      const s = src(c, true); const f = c.createBiquadFilter(); const g = c.createGain();
      f.type = "lowpass"; f.frequency.value = 420;
      g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.035, c.currentTime + 0.5);
      s.connect(f); f.connect(g); g.connect(master); s.start();
      return () => { g.gain.setTargetAtTime(0.0001, c.currentTime, 0.15); window.setTimeout(() => { try { s.stop(); } catch { /* stopped */ } g.disconnect(); }, 800); };
    }
    const timer = window.setInterval(() => {
      if (Math.random() < (kind === "ember" ? 0.4 : 0.5)) {
        burst(kind === "ember"
          ? { type: "highpass", freq: 3000 + Math.random() * 3000, peak: 0.015 + Math.random() * 0.03, decay: 0.008 + Math.random() * 0.02 }
          : { type: "bandpass", freq: 2500 + Math.random() * 1500, q: 2, peak: 0.02 + Math.random() * 0.02, attack: 0.01, decay: 0.05 });
      }
    }, 90);
    return () => window.clearInterval(timer);
  },
};

// ---- master switch ----
export function setSound(next: boolean, save = true) {
  if (!next && save) sfx.snuff(); // plays while still "on", then everything goes quiet
  on = next;
  if (save) { try { localStorage.setItem(KEY, next ? "1" : "0"); } catch { /* storage blocked */ } }
  if (next) { ensure(); sfx.strike(); }
  else { stopAmbience(); window.setTimeout(() => { if (!on && master && ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.05); }, 400); }
  emit();
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useSound(): [boolean, (v: boolean) => void] {
  const v = useSyncExternalStore(subscribe, () => on, () => false);
  return [v, setSound];
}
