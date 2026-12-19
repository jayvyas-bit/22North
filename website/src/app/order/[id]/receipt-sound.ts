/** Receipt sounds, synthesised with Web Audio so there is no file to license or download. */
type Stop = () => void;

const noise = (ctx: AudioContext, secs: number) => {
  const b = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * secs)), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
};

/** Parts of the print run (as fractions) when the paper is actually feeding; the machine pauses between them. */
export const PRINT_RUNS: [number, number][] = [[0, 0.34], [0.4, 0.72], [0.77, 1]];

/** Soft, quiet printing: a low felt-like motor, a whisper of paper, gentle ticks, and a small brass note when it finishes. */
export function printSound(ctx: AudioContext, secs: number, volume = 0.3, runs = PRINT_RUNS): Stop {
  const t0 = ctx.currentTime + 0.02, end = t0 + secs;
  const master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);

  // paper whisper: warm noise, rolled off so there is nothing sharp in it
  const src = ctx.createBufferSource(); src.buffer = noise(ctx, 1); src.loop = true;
  const warm = ctx.createBiquadFilter(); warm.type = "lowpass"; warm.frequency.value = 1500; warm.Q.value = 0.4;
  const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 400;
  const whisper = ctx.createGain(); whisper.gain.value = 0;
  src.connect(warm).connect(hp).connect(whisper).connect(master);

  // a quiet, low motor: pure tones, no buzz
  const motor = ctx.createOscillator(); motor.type = "triangle"; motor.frequency.value = 96;
  const m2 = ctx.createOscillator(); m2.type = "sine"; m2.frequency.value = 144;
  const low = ctx.createBiquadFilter(); low.type = "lowpass"; low.frequency.value = 260;
  const mg = ctx.createGain(); mg.gain.value = 0;
  motor.connect(low); m2.connect(low); low.connect(mg).connect(master);

  const tick = noise(ctx, 0.05), step = 1 / 14; // a soft tick per line, slower than a cheap printer
  for (const [from, to] of runs) {
    const s = t0 + from * secs, e = t0 + to * secs;
    whisper.gain.setValueAtTime(0, s); whisper.gain.linearRampToValueAtTime(0.16, s + 0.25); whisper.gain.setValueAtTime(0.16, e - 0.25); whisper.gain.linearRampToValueAtTime(0, e);
    mg.gain.setValueAtTime(0, s); mg.gain.linearRampToValueAtTime(0.1, s + 0.2); mg.gain.setValueAtTime(0.1, e - 0.2); mg.gain.linearRampToValueAtTime(0, e);
    for (let t = s + 0.1, i = 0; t < e - 0.05; t += step, i++) {
      const b = ctx.createBufferSource(); b.buffer = tick;
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 900 + ((i * 5) % 4) * 140; f.Q.value = 1.6;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.14 + ((i * 3) % 3) * 0.03, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      b.connect(f).connect(g).connect(master); b.start(t); b.stop(t + 0.05);
    }
    // a soft felt "tock" as the paper starts to move
    const k = ctx.createOscillator(); k.type = "sine"; k.frequency.setValueAtTime(170, s); k.frequency.exponentialRampToValueAtTime(90, s + 0.12);
    const kg = ctx.createGain(); kg.gain.setValueAtTime(0.0001, s); kg.gain.linearRampToValueAtTime(0.3, s + 0.012); kg.gain.exponentialRampToValueAtTime(0.0001, s + 0.18);
    k.connect(kg).connect(master); k.start(s); k.stop(s + 0.2);
  }
  // a small brass note when the slip is done
  [[1318.5, 0.22], [1976, 0.08], [2637, 0.04]].forEach(([hz, v]) => {
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = hz;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, end); g.gain.linearRampToValueAtTime(v, end + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, end + 1.6);
    o.connect(g).connect(master); o.start(end); o.stop(end + 1.7);
  });

  src.start(t0); motor.start(t0); m2.start(t0); src.stop(end + 0.05); motor.stop(end + 0.05); m2.stop(end + 0.05);
  return () => { try { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.03); src.stop(ctx.currentTime + 0.2); motor.stop(ctx.currentTime + 0.2); m2.stop(ctx.currentTime + 0.2); } catch { /* already stopped */ } };
}

/** A clean, soft paper tear: a short fibrous rip, a muted thud, and a faint ting. */
export function tearSound(ctx: AudioContext, volume = 0.22) {
  const t0 = ctx.currentTime + 0.01;
  const src = ctx.createBufferSource(); src.buffer = noise(ctx, 0.4);
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 0.8;
  bp.frequency.setValueAtTime(2600, t0); bp.frequency.exponentialRampToValueAtTime(1100, t0 + 0.22);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 4200;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
  [0, 0.028, 0.06, 0.095, 0.14, 0.18].forEach((o, i) => { g.gain.linearRampToValueAtTime(volume * (0.85 - i * 0.1), t0 + o + 0.008); g.gain.linearRampToValueAtTime(volume * 0.18, t0 + o + 0.024); });
  g.gain.linearRampToValueAtTime(0.0001, t0 + 0.26);
  src.connect(bp).connect(lp).connect(g).connect(ctx.destination); src.start(t0); src.stop(t0 + 0.3);
  // the muted thud of it coming free
  const k = ctx.createOscillator(); k.type = "sine"; k.frequency.setValueAtTime(140, t0 + 0.2); k.frequency.exponentialRampToValueAtTime(70, t0 + 0.32);
  const kg = ctx.createGain(); kg.gain.setValueAtTime(0.0001, t0 + 0.2); kg.gain.linearRampToValueAtTime(volume * 0.9, t0 + 0.212); kg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
  k.connect(kg).connect(ctx.destination); k.start(t0 + 0.2); k.stop(t0 + 0.45);
  const b = ctx.createOscillator(); b.type = "sine"; b.frequency.value = 1760;
  const bg = ctx.createGain(); bg.gain.setValueAtTime(0.0001, t0 + 0.22); bg.gain.linearRampToValueAtTime(volume * 0.18, t0 + 0.23); bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
  b.connect(bg).connect(ctx.destination); b.start(t0 + 0.22); b.stop(t0 + 1.05);
}
