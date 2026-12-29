"use client";
import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import { useCatalog, useShop } from "../catalog-context";
import { priceFor } from "../product-data";
import { useNav } from "../navctx";
import { Button } from "../../ui";
import Navbar from "../Navbar";
import { NIGHT_PAGE } from "../lights";
import CartDrawer from "../CartDrawer";
import { usePersistedLines } from "../cart";
import { sfx } from "../sound";
import { SPOTS, ZONES, ROOM, FIXTURES, LIGHTS, WALK_START, LABELS, type Spot } from "./layout";
import "./store.css";

type Api = { fly: (zone: string) => void; setDay: (d: boolean) => void; project: () => void; setMode: (m: "orbit" | "walk") => void; hold: (k: string, on: boolean) => void };

const ICONS: Record<string, string> = {
  candles: "M12 3c2 3 3 4.5 3 6.5a3 3 0 0 1-6 0C9 7.500 10 6 12 3ZM6 14h12v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5Z",
  incense: "M12 2v9M9 5v6M15 5v6M7 12h10l-1 9H8l-1-9Z",
  cones: "M12 3 6 20h12L12 3ZM8.500 14h7",
  decor: "M9 3h6M10 3v3c-3 2-4 5-4 8a6 6 0 0 0 12 0c0-3-1-6-4-8V3",
};
function Icon({ z }: { z: string }) { return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[z] || ICONS.decor} /></svg>; }
// Blockout of the 3D store: dollhouse room, accent lights, placeholder objects, hotspots, fly-to, cards wired to the real bag.
export default function Store() {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const dots = useRef<Record<string, HTMLButtonElement | null>>({});
  const catalog = useCatalog(), shop = useShop(), nav = useNav();
  const [lines, setLines] = usePersistedLines(true, []);
  const [cartOpen, setCartOpen] = useState(false);
  useEffect(() => {
    const on = (e: Event) => { const l = (e as CustomEvent).detail; if (!l || typeof l.key !== "string") return; setLines((ls) => ls.some((x) => x.key === l.key) ? ls.map((x) => x.key === l.key ? { ...x, qty: Math.min(x.qty + 1, 20) } : x) : [...ls, { ...l, qty: 1 }]); sfx.slide(true); setCartOpen(true); };
    window.addEventListener("22n-bag-add", on);
    return () => window.removeEventListener("22n-bag-add", on);
  }, [setLines]);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const [zone, setZone] = useState("all");
  const [pick, setPick] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"orbit" | "walk">("orbit");
  const [fail, setFail] = useState(false);

  useEffect(() => {
    const el = host.current; if (!el) return;
    let dead = false, raf = 0, cleanup = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        const { RoundedBoxGeometry } = await import("three/examples/jsm/geometries/RoundedBoxGeometry.js");
        const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
        if (dead) return;
        const r = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
        r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
        el.appendChild(r.domElement);
        const scene = new THREE.Scene();
        const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
        const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 90);
        const z0 = ZONES[0]; cam.position.set(...z0.cam);
        const ctl = new OrbitControls(cam, r.domElement);
        ctl.target.set(...z0.look); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.49; ctl.minDistance = 1.2; ctl.maxDistance = 28; ctl.enablePan = false;
        const mat = (c: number, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
        const add = (g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], shadow = true) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.castShadow = shadow; o.receiveShadow = true; scene.add(o); return o; };
        const { w, d, h } = ROOM;
        const rnd = (a: number) => { const s = Math.sin(a * 127.1) * 43758.5453; return s - Math.floor(s); };
        const tex = (cw: number, ch: number, paint: (x: CanvasRenderingContext2D) => void, rep?: number) => { const c = document.createElement("canvas"); c.width = cw; c.height = ch; paint(c.getContext("2d")!); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; if (rep) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rep, rep); } return tx; };
        const planks = tex(1024, 1024, (x) => {
          for (let i = 0; i < 8; i++) {
            const o = rnd(i + 1) * 512;
            for (let k = -1; k < 3; k++) {
              const y = o + k * 512, l = 120 + rnd(i * 9 + k + 3) * 50; x.fillStyle = `hsl(28 ${20 + rnd(i + k) * 8}% ${l / 4.4}%)`; x.fillRect(i * 128, y, 128, 512);
              for (let g = 0; g < 26; g++) { x.strokeStyle = `rgba(40,22,10,${0.05 + rnd(i * 31 + g + k) * 0.08})`; x.lineWidth = 1; const gx = i * 128 + 6 + rnd(i * 17 + g + k * 5) * 116; x.beginPath(); x.moveTo(gx, y); x.lineTo(gx + (rnd(g + i) - 0.5) * 8, y + 512); x.stroke(); }
              x.fillStyle = "rgba(20,10,4,.55)"; x.fillRect(i * 128, y, 128, 2);
            }
            x.fillStyle = "rgba(20,10,4,.5)"; x.fillRect(i * 128, 0, 2, 1024);
          }
        }, 40);
        const rugTex = tex(512, 512, (x) => {
          x.fillStyle = "#d9c9a6"; x.fillRect(0, 0, 512, 512);
          x.fillStyle = "#241C17"; x.fillRect(0, 0, 512, 22); x.fillRect(0, 490, 512, 22); x.fillRect(0, 0, 22, 512); x.fillRect(490, 0, 22, 512);
          x.strokeStyle = "#E2762D"; x.lineWidth = 5; x.strokeRect(40, 40, 432, 432);
          x.strokeStyle = "#b9a37a"; x.lineWidth = 2; for (let i = 0; i < 6; i++) { const q = 70 + i * 24; x.save(); x.translate(256, 256); x.rotate(Math.PI / 4); x.strokeRect(-(256 - q) / 1.45, -(256 - q) / 1.45, (256 - q) * 1.38, (256 - q) * 1.38); x.restore(); }
          for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(80,60,30,${rnd(i) * 0.08})`; x.fillRect(rnd(i + 5) * 512, rnd(i + 9) * 512, 2, 2); }
        });
        const artTex = tex(512, 768, (x) => {
          x.fillStyle = "#3a2a20"; x.fillRect(0, 0, 512, 768);
          x.fillStyle = "#E2762D"; x.beginPath(); x.arc(256, 300, 150, 0, 7); x.fill();
          x.fillStyle = "#FCB414"; x.beginPath(); x.arc(256, 300, 84, 0, 7); x.fill();
          x.fillStyle = "#241C17"; x.beginPath(); x.moveTo(0, 520); x.quadraticCurveTo(180, 400, 330, 520); x.quadraticCurveTo(430, 470, 512, 540); x.lineTo(512, 768); x.lineTo(0, 768); x.fill();
          x.strokeStyle = "#F3E9D6"; x.lineWidth = 3; x.beginPath(); x.arc(256, 300, 200, 0.2, 2.6); x.stroke();
        });
        const wall = mat(0x3a2d24, 0.95), wood = mat(0xffffff, 0.55), oak = mat(0x8a6a4c, 0.55);
        wood.map = planks;
        add(new THREE.BoxGeometry(80, 0.1, 80), wood, [0, -0.05, 0]); // endless floor: the overview has no walls or edges
        // side walls, front wall and ceiling only exist in walk mode; the dollhouse view stays open
        const shell = new THREE.Group(); shell.visible = false; scene.add(shell);
        for (const [g, p] of [[new THREE.BoxGeometry(w, h, 0.12), [0, h / 2, -d / 2]], [new THREE.BoxGeometry(0.12, h, d), [-w / 2, h / 2, 0]], [new THREE.BoxGeometry(0.12, h, d), [w / 2, h / 2, 0]], [new THREE.BoxGeometry(w, h, 0.12), [0, h / 2, d / 2]], [new THREE.BoxGeometry(w, 0.1, d), [0, h + 0.05, 0]]] as const) { const m = new THREE.Mesh(g, wall); m.position.set(p[0], p[1], p[2]); m.receiveShadow = true; shell.add(m); }
        const rugM = mat(0xb9ab92, 1); rugM.map = rugTex; const artM = mat(0xffffff, 0.9); artM.map = artTex;
        const fm = { oak, dark: mat(0x2a2019, 0.6), rug: rugM, art: artM, brass: mat(0xb08a4a, 0.3, 1) };
        for (const f of FIXTURES) { const flat = f.mat === "rug" || f.mat === "art" || Math.min(...f.size) < 0.045; add(flat ? new THREE.BoxGeometry(...f.size) : new RoundedBoxGeometry(f.size[0], f.size[1], f.size[2], 3, Math.min(0.02, Math.min(...f.size) / 3)), fm[f.mat], f.pos); }
        // placeholder products
        const tin = mat(0xb08a4a, 0.3, 1), clay = mat(0xb4623a, 0.8), paper = mat(0xe8dcc0, 0.9), wax = mat(0xf1e6cf, 0.7), ink = mat(0x241C17, 0.6), ember = mat(0xE2762D, 0.6), leaf = mat(0x3d5a3a, 0.9), glow = new THREE.MeshBasicMaterial({ color: 0xffc766 });
        const lathe = (pts: [number, number][], m: THREE.Material) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40), m);
        const cyl = (rt: number, rb: number, hh: number, m: THREE.Material, y: number, seg = 32) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, hh, seg), m); o.position.y = y; return o; };
        const grp = (...c: THREE.Object3D[]) => { const g = new THREE.Group(); c.forEach((o) => g.add(o)); return g; };
        const shapes: Record<string, () => THREE.Object3D> = {
          tin: () => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), glow); f.scale.set(1, 2, 1); f.position.y = 0.092; return grp(cyl(0.062, 0.058, 0.07, tin, 0.035), cyl(0.052, 0.052, 0.004, wax, 0.068), cyl(0.002, 0.002, 0.018, ink, 0.078), f); },
          box: () => grp(cyl(0.001, 0.001, 0.001, paper, 0), (() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.045), paper); m.position.y = 0.12; return m; })(), (() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.03, 0.047), ember); m.position.y = 0.17; return m; })()),
          bundle: () => grp(...[-0.02, 0, 0.02, -0.01, 0.01].map((dx, i) => { const m = cyl(0.004, 0.004, 0.22, i % 2 ? clay : ember, 0.11, 8); m.position.x = dx; m.position.z = (i % 2) * 0.012; m.rotation.z = dx * 1.4; return m; })),
          cones: () => grp(...[[0, 0], [0.04, 0.02], [-0.03, 0.035]].map(([x, z]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 16), mat(0x3a2a20, 0.8)); m.position.set(x, 0.025, z); return m; })),
          tray: () => grp(lathe([[0, 0], [0.07, 0], [0.095, 0.07], [0.085, 0.14], [0.05, 0.17], [0.04, 0.19], [0.046, 0.2], [0, 0.2]], clay), cyl(0.01, 0.01, 0.025, ink, 0.215, 12)),
          cup: () => grp(lathe([[0, 0], [0.05, 0], [0.085, 0.09], [0.06, 0.2], [0.03, 0.27], [0.036, 0.31], [0.03, 0.31], [0.022, 0.27], [0.05, 0.2], [0.07, 0.09], [0.04, 0.01], [0, 0.01]], clay)),
        };
        const objs: Record<string, THREE.Object3D> = {};
        for (const s of SPOTS) { const g = new THREE.Group(); const m = shapes[s.shape](); m.traverse((o) => { o.castShadow = true; }); g.add(m); g.position.set(...s.pos); g.position.y -= 0.0; scene.add(g); objs[s.id] = g; }
        // set dressing: plants, pendant lamps, books, a till
        const pot = (x: number, z: number, s = 1) => { const g = new THREE.Group(); g.add(lathe([[0, 0], [0.2 * s, 0], [0.26 * s, 0.4 * s], [0.22 * s, 0.42 * s], [0, 0.38 * s]], mat(0x9a5a3a, 0.85))); for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry((0.16 + rnd(i + x) * 0.12) * s, 2), leaf); l.position.set((rnd(i + 2 + z) - 0.5) * 0.55 * s, (0.6 + rnd(i + 7) * 0.8) * s, (rnd(i + 4 + x) - 0.5) * 0.55 * s); l.scale.y = 1.15; l.material = mat([0x3d5a3a, 0x4a6b44, 0x32503a][i % 3], 0.9); l.castShadow = true; g.add(l); } g.position.set(x, 0, z); g.traverse((o) => { o.castShadow = true; }); scene.add(g); };
        pot(-6.3, -4.4, 1.3); pot(6.3, -4.4, 1.3); pot(-6.2, 4.4, 1.5); pot(6.2, 4.6, 1.1); pot(-3.0, -4.5, 0.8); pot(3.0, -4.5, 0.8);
        const lamp = (x: number, z: number, y = 2.5) => { const g = new THREE.Group(); const shm = mat(0x241C17, 0.6); shm.side = THREE.DoubleSide; const sh = lathe([[0.04, 0], [0.22, -0.28], [0.23, -0.3], [0.04, 0.02]], shm); const halo = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), glow); halo.rotation.x = Math.PI / 2; halo.position.y = -0.29; const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), glow); bulb.position.y = -0.31; g.add(sh, halo, bulb, cyl(0.006, 0.006, 1.2, ink, 0.6, 6)); g.position.set(x, y, z); scene.add(g); };
        for (const x of [-1.2, 0, 1.2]) lamp(x, -0.5); lamp(-4.6, -3.2); lamp(4.6, -3.2); lamp(-5.5, 2.6, 2.3);
        const bk = (x: number, y: number, z: number, n: number, c0: number) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.04 + rnd(i + c0) * 0.02, 0.2 + rnd(i + c0 + 3) * 0.06, 0.16), mat([0x2f4a45, 0x9a3b2a, 0xd9c9a6, 0x241C17, 0xE2762D][(i + c0) % 5], 0.8)); m.position.set(x + i * 0.065, y + 0.12, z); m.castShadow = true; scene.add(m); } };
        bk(-5.5, 0.525, -4.4, 6, 0); bk(-4.2, 1.525, -4.4, 5, 2); bk(-5.6, 2.025, -4.4, 4, 1); bk(3.9, 0.525, -4.4, 6, 3); bk(4.9, 2.025, -4.4, 5, 4);
        for (const [x, z] of [[-2.2, 3.4], [2.2, 3.4]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.4), paper); m.position.set(x, 0.43, z); m.castShadow = true; scene.add(m); }
        const till = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.28), ink); till.position.set(5.6, 1.1, 2.0); till.castShadow = true; scene.add(till);
        const bagM = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.12), paper); bagM.position.set(5.6, 1.19, 3.1); bagM.castShadow = true; scene.add(bagM);
        // lights: low ambient, one accent spot per display, one soft key from above the open room
        const amb = new THREE.HemisphereLight(0xffe6c8, 0x2a1d14, 0.15); scene.add(amb);
        const key = new THREE.DirectionalLight(0xfff0d8, 0); key.position.set(6, 13, 9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
        Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 }); scene.add(key);
        const spots: THREE.SpotLight[] = [];
        for (const p of LIGHTS) {
          const sp = new THREE.SpotLight(0xffd29a, 36, 10, 0.55, 0.7, 1.5); sp.position.set(p[0], 3.1, p[1] + 1.4); sp.target.position.set(p[0], 0.9, p[1]); scene.add(sp, sp.target); spots.push(sp);
        }
        const setDay = (dy: boolean) => {
          scene.background = new THREE.Color(dy ? 0xd9cdb8 : 0x1a130f); scene.fog = new THREE.Fog(dy ? 0xd9cdb8 : 0x1a130f, 18, 42); r.toneMappingExposure = dy ? 1.1 : 1.0;
          amb.intensity = dy ? 0.9 : 0.28; key.intensity = dy ? 2.4 : 0.45; spots.forEach((s) => (s.intensity = dy ? 9 : 36));
          wall.color.set(dy ? 0xcbbba2 : 0x4a3a2f); wood.color.set(dy ? 0xd8c4a8 : 0xa8968a);
        };
        // walk mode: drag to look, WASD or arrows to move (on-screen pad on touch)
        let walk = false, yaw = 0, pitch = -0.05, drag: null | { x: number; y: number } = null;
        const held = new Set<string>(), KEYMAP: Record<string, string> = { w: "f", ArrowUp: "f", s: "b", ArrowDown: "b", a: "sl", d: "sr", ArrowLeft: "tl", ArrowRight: "tr" };
        const aim = () => { cam.rotation.order = "YXZ"; cam.rotation.set(pitch, yaw, 0); };
        const down = (e: KeyboardEvent) => { if (!walk || (e.target as HTMLElement)?.tagName === "INPUT") return; const k = KEYMAP[e.key] ?? KEYMAP[e.key.toLowerCase()]; if (k) { held.add(k); e.preventDefault(); } };
        const up = (e: KeyboardEvent) => { const k = KEYMAP[e.key] ?? KEYMAP[e.key.toLowerCase()]; if (k) held.delete(k); };
        const pd = (e: PointerEvent) => { if (walk) drag = { x: e.clientX, y: e.clientY }; };
        const pmv = (e: PointerEvent) => { if (!walk || !drag) return; yaw -= (e.clientX - drag.x) * 0.004; pitch = Math.max(-1, Math.min(1, pitch - (e.clientY - drag.y) * 0.003)); drag = { x: e.clientX, y: e.clientY }; aim(); };
        const pu = () => { drag = null; };
        addEventListener("keydown", down); addEventListener("keyup", up); r.domElement.addEventListener("pointerdown", pd); addEventListener("pointermove", pmv); addEventListener("pointerup", pu);
        const setMode = (m: "orbit" | "walk") => {
          walk = m === "walk"; shell.visible = walk; ctl.enabled = !walk; tw = null; held.clear();
          if (walk) { cam.position.set(...WALK_START); yaw = 0; pitch = -0.05; aim(); }
          else { cam.position.set(...ZONES[0].cam); ctl.target.set(...ZONES[0].look); ctl.update(); }
        };
        let last = performance.now();
        // fly-to: ease-out quart over 1.3s
        let tw: null | { t0: number; from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3] } = null;
        const fly = (id: string) => {
          const z = ZONES.find((x) => x.id === id); if (!z) return;
          const to: [THREE.Vector3, THREE.Vector3] = walk ? [new THREE.Vector3(id === "all" ? WALK_START[0] : z.cam[0], 1.6, id === "all" ? WALK_START[2] : z.cam[2]), (id === "all" ? new THREE.Vector3(0, 1.3, -3) : new THREE.Vector3(...z.look))] : [new THREE.Vector3(...z.cam), new THREE.Vector3(...z.look)];
          const ahead = new THREE.Vector3(); cam.getWorldDirection(ahead);
          tw = { t0: performance.now(), from: [cam.position.clone(), walk ? cam.position.clone().add(ahead.multiplyScalar(3)) : ctl.target.clone()], to };
        };
        const v = new THREE.Vector3();
        const project = () => {
          const rc = el.getBoundingClientRect();
          for (const s of SPOTS) {
            const b = dots.current[s.id]; if (!b) continue;
            v.set(s.pos[0], s.pos[1] + 0.42, s.pos[2]).project(cam);
            const hide = v.z > 1; b.style.opacity = hide ? "0" : ""; b.style.pointerEvents = hide ? "none" : "";
            b.style.transform = `translate(${(v.x * 0.5 + 0.5) * rc.width}px, ${(-v.y * 0.5 + 0.5) * rc.height}px) translate(-50%, -50%)`;
          }
        };
        const size = () => { const rc = el.getBoundingClientRect(); r.setSize(rc.width, rc.height); cam.aspect = rc.width / rc.height; cam.zoom = Math.max(0.4, Math.min(1, cam.aspect / 1.75)); cam.updateProjectionMatrix(); };
        size(); const ro = new ResizeObserver(size); ro.observe(el);
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const tick = () => {
          raf = requestAnimationFrame(tick);
          const now = performance.now(), dt = Math.min((now - last) / 1000, 0.1); last = now;
          if (tw) {
            const k = Math.min((now - tw.t0) / (reduce ? 1 : 1300), 1), e = 1 - Math.pow(1 - k, 4); cam.position.lerpVectors(tw.from[0], tw.to[0], e);
            const tg = new THREE.Vector3().lerpVectors(tw.from[1], tw.to[1], e);
            if (walk) { cam.lookAt(tg); if (k >= 1) { const eu = new THREE.Euler().setFromQuaternion(cam.quaternion, "YXZ"); yaw = eu.y; pitch = eu.x; } } else ctl.target.copy(tg);
            if (k >= 1) tw = null;
          }
          if (walk && !tw) {
            if (held.has("tl")) yaw += 1.6 * dt; if (held.has("tr")) yaw -= 1.6 * dt;
            const f = (held.has("f") ? 1 : 0) - (held.has("b") ? 1 : 0), sd = (held.has("sr") ? 1 : 0) - (held.has("sl") ? 1 : 0);
            if (f || sd || held.has("tl") || held.has("tr")) {
              cam.position.x += (-Math.sin(yaw) * f + Math.cos(yaw) * sd) * 2 * dt; cam.position.z += (-Math.cos(yaw) * f - Math.sin(yaw) * sd) * 2 * dt;
              cam.position.x = Math.max(-w / 2 + 0.4, Math.min(w / 2 - 0.4, cam.position.x)); cam.position.z = Math.max(-d / 2 + 0.6, Math.min(d / 2 - 0.4, cam.position.z)); aim();
            }
          }
          if (!walk) ctl.update(); r.render(scene, cam); project();
        };
        api.current = { fly, setDay, project, setMode, hold: (k, on) => { if (on) held.add(k); else held.delete(k); } }; setDay(false); tick(); setReady(true);
        cleanup = () => { removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("pointermove", pmv); removeEventListener("pointerup", pu); cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose(); r.dispose(); pm.dispose(); r.domElement.remove(); scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); }); };
      } catch { setFail(true); }
    })();
    return () => { dead = true; cleanup(); api.current = null; };
  }, []);


  const switchMode = (m: "orbit" | "walk") => { setMode(m); setZone("all"); setPick(null); api.current?.setMode(m); };
  const go = (id: string) => { setZone(id); setPick(null); api.current?.fly(id); };
  const open = (s: Spot) => { setPick(s.id); setZone(s.zone); api.current?.fly(s.zone); };
  const nm = (c: { slug: string; name: string }) => LABELS[c.slug] ?? c.name;
  const info = (s: Spot) => { const c = catalog.find((x) => x.slug === s.slug); return { c, name: s.soon?.name ?? (c ? nm(c) : s.id), type: s.soon?.type ?? c?.type ?? "", scent: s.scent != null ? shop.fragrances[s.scent]?.name : undefined }; };
  const spot = SPOTS.find((s) => s.id === pick), item = spot ? info(spot) : null;
  const addBag = (s: Spot) => { const c = catalog.find((x) => x.slug === s.slug); if (!c) return; const sc = s.scent ?? c.scents[0] ?? 0; window.dispatchEvent(new CustomEvent("22n-bag-add", { detail: { key: `${c.id}-${sc}-0`, name: c.name, type: c.type, option: (c.scents.length ? (shop.fragrances[sc]?.name ?? "") + ", " : "") + c.size, price: priceFor(c, sc), img: c.cartImg, contain: c.cartContain } })); };
  const visit = (c: { name: string; slug: string }) => (nav ? nav.go(c.name, `/products/${c.slug}`) : void (window.location.href = `/products/${c.slug}`));

  if (fail) return <section className="st st-fail"><h1>The store</h1><p>3D is not available on this device.</p><Button href="/collections">Browse the collection</Button></section>;
  return (
    <section className="st" aria-label="3D store">
      <div className="st-view" ref={host} />
      {!ready && <p className="st-load">Opening the store</p>}
      <div className="st-dots">
        {SPOTS.map((s) => { const f = info(s); return <button key={s.id} ref={(n) => { dots.current[s.id] = n; }} className={`st-dot${pick === s.id ? " on" : ""}`} onClick={() => open(s)} aria-label={`${f.name}${f.scent ? ", " + f.scent : ""}, ${f.type}`}><i><Icon z={s.zone} /></i></button>; })}
      </div>
      <div className="st-nav cx cx-night" style={NIGHT_PAGE}><Navbar style={{ width: "100%" }} active="store" cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} /></div>
      <h1 className="st-sr">The store</h1>
      <div className="st-modes">
        <div className="st-seg" role="group" aria-label="View"><button className={mode === "orbit" ? "on" : ""} aria-pressed={mode === "orbit"} onClick={() => switchMode("orbit")}>Overview</button><button className={mode === "walk" ? "on" : ""} aria-pressed={mode === "walk"} onClick={() => switchMode("walk")}>Walk</button></div>
      </div>
      <CartDrawer onCheckout={() => { setCartOpen(false); window.location.href = "/checkout"; }} open={cartOpen} lines={lines} onClose={() => { sfx.slide(false); setCartOpen(false); }}
        onQty={(key, q) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== key) : ls.map((x) => x.key === key ? { ...x, qty: Math.min(q, 20) } : x))}
        onRemove={(key) => setLines((ls) => ls.filter((x) => x.key !== key))} onRestore={(l, i) => setLines((ls) => ls.some((x) => x.key === l.key) ? ls : [...ls.slice(0, Math.max(0, i)), l, ...ls.slice(Math.max(0, i))])} />
      {item && spot && (
        <aside className="st-card" aria-live="polite">
          <button className="st-x" onClick={() => setPick(null)} aria-label="Close">×</button>
          <em>{item.type}</em><h2>{item.name}</h2>
          {item.c && !spot.soon ? <>
            <p>{item.scent ? `Fragrance: ${item.scent}. ` : ""}{item.c.tagline}</p>
            <b>₹{priceFor(item.c, spot.scent ?? item.c.scents[0] ?? 0)}</b>
            <div className="st-acts"><Button onClick={() => addBag(spot)}>Add to bag</Button><Button onClick={() => visit(item.c!)}>View product</Button></div>
          </> : <p>Coming soon.</p>}
        </aside>
      )}
      {mode === "walk" && <div className="st-pad" aria-label="Move"><p>Drag to look. W A S D or arrows to move.</p>{([["f", "▲"], ["tl", "◀"], ["b", "▼"], ["tr", "▶"]] as const).map(([k, t]) => <button key={k} className={`k-${k}`} aria-label={{ f: "Forward", b: "Back", tl: "Turn left", tr: "Turn right" }[k]} onPointerDown={() => api.current?.hold(k, true)} onPointerUp={() => api.current?.hold(k, false)} onPointerLeave={() => api.current?.hold(k, false)}>{t}</button>)}</div>}
      <nav className="st-tabs" aria-label="Store zones">{ZONES.map((z) => <button key={z.id} className={zone === z.id ? "on" : ""} onClick={() => go(z.id)}>{z.label}</button>)}</nav>
    </section>
  );
}
