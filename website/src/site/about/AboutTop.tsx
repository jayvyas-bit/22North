"use client";
import { useEffect, useRef } from "react";
import "./AboutTop.css";
import { HeroIllo, StoryIlloA, StoryIlloB } from "./Illos";



/* People behind 22° North: { name, role, photo } cards under the team heading. */
const TEAM: { name: string; role: string; photo?: string }[] = [
  /* DUMMY entries with stock product photos. Replace names, roles and photos with the real team. */
  { name: "Name Surname", role: "Founder", photo: "/assets/potter.webp" },
  { name: "Name Surname", role: "Head of making", photo: "/assets/candle-makers.webp" },
  { name: "Name Surname", role: "Fragrance lead", photo: "/assets/incense-lit.webp" },
];

const STORY = [
  { tag: "Our name", h: "A line of latitude, and the sun above it.", p: "22° North crosses India, a little south of the Tropic of Cancer. Twice a year the midday sun stands almost directly overhead. It is the light we think of when we make things." },
  { tag: "Our belief", h: "Incense is old. We wanted to make it with care again.", p: "People in India have burned incense for thousands of years, and the word dhoop is as familiar as the smell itself. We started 22° North from a simple belief: a stick burned in your home should be made with the same care as anything else you keep there." },
];

const LOOP = "M346.027 773.963C346.027 773.963 123.155 751.726 37.5236 580.463C-5.47612 494.463 12.1589 403.856 98.5229 359.463C259.022 276.963 386.528 426.963 423.028 500.963C469.82 595.828 230.528 683.463 212.028 548.463C195.241 425.963 407.22 329.963 451.028 251.963C519.452 130.133 435.528 24.9629 380.528 15.9629C337.028 8.84469 282.028 42.1764 282.028 85.9629C282.028 142.463 359.528 181.463 359.528 181.463";
const SNAKE = "M723.846 50.0081C650.835 174.483 836.793 262.47 825.385 406.936C799.653 732.805 98.5142 598.392 111.169 948.003C123.495 1288.51 1122.55 1135.95 1155.5 1698.51C1177.93 2081.41 570.052 2505.13 400.796 2311.05C308.932 2205.72 378.305 2027.34 533.817 2045.1C673.838 2061.1 699.146 2203.11 688.426 2277.8C657.968 2490.01 565.5 2804.01 688.426 3098.51";

/* GSAP-style back.out as a cubic-bezier: bigger overshoot = higher second control point. */
const back = (o: number) => `cubic-bezier(.34, ${o}, .64, 1)`;
const B14 = back(1.46), B17 = back(1.56), B22 = back(1.76), B25 = back(1.87), OUT2 = "cubic-bezier(.215, .61, .355, 1)";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const outQ = (t: number) => 1 - (1 - t) * (1 - t);
const ioC = (t: number) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* Split an element's text into lines (each in an overflow-hidden mask) so lines can rise one by one. Returns the line elements. */
function splitLines(el: HTMLElement): HTMLElement[] {
  const text = el.dataset.t ?? (el.dataset.t = (el.textContent || "").trim());
  el.textContent = "";
  const words = text.split(/\s+/).map((w) => { const s = document.createElement("span"); s.textContent = w; el.append(s, " "); return s; });
  const groups: string[][] = []; let top = -1;
  words.forEach((s) => { const t = s.offsetTop; if (t !== top) { groups.push([]); top = t; } groups[groups.length - 1].push(s.textContent || ""); });
  el.textContent = "";
  return groups.map((g) => { const m = document.createElement("span"); m.className = "at-m"; const l = document.createElement("span"); l.className = "at-ln"; l.textContent = g.join(" "); m.append(l); el.append(m); return l; });
}

function play(el: Element | Element[], from: Keyframe, to: Keyframe, o: { d: number; delay?: number; ease?: string; stagger?: number }) {
  (Array.isArray(el) ? el : [el]).forEach((e, i) => e.animate([from, to], { duration: o.d * 1000, delay: ((o.delay || 0) + i * (o.stagger || 0)) * 1000, easing: o.ease || OUT2, fill: "both" }));
}

/* About page, top to bottom, built after the reference studio page: a huge headline with tilted tags, a picture that pops in, a paragraph that rises line by line, then two story rows while a giant orange stroke draws itself down the page on scroll, swells and floods the team section orange. */
export default function AboutTop() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current; if (!el) return;
    const q = <T extends Element = HTMLElement>(s: string) => Array.from(el.querySelectorAll<T>(s));
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) { el.classList.add("at-on", "at-calm"); return; }
    let dead = false; let cleanup: Array<() => void> = [];

    const start = () => {
      if (dead) return;
      /* ---------- hero, played once on load (reference timeline at 0.75x speed) ---------- */
      const k = 1 / .6, W = .75;
      const wipe = q(".at-wipe")[0];
      if (wipe) { const a = wipe.animate([{ clipPath: "circle(150% at 50% 100%)" }, { clipPath: "circle(0% at 50% 100%)" }], { duration: 950, delay: 250, easing: "cubic-bezier(.76, 0, .24, 1)", fill: "both" }); a.onfinish = () => wipe.remove(); }
      const lines = q(".at-hl > i");
      const heroPara = q(".at-hp")[0];
      const paraLines = splitLines(heroPara);
      const hide: Keyframe = { transform: "translateY(115%)", opacity: 0 }, show: Keyframe = { transform: "translateY(0)", opacity: 1 };
      const tl = lines.length * .12 + .5;
      play(lines, hide, show, { d: .85 * k, delay: W, stagger: .2 * k, ease: B14 });
      q(".at-tag").forEach((p, i) => {
        const r = p.dataset.r || "0deg", at = W + (tl * [.25, .5][i]) * k;
        play(p, { opacity: 0, transform: `rotate(${r}) translateY(20px) scale(.4)` }, { opacity: 1, transform: `rotate(${r}) translateY(0) scale(1)` }, { d: .55 * k, delay: at, ease: B25 });
        const t = p.querySelector("span > span");
        if (t) play(t, { transform: "translateY(105%)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }, { d: .5 * k, delay: at + .15 * k, ease: B17 });
      });
      q<SVGPathElement>(".at-hloop path").forEach((p) => play(p, { strokeDashoffset: 1, strokeWidth: 0 }, { strokeDashoffset: 0, strokeWidth: 52 }, { d: .9 * k, delay: W + tl * .35 * k }));
      play(q(".at-ill")[0], { opacity: 0, transform: "scale(.65) rotate(-6deg)" }, { opacity: 1, transform: "scale(1) rotate(0deg)" }, { d: .85 * k, delay: W + tl * .45 * k, ease: B22 });
      play(paraLines, hide, show, { d: .85 * k, delay: W + tl * .5 * k, stagger: .1 * k, ease: B14 });

      /* ---------- story rows: play when they reach 85% of the screen ---------- */
      const rows = q(".at-story").map((row, idx) => {
        const h = row.querySelector<HTMLElement>(".at-sh")!, p = row.querySelector<HTMLElement>(".at-sp")!;
        const st = { row, idx, h, p, hl: splitLines(h), pl: splitLines(p), done: false };
        row.querySelectorAll<HTMLElement>(".at-ln").forEach((l) => { l.style.opacity = "0"; l.style.transform = "translateY(115%)"; });
        row.querySelector<HTMLElement>(".at-pic")!.style.opacity = "0";
        row.querySelector<HTMLElement>(".at-stag")!.style.opacity = "0";
        return st;
      });
      const reveal = (s: (typeof rows)[number]) => {
        s.done = true;
        const row = s.row;
        const tag = row.querySelector(".at-stag")!, pic = row.querySelector<HTMLElement>(".at-pic")!;
        play(tag, { opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }, { d: .45, ease: OUT2 });
        play(s.hl, hide, show, { d: .7, delay: .05, stagger: .08, ease: B17 });
        play(s.pl, hide, show, { d: .65, delay: .15, stagger: .06, ease: OUT2 });
        play(pic, { opacity: 0, transform: `scale(.65) rotate(${s.idx % 2 ? 6 : -6}deg)` }, { opacity: 1, transform: "scale(1) rotate(0deg)" }, { d: .85, delay: .1, ease: B22 });
        [tag, pic, ...s.hl, ...s.pl].forEach((n) => { (n as HTMLElement).style.opacity = ""; (n as HTMLElement).style.transform = ""; });
      };
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const s = rows.find((r) => r.row === e.target); if (s && !s.done) reveal(s); } }), { rootMargin: "0px 0px -15% 0px" });
      rows.forEach((s) => io.observe(s.row));
      cleanup.push(() => io.disconnect());

      /* ---------- team: label and heading rise, then the cards pop in one after another ---------- */
      const team = q(".at-team")[0];
      if (team) {
        const tl2 = team.querySelector<HTMLElement>(".at-tl"), th = team.querySelector<HTMLElement>("h2"), cards = Array.from(team.querySelectorAll<HTMLElement>("li"));
        const items = [tl2, th, ...cards].filter(Boolean) as HTMLElement[];
        items.forEach((n) => { n.style.opacity = "0"; });
        const tio = new IntersectionObserver((es) => {
          if (!es.some((e) => e.isIntersecting)) return;
          tio.disconnect();
          if (tl2) play(tl2, { opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }, { d: .45, ease: OUT2 });
          if (th) play(th, { opacity: 0, transform: "translateY(60px)" }, { opacity: 1, transform: "none" }, { d: .8, delay: .08, ease: B14 });
          play(cards, { opacity: 0, transform: "translateY(70px) rotate(2deg) scale(.92)" }, { opacity: 1, transform: "none" }, { d: .8, delay: .3, stagger: .12, ease: B14 });
          items.forEach((n) => { n.style.opacity = ""; });
        }, { rootMargin: "0px 0px -18% 0px" });
        tio.observe(th || team);
        cleanup.push(() => tio.disconnect());
      }

      /* ---------- smooth wheel scroll (mouse wheels on fine pointers only), so the page glides like the reference ---------- */
      if (matchMedia("(pointer: fine)").matches) {
        let goal = scrollY, pos = scrollY, sraf = 0, glide = false, sl = 0;
        const max = () => document.documentElement.scrollHeight - innerHeight;
        const step = (now: number) => {
          const dt = sl ? Math.min(now - sl, 64) : 16; sl = now;
          pos += (goal - pos) * (1 - Math.exp(-dt / 110));
          if (Math.abs(goal - pos) < .4) { pos = goal; glide = true; scrollTo(0, pos); glide = false; sraf = 0; return; }
          glide = true; scrollTo(0, pos); glide = false;
          sraf = requestAnimationFrame(step);
        };
        const onWheel = (e: WheelEvent) => {
          if (e.ctrlKey || e.defaultPrevented || document.body.style.overflow === "hidden" || getComputedStyle(document.body).overflow === "hidden" || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
          const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
          if (!sraf) { goal = pos = scrollY; sl = 0; }
          e.preventDefault();
          goal = clamp(goal + e.deltaY * unit, 0, Math.max(0, max()));
          if (!sraf) sraf = requestAnimationFrame(step);
        };
        const onScroll = () => { if (!glide && !sraf) goal = pos = scrollY; };
        addEventListener("wheel", onWheel, { passive: false }); addEventListener("scroll", onScroll, { passive: true });
        cleanup.push(() => { removeEventListener("wheel", onWheel); removeEventListener("scroll", onScroll); if (sraf) cancelAnimationFrame(sraf); });
      }

      /* ---------- story art drifts against the scroll ---------- */
      const pics = q(".at-pic"); let praf = 0;
      const drift = () => { praf = 0; const vh = innerHeight; pics.forEach((n) => { const r = n.getBoundingClientRect(); n.style.translate = `0 ${((r.top + r.height / 2 - vh / 2) * -.09).toFixed(1)}px`; }); };
      const pon = () => { if (!praf) praf = requestAnimationFrame(drift); };
      drift(); addEventListener("scroll", pon, { passive: true });
      cleanup.push(() => { removeEventListener("scroll", pon); if (praf) cancelAnimationFrame(praf); });

      /* ---------- scroll scrub: the stroke draws, swells to flood, the wrapper turns orange ---------- */
      const wrap = q(".at-flow")[0], path = q<SVGPathElement>(".at-snake path")[0];
      let target = 0, cur = 0, raf = 0, last = 0;
      const mobile = () => innerWidth < 768;
      const base = () => (innerWidth < 768 ? 50 : innerWidth < 992 ? 75 : 100);
      const paint = (p: number) => {
        const m = mobile();
        const t = p * .32;
        const keys = m ? [.05, .12, .15] : [.08, .2, .25]; /* ends of the three draw stages */
        const a0 = m ? .55 : .25, a1 = m ? .9 : .88;
        let d: number;
        if (t <= keys[0]) d = .001 + (a0 - .001) * outQ(t / keys[0]);
        else if (t <= keys[1]) { const u = clamp((t - keys[0]) / (keys[1] - keys[0])); d = a0 + (a1 - a0) * u * u; }
        else d = a1 + (1 - a1) * outQ(clamp((t - keys[1]) / (keys[2] - keys[1])));
        /* the flood is tied to the layout: it starts as the second story row ends and is complete by the team heading */
        const vh = innerHeight, st = q(".at-story"), s2 = st[st.length - 1], tm = q(".at-team")[0];
        const sc = p * (wrap.offsetHeight - .2 * vh) - .8 * vh;
        const s0 = s2.offsetTop + s2.offsetHeight * .6 - vh * .45;
        const s1 = Math.max(tm.offsetTop - vh * .45, s0 + vh * .55);
        const f = clamp((sc - s0) / (s1 - s0));
        const sw = base() + (2500 - base()) * ioC(f);
        const bg = ioC(clamp(f * 1.5));
        path.style.strokeDasharray = `${clamp(d)} 1`;
        path.style.strokeWidth = `${sw}`;
        wrap.style.backgroundColor = `rgba(255,84,0,${bg})`;
        wrap.classList.toggle("at-flooded", bg > .55);
      };
      const progress = () => { const r = wrap.getBoundingClientRect(), vh = innerHeight; return clamp((vh * .8 - r.top) / (vh * .8 + r.height - vh)); };
      const loop = (now: number) => {
        const dt = last ? Math.min(now - last, 64) : 16; last = now;
        cur += (target - cur) * (1 - Math.exp(-dt / 260));
        if (Math.abs(target - cur) < .0004) cur = target;
        paint(cur);
        raf = cur === target ? 0 : requestAnimationFrame(loop);
      };
      const on = () => { target = progress(); if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
      path.setAttribute("pathLength", "1");
      cur = target = progress(); paint(cur);
      addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
      cleanup.push(() => { removeEventListener("scroll", on); removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); });

      el.classList.add("at-on");
    };
    document.fonts?.ready ? document.fonts.ready.then(() => requestAnimationFrame(start)) : start();
    return () => { dead = true; cleanup.forEach((f) => f()); };
  }, []);

  return (
    <div className="at" ref={root}>
      <div className="at-wipe" aria-hidden="true" />
      <section className="at-hero" aria-label="About 22° North">
        <div className="at-head">
          <h1>
            <span className="at-hl at-hl1"><i><u>Made slowly,</u></i></span>
            <span className="at-hl at-hl2"><i><u>lit gently.</u></i></span>
          </h1>
          <b className="at-tag at-tag-1" data-r="3deg" aria-hidden="true"><span><span>By hand</span></span></b>
          <b className="at-tag at-tag-2" data-r="-7deg" aria-hidden="true"><span><span>Small batches</span></span></b>
        </div>
        <div className="at-btm">
          <div className="at-ill"><HeroIllo /></div>
          <p className="at-hp">Incense, dhoop, candles and home decor, made by hand in India. Small batches, with ingredients we can name.</p>
          <svg className="at-hloop" viewBox="0 0 492 789" fill="none" aria-hidden="true"><path pathLength={1} d={LOOP} stroke="#FF5400" strokeWidth="52" strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: 1, strokeDashoffset: 1 }} /></svg>
        </div>
      </section>

      <div className="at-flow">
        <svg className="at-snake" viewBox="0 0 1440 3457" fill="none" aria-hidden="true"><path d={SNAKE} stroke="#FF5400" strokeWidth="100" strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: "0.001 1" }} pathLength={1} /></svg>

        {STORY.map((s, i) => (
          <section className={`at-story${i % 2 ? " at-flip" : ""}`} key={s.h}>
            <div className="at-pic">{i % 2 ? <StoryIlloB /> : <StoryIlloA />}</div>
            <div className="at-sr">
              <div className="at-stag">{s.tag}</div>
              <h2 className="at-sh">{s.h}</h2>
              <p className="at-sp">{s.p}</p>
            </div>
          </section>
        ))}

        <section className="at-team">
          <p className="at-tl">The team</p>
          <h2>This is pretty<br />much everyone</h2>
          {TEAM.length > 0 && (
            <ul>{TEAM.map((m) => (
              <li key={m.role}>
                {m.photo ? <img src={m.photo} alt={`${m.name}, placeholder photo`} width={600} height={750} loading="lazy" decoding="async" /> : <div className="at-nophoto" aria-hidden="true" />}
                <b>{m.name}</b><span>{m.role}</span>
              </li>
            ))}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
