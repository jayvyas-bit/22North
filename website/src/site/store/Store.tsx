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
import { sfx, useSound } from "../sound";
import { SPOTS, ZONES, ROOM, FIXTURES, LIGHTS, WALK_START, LABELS, type Spot } from "./layout";
import "./store.css";

type Api = { fly: (zone: string) => void; project: () => void; setMode: (m: "orbit" | "walk") => void; hold: (k: string, on: boolean) => void };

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
  const [hint, setHint] = useState(true);
  const [sound] = useSound();
  useEffect(() => { if (!sound) return; const stop = sfx.room(); return stop; }, [sound]);
  useEffect(() => { const id = setTimeout(() => setHint(false), 9000); const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setPick(null); }; addEventListener("keydown", esc); return () => { clearTimeout(id); removeEventListener("keydown", esc); }; }, []);

  useEffect(() => {
    const el = host.current; if (!el) return;
    let dead = false, raf = 0, cleanup = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        const { RoundedBoxGeometry } = await import("three/examples/jsm/geometries/RoundedBoxGeometry.js");
        const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
        const { EffectComposer } = await import("three/examples/jsm/postprocessing/EffectComposer.js");
        const { RenderPass } = await import("three/examples/jsm/postprocessing/RenderPass.js");
        const { UnrealBloomPass } = await import("three/examples/jsm/postprocessing/UnrealBloomPass.js"); const { GTAOPass } = await import("three/examples/jsm/postprocessing/GTAOPass.js");
        const { OutputPass } = await import("three/examples/jsm/postprocessing/OutputPass.js");
        const { mergeGeometries } = await import("three/examples/jsm/utils/BufferGeometryUtils.js");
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
          for (let i = 0; i < 160; i++) { x.strokeStyle = `rgba(${rnd(i) > 0.5 ? "235,215,180" : "20,10,4"},${0.04 + rnd(i + 70) * 0.07})`; x.lineWidth = 1 + rnd(i + 3) * 2; const sx = rnd(i + 11) * 1024, sy = rnd(i + 21) * 1024; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + (rnd(i + 31) - 0.5) * 70, sy + (rnd(i + 41) - 0.5) * 22); x.stroke(); }
        }, 40);
        const blobTex = tex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(0,0,0,.6)"); g.addColorStop(0.5, "rgba(0,0,0,.25)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
        const glowTex = tex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [p, a, c] of [[0, 1, "255,228,170"], [0.08, 0.62, "255,208,130"], [0.2, 0.3, "255,190,100"], [0.4, 0.11, "255,176,80"], [0.65, 0.03, "255,165,65"], [1, 0, "255,160,60"]] as const) g.addColorStop(p, `rgba(${c},${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
        const glowSprite = (s: number, o: number) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o })); sp.scale.set(s, s, 1); return sp; };
        const sway: THREE.Object3D[] = [];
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
        const plaster = tex(512, 512, (x) => { x.fillStyle = "#d8cbb6"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,250,240" : "90,70,50"},${0.015 + rnd(i + 4) * 0.025})`; const s = 6 + rnd(i + 2) * 40; x.beginPath(); x.ellipse(rnd(i + 7) * 512, rnd(i + 12) * 512, s, s * (0.4 + rnd(i + 5) * 0.5), rnd(i) * 3, 0, 7); x.fill(); } }, 3);
        const wall = mat(0x3a2d24, 0.95), wood = mat(0xffffff, 0.55), oak = mat(0x8a6a4c, 0.55);
        wall.map = plaster; wood.map = planks; wood.roughness = 0.62;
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
          box: () => grp(cyl(0.001, 0.001, 0.001, paper, 0), (() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.045), paper); m.position.y = 0.12; return m; })(), (() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.03, 0.047), ember); m.position.y = 0.17; return m; })(), cyl(0.0025, 0.0025, 0.1, clay, 0.29, 6)),
          bundle: () => grp(...[-0.02, 0, 0.02, -0.01, 0.01].map((dx, i) => { const m = cyl(0.004, 0.004, 0.22, i % 2 ? clay : ember, 0.11, 8); m.position.x = dx; m.position.z = (i % 2) * 0.012; m.rotation.z = dx * 1.4; return m; })),
          cones: () => grp(...[[0, 0], [0.04, 0.02], [-0.03, 0.035]].map(([x, z]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 16), mat(0x3a2a20, 0.8)); m.position.set(x, 0.025, z); return m; })),
          tray: () => grp(lathe([[0, 0], [0.07, 0], [0.095, 0.07], [0.085, 0.14], [0.05, 0.17], [0.04, 0.19], [0.046, 0.2], [0, 0.2]], clay), cyl(0.01, 0.01, 0.025, ink, 0.215, 12)),
          cup: () => grp(lathe([[0, 0], [0.05, 0], [0.085, 0.09], [0.06, 0.2], [0.03, 0.27], [0.036, 0.31], [0.03, 0.31], [0.022, 0.27], [0.05, 0.2], [0.07, 0.09], [0.04, 0.01], [0, 0.01]], clay)),
        };
        const objs: Record<string, THREE.Object3D> = {};
        for (const s of SPOTS) { const g = new THREE.Group(); const m = shapes[s.shape](); m.traverse((o) => { o.castShadow = true; }); g.add(m); g.position.set(...s.pos); g.rotation.y = rnd(s.pos[0] * 7 + s.pos[2]) * 6.28; scene.add(g); objs[s.id] = g; }
        // set dressing: plants, pendant lamps, books, a till
        const pot = (x: number, z: number, s = 1) => { const g = new THREE.Group(); g.add(lathe([[0, 0], [0.2 * s, 0], [0.26 * s, 0.4 * s], [0.22 * s, 0.42 * s], [0, 0.38 * s]], mat(0x9a5a3a, 0.85))); for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry((0.16 + rnd(i + x) * 0.12) * s, 2), leaf); l.position.set((rnd(i + 2 + z) - 0.5) * 0.55 * s, (0.6 + rnd(i + 7) * 0.8) * s, (rnd(i + 4 + x) - 0.5) * 0.55 * s); l.scale.y = 1.15; l.material = mat([0x3d5a3a, 0x4a6b44, 0x32503a][i % 3], 0.9); l.castShadow = true; g.add(l); } g.position.set(x, 0, z); g.traverse((o) => { o.castShadow = true; }); sway.push(g); scene.add(g); };
        pot(-6.3, -4.4, 1.3); pot(6.3, -4.4, 1.3); pot(-6.2, 4.4, 1.5); pot(6.2, 4.6, 1.1); pot(-3.0, -4.5, 0.8); pot(3.0, -4.5, 0.8);
        const lanternTex = tex(64, 128, (x) => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "rgb(150,150,150)"); g.addColorStop(0.5, "rgb(255,255,255)"); g.addColorStop(1, "rgb(120,120,120)"); x.fillStyle = g; x.fillRect(0, 0, 64, 128); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,255,255" : "90,70,50"},${0.05 + rnd(i + 3) * 0.1})`; x.fillRect(rnd(i + 5) * 64, rnd(i + 9) * 128, 1 + rnd(i + 2) * 2, 4 + rnd(i + 7) * 14); } });
        const lamp = (x: number, z: number, y = 2.5, amber = false) => {
          const g = new THREE.Group();
          // paper or amber-glass lantern: a glowing ribbed shell around the bulb
          const lm = new THREE.MeshStandardMaterial({ color: amber ? 0xd98a3a : 0xf1dfbc, emissive: amber ? 0xe2762d : 0xffc98a, emissiveIntensity: amber ? 0.7 : 0.6, roughness: 0.7, emissiveMap: lanternTex }); lm.side = THREE.DoubleSide;
          const sh = lathe([[0.02, 0.2], [0.11, 0.18], [0.19, 0.08], [0.21, -0.04], [0.17, -0.16], [0.09, -0.24], [0.02, -0.26]], lm); sh.position.y = -0.32;
          for (let i = 0; i < 3; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(0.205 - i * 0.012, 0.004, 6, 28), mat(0x3a2a20, 0.6)); rib.rotation.x = Math.PI / 2; rib.position.y = -0.32 + 0.1 - i * 0.1; g.add(rib); }
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), glow); bulb.position.y = -0.32;
          const lg = glowSprite(1.2, 0.28); lg.position.y = -0.34;
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.2, 6), ink); cord.position.y = 0.6 - 0.1;
          g.add(lg, sh, bulb, cord); g.position.set(x, y, z); scene.add(g);
        };
        for (const x of [-1.2, 0, 1.2]) lamp(x, -0.5); lamp(-4.6, -3.2, 2.5, true); lamp(4.6, -3.2, 2.5, true); lamp(-5.5, 2.6, 2.3, true);
        const bk = (x: number, y: number, z: number, n: number, c0: number) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.04 + rnd(i + c0) * 0.02, 0.2 + rnd(i + c0 + 3) * 0.06, 0.16), mat([0x2f4a45, 0x9a3b2a, 0xd9c9a6, 0x241C17, 0xE2762D][(i + c0) % 5], 0.8)); m.position.set(x + i * 0.065, y + 0.12, z); m.rotation.z = i === n - 1 ? -0.28 : (rnd(i + c0 + 9) - 0.5) * 0.05; if (i === n - 1) m.position.x += 0.05; m.castShadow = true; scene.add(m); } };
        bk(-5.5, 0.525, -4.4, 6, 0); bk(-4.2, 1.525, -4.4, 5, 2); bk(-5.6, 2.025, -4.4, 4, 1); bk(3.9, 0.525, -4.4, 6, 3); bk(4.9, 2.025, -4.4, 5, 4);
        for (const [x, z] of [[-2.2, 3.4], [2.2, 3.4]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.4), mat(0x9c8b72, 0.95)); m.position.set(x, 0.43, z); m.castShadow = true; scene.add(m); }
        const till = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.28), ink); till.position.set(5.6, 1.1, 2.0); till.castShadow = true; scene.add(till);
        const bagM = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.12), paper); bagM.position.set(5.6, 1.19, 3.1); bagM.castShadow = true; scene.add(bagM);
        // lights: low ambient, one accent spot per display, one soft key from above the open room
        const amb = new THREE.HemisphereLight(0xd8e2ff, 0x2a1d14, 0.15); scene.add(amb);
        const key = new THREE.DirectionalLight(0xfff0d8, 0); key.position.set(6, 13, 9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
        Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 }); scene.add(key);
        const spots: THREE.SpotLight[] = [];
        for (const p of LIGHTS) {
          const sp = new THREE.SpotLight(0xffd29a, 36, 12, 0.62, 1, 1.5); sp.position.set(p[0], 3.1, p[1] + 1.4); sp.target.position.set(p[0], 0.9, p[1]); scene.add(sp, sp.target); spots.push(sp);
        }
        // night look: low ambient, accent pools carry the scene
        scene.background = new THREE.Color(0x1a130f); scene.fog = new THREE.Fog(0x1a130f, 18, 42); r.toneMappingExposure = 1.0;
        amb.intensity = 0.24; key.intensity = 0.1; scene.environmentIntensity = 0.3;
        wall.color.set(0x6f5d4e); wood.color.set(0xa8968a);
        // realism: contact shadows, price cards, glows, flames, window light, sign, door
        const blobM = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
        const blobG = new THREE.PlaneGeometry(1, 1);
        const blob = (x: number, y: number, z: number, sx: number, sz: number, o = 1) => { const m = new THREE.Mesh(blobG, o === 1 ? blobM : Object.assign(blobM.clone(), { opacity: o })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.set(sx, sz, 1); m.renderOrder = 1; scene.add(m); };
        const onRug = (x: number, z: number) => Math.abs(x) < 2.5 && Math.abs(z + 0.5) < 1.7;
        for (const f of FIXTURES) { if (f.mat === "rug" || f.mat === "art" || f.mat === "brass") continue; if (f.pos[1] - f.size[1] / 2 > 0.02 || (f.size[0] < 0.1 && f.size[1] > 1.5)) continue; blob(f.pos[0], onRug(f.pos[0], f.pos[2]) ? 0.025 : 0.004, f.pos[2], f.size[0] + 0.4, f.size[2] + 0.4); }
        blob(-4.6, 0.004, -4.4, 3.6, 0.9); blob(4.6, 0.004, -4.4, 3.6, 0.9); blob(0, 0.026, -0.5, 3.8, 1.5, 0.7);
        for (const s of SPOTS) blob(s.pos[0], s.pos[1] + 0.003, s.pos[2], 0.22, 0.22, 0.8);
        for (const [x, z, k] of [[-6.3, -4.4, 1.3], [6.3, -4.4, 1.3], [-6.2, 4.4, 1.5], [6.2, 4.6, 1.1], [-3.0, -4.5, 0.8], [3.0, -4.5, 0.8]]) blob(x, 0.004, z, 0.9 * k, 0.9 * k);
        // price cards in front of every product
        for (const s of SPOTS) { if (s.soon) continue; const c = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.002, 0.045), paper); c.position.set(s.pos[0], s.pos[1] + 0.002, s.pos[2] + 0.12); c.rotation.x = -0.12; scene.add(c); }
        // candle flames: flicker and glow
        // small light source above every product: a tiny LED puck under the shelf board, or a thin cord bulb for table and plinth items
        const shaftTex2 = tex(64, 128, (x) => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 128); x.globalCompositeOperation = "destination-in"; const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, "rgba(0,0,0,0)"); h.addColorStop(0.5, "rgba(0,0,0,1)"); h.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = h; x.fillRect(0, 0, 64, 128); });
        const ledM = new THREE.MeshBasicMaterial({ color: 0xfff1cf, fog: false }), puckM = mat(0x241C17, 0.5);
        for (const s of SPOTS) {
          const shelf = s.shape === "tin" || s.shape === "box" || s.shape === "bundle"; const [x, y, z] = s.pos; const g = new THREE.Group();
          if (shelf) { const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 20), puckM); pk.position.set(x, y + 0.455, z); const led = new THREE.Mesh(new THREE.CircleGeometry(0.032, 20), ledM); led.rotation.x = Math.PI / 2; led.position.set(x, y + 0.444, z); g.add(pk, led); const gl = glowSprite(0.4, 0.75); gl.position.set(x, y + 0.42, z); g.add(gl); }
          else { const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.7, 6), puckM); cord.position.set(x, y + 0.85, z); const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 12), puckM); cap.position.set(x, y + 0.53, z); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), ledM); bulb.position.set(x, y + 0.49, z); const gl = glowSprite(0.45, 0.8); gl.position.set(x, y + 0.49, z); g.add(cord, cap, bulb, gl); }
          const cone = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.42), new THREE.MeshBasicMaterial({ map: shaftTex2, color: 0xffd9a0, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, fog: false })); cone.position.set(x, y + 0.22, z); g.add(cone);
          scene.add(g);
        }
        // ceiling track with spot heads over the shelves and the table (walk mode, part of the shell)
        const trackM = mat(0x16110d, 0.5, 0.3);
        for (const [tz, xs] of [[-3.7, [-5.2, -4.0, 4.0, 5.2]], [-0.5, [-1.2, -0.4, 0.4, 1.2]]] as const) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(w - 1, 0.04, 0.05), trackM); rail.position.set(0, h - 0.02, tz); shell.add(rail);
          for (const hx of xs) { const hd = new THREE.Group(); const can = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.14, 14), trackM); can.position.y = -0.07; const lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 14), ledM); lens.rotation.x = Math.PI / 2; lens.position.y = -0.141; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), trackM); st.position.y = 0.04; hd.add(can, lens, st); hd.position.set(hx, h - 0.06, tz); hd.rotation.x = tz < -3 ? -0.25 : 0; shell.add(hd); }
        }
        // counter: card machine, receipt roll, wrapping paper, ribbon spools and more bags
        const glassM = new THREE.MeshStandardMaterial({ color: 0xdfe8ee, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false });
        const kraft = mat(0xb28a5e, 0.9), cardM = mat(0xfff4dc, 0.9);
        const put = (m: THREE.Mesh, x: number, y: number, z: number, cast = true) => { m.position.set(x, y, z); m.castShadow = cast; scene.add(m); return m; };
        put(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.16), ink), 5.6, 1.065, 2.35);
        const scr = put(new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.05), new THREE.MeshBasicMaterial({ color: 0x9fe0b8 })), 5.6, 1.083, 2.33, false); scr.rotation.x = -Math.PI / 2 + 0.3;
        const rr = put(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 18), cardM), 5.6, 1.1, 2.0 - 0.0 + 0.0, false); rr.position.set(5.74, 1.065, 2.15); rr.rotation.z = Math.PI / 2;
        const wr = put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 20), kraft), 5.6, 1.075, 3.35); wr.rotation.x = Math.PI / 2;
        for (const [k, c] of [[0, 0xE2762D], [1, 0x2f4a45], [2, 0x9a3b2a]] as const) { const sp = put(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 16), mat(c, 0.6)), 5.5 + k * 0.1, 1.055, 2.7); sp.rotation.z = 0; }
        const bag2 = put(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.11), kraft), 5.78, 1.17, 2.9); bag2.rotation.y = 0.25;
        // tester station: a pedestal with three bell jars over scent samples and a note card
        const tx = 3.9, tz2 = 3.7;
        const ped = put(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.88, 28), oak), tx, 0.44, tz2); const top = put(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 32), fm.brass), tx, 0.9, tz2); ped.receiveShadow = true; top.receiveShadow = true;
        blob(tx, 0.004, tz2, 0.9, 0.9, 0.9);
        for (const [k, a] of [[0, -0.18], [1, 0.0], [2, 0.18]] as const) {
          const jx = tx + Math.sin(a * 5) * 0.2 + (k === 1 ? 0.04 : 0), jz = tz2 - Math.cos(a * 5) * 0.08 - 0.04;
          const jar = put(lathe([[0.001, 0.2], [0.05, 0.19], [0.085, 0.13], [0.09, 0.0]], glassM), jx, 0.92, jz, false); (jar.material as THREE.Material).side = THREE.DoubleSide;
          put(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.07, 16), mat([0xE2762D, 0xd9c9a6, 0x2f4a45][k], 0.7)), jx, 0.955, jz);
        }
        const note = put(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.1), cardM), tx, 0.924, tz2 + 0.2, false); note.rotation.x = -0.1;
        const tg = glowSprite(0.8, 0.18); tg.position.set(tx, 1.25, tz2); scene.add(tg);
        const flames: { m: THREE.Object3D; g: THREE.Sprite; k: number }[] = [];
        for (const s of SPOTS) { if (s.shape !== "tin") continue; const fl = (objs[s.id].children[0] as THREE.Group).children[3]; const g = glowSprite(0.22, 0.9); g.position.set(s.pos[0], s.pos[1] + 0.095, s.pos[2]); scene.add(g); flames.push({ m: fl, g, k: flames.length * 2.1 }); }
        // incense and dhoop smoke, simulated: every particle is a parcel of hot air.
        // buoyancy lifts it while it is hot, it cools exponentially, drag pulls it toward the room air, the room air carries a slow draft plus a divergence-free
        // turbulence that only switches on a little above the ember (a laminar thread first, then curls), and walking through the room pushes it aside.
        // all particles live in one pool and render as a single Points draw.
        const SMK = {
          stick: { rate: 4, life: 6.5, B: 0.22, tau: 1.1, kd: 2.2, tur: 0.035, s0: 0.006, g: 0.011, a: 0.06, lam: 0.12 },
          dhoop: { rate: 2, life: 7, B: 0.35, tau: 1.8, kd: 1.6, tur: 0.05, s0: 0.016, g: 0.028, a: 0.035, lam: 0.06 },
        };
        const smokeSrc: { x: number; y: number; z: number; k: "stick" | "dhoop" }[] = [];
        for (const s of SPOTS) {
          if (s.soon) continue; const g = objs[s.id]; g.updateMatrixWorld(true);
          const wp = (x: number, y: number, z: number) => g.localToWorld(new THREE.Vector3(x, y, z));
          const tips: [THREE.Vector3, "stick" | "dhoop", number][] = [];
          if (s.shape === "box") tips.push([wp(0, 0.345, 0), "stick", 0.05]);
          else if (s.shape === "bundle") tips.push([wp(-0.012, 0.225, 0), "stick", 0.05], [wp(0.012, 0.225, 0.006), "stick", 0.0]);
          else if (s.shape === "cones") for (const [x, z] of [[0, 0], [0.04, 0.02], [-0.03, 0.035]]) tips.push([wp(x, 0.052, z), "dhoop", 0.045]);
          for (const [t, k, gs] of tips) { smokeSrc.push({ x: t.x, y: t.y, z: t.z, k }); if (gs) { const eg = glowSprite(gs, 0.9); eg.position.copy(t); scene.add(eg); } }
        }
        const smokeLite = innerWidth < 700 ? 0.5 : 1;
        const sBase: number[] = [], sCap: number[] = []; let NP = 0;
        for (const q of smokeSrc) { const P = SMK[q.k]; const cap = Math.ceil(P.rate * smokeLite * P.life * 1.2) + 2; sBase.push(NP); sCap.push(cap); NP += cap; }
        const spos = new Float32Array(NP * 3), svel = new Float32Array(NP * 3), sage = new Float32Array(NP), slife = new Float32Array(NP), stemp = new Float32Array(NP);
        const sA = new Float32Array(NP), sS = new Float32Array(NP), sT = new Float32Array(NP), sR = new Float32Array(NP), sSrc = new Uint16Array(NP);
        for (let i = 0; i < NP; i++) { sage[i] = 1; slife[i] = 1; sR[i] = Math.random() * 6.283; }
        smokeSrc.forEach((_, si) => { for (let i = 0; i < sCap[si]; i++) sSrc[sBase[si] + i] = si; });
        const sgeo = new THREE.BufferGeometry();
        const posAttr = new THREE.BufferAttribute(spos, 3).setUsage(THREE.DynamicDrawUsage), aAttr = new THREE.BufferAttribute(sA, 1).setUsage(THREE.DynamicDrawUsage), sAttr = new THREE.BufferAttribute(sS, 1).setUsage(THREE.DynamicDrawUsage), tAttr = new THREE.BufferAttribute(sT, 1).setUsage(THREE.DynamicDrawUsage);
        sgeo.setAttribute("position", posAttr); sgeo.setAttribute("aA", aAttr); sgeo.setAttribute("aS", sAttr); sgeo.setAttribute("aT", tAttr); sgeo.setAttribute("aR", new THREE.BufferAttribute(sR, 1));
        const smokeM = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, fog: false, uniforms: { uK: { value: 600 }, uLight: { value: 0.55 } },
          vertexShader: `attribute float aA, aS, aT, aR; uniform float uK; varying float vA, vT, vR;
            void main() { vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aS * uK / -mv.z, 90.0); vA = aA; vT = aT; vR = aR; }`,
          fragmentShader: `uniform float uLight; varying float vA, vT, vR;
            float hs(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
            float vn(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
            void main() {
              vec2 c = gl_PointCoord - 0.5; float cs = cos(vR), sn = sin(vR); c = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
              float d = length(c) * 2.0; float soft = 1.0 - smoothstep(0.0, 1.0, d); soft *= soft;
              float n = vn(c * 4.0 + vR * 3.0) * 0.6 + vn(c * 9.0 + vR) * 0.4;
              vec3 col = mix(vec3(0.56, 0.58, 0.64), vec3(0.95, 0.68, 0.42), smoothstep(0.35, 1.0, vT)) * uLight;
              gl_FragColor = vec4(col, soft * (0.3 + n) * vA);
            }`,
        });
        const smokePts = new THREE.Points(sgeo, smokeM); smokePts.frustumCulled = false; smokePts.renderOrder = 3; scene.add(smokePts);
        const sAcc = new Float32Array(smokeSrc.length), sHead = new Uint16Array(smokeSrc.length);
        const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
        const smokeStep = (dt: number, t: number, cx: number, cy: number, cz: number, vx: number, vz: number) => {
          const dx0 = 0.012 * Math.sin(t * 0.13) + 0.008, dz0 = 0.008 * Math.cos(t * 0.11 + 1);
          smokeSrc.forEach((q, si) => {
            const P = SMK[q.k]; sAcc[si] += P.rate * smokeLite * dt;
            while (sAcc[si] >= 1) { sAcc[si] -= 1; const i = sBase[si] + sHead[si]; sHead[si] = (sHead[si] + 1) % sCap[si]; const j = i * 3;
              spos[j] = q.x + (Math.random() - 0.5) * 0.003; spos[j + 1] = q.y; spos[j + 2] = q.z + (Math.random() - 0.5) * 0.003;
              svel[j] = (Math.random() - 0.5) * 0.01; svel[j + 1] = 0.03 + Math.random() * 0.02; svel[j + 2] = (Math.random() - 0.5) * 0.01;
              sage[i] = 0; slife[i] = P.life * (0.85 + 0.3 * Math.random()); stemp[i] = 1; }
          });
          const wake = Math.abs(vx) + Math.abs(vz) > 0.05;
          for (let i = 0; i < NP; i++) {
            if (sage[i] >= slife[i]) { sA[i] = 0; continue; }
            const q = smokeSrc[sSrc[i]], P = SMK[q.k], j = i * 3;
            const x = spos[j], y = spos[j + 1], z = spos[j + 2], h = y - q.y;
            stemp[i] *= Math.exp(-dt / P.tau);
            const ts = P.tur * ss(P.lam, P.lam + 0.25, h);
            const ax = dx0 + ts * (Math.sin(y * 9 + t * 0.7 + 1.0) + 0.5 * Math.sin(z * 17 - t * 1.1 + 2.0));
            const az = dz0 + ts * (Math.cos(y * 8 - t * 0.6 + 3.0) + 0.5 * Math.cos(x * 15 + t * 1.2 + 4.0));
            const ay = ts * 0.3 * Math.sin(x * 11 + z * 7 + t * 0.9);
            svel[j + 1] += P.B * stemp[i] * dt;
            const k = 1 - Math.exp(-P.kd * dt);
            svel[j] += (ax - svel[j]) * k; svel[j + 1] += (ay - svel[j + 1]) * k; svel[j + 2] += (az - svel[j + 2]) * k;
            if (wake) { const ddx = x - cx, ddz = z - cz, dd = ddx * ddx + ddz * ddz, w = Math.exp(-dd / 0.6) * (Math.abs(y - cy) < 1.3 ? 1 : 0); if (w > 0.01) { svel[j] += (vx * 0.7 - svel[j]) * w * Math.min(1, dt * 5); svel[j + 2] += (vz * 0.7 - svel[j + 2]) * w * Math.min(1, dt * 5); } }
            spos[j] = x + svel[j] * dt; spos[j + 1] = y + svel[j + 1] * dt; spos[j + 2] = z + svel[j + 2] * dt;
            sage[i] += dt; const f = sage[i] / slife[i];
            const size = P.s0 + P.g * Math.sqrt(sage[i]); sS[i] = size;
            sA[i] = P.a * Math.min(1, sage[i] / 0.35) * Math.pow(Math.max(0, 1 - f), 1.5) * Math.pow(P.s0 / size, 0.8) * 2.2; sT[i] = stemp[i];
          }
          posAttr.needsUpdate = aAttr.needsUpdate = sAttr.needsUpdate = tAttr.needsUpdate = true;
        };
        for (let k = 0; k < 220; k++) smokeStep(1 / 30, k / 30, 0, 0, 0, 0, 0); // pre-roll so the smoke is already there on arrival
        let smokeT = 6, smokeLast = 0; const camLast = new THREE.Vector3();
        // no windows: a luxury store controls its own light; the glass door is the only opening
        const frameM = mat(0x1d1612, 0.6), skyTex = tex(64, 128, (x) => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#8fb0dc"); g.addColorStop(0.6, "#cfe0f5"); g.addColorStop(1, "#f3efe2"); x.fillStyle = g; x.fillRect(0, 0, 64, 128); x.fillStyle = "rgba(60,70,60,.55)"; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(8 + i * 11, 122, 14 + rnd(i) * 8, 0, 7); x.fill(); } }), paneM = new THREE.MeshBasicMaterial({ map: skyTex, fog: false });
        // sign on the back wall and a glass door on the front wall
        const signTex = tex(1024, 180, (x) => { x.fillStyle = "#F3E9D6"; x.font = "600 120px Redmarsh, Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("22° North", 512, 96); });
        // more light sources: hidden shelf strips, brass wall sconces, a backlit stone panel behind the counter
        const fadeTex = tex(8, 64, (x) => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, "rgba(255,200,120,.9)"); g.addColorStop(1, "rgba(255,170,70,0)"); x.fillStyle = g; x.fillRect(0, 0, 8, 64); });
        const addM = (o: number) => new THREE.MeshBasicMaterial({ map: fadeTex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
        const poolTex = tex(64, 64, (x) => { x.save(); x.translate(32, 0); x.scale(0.6, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, "rgba(255,196,110,.95)"); g.addColorStop(0.5, "rgba(255,170,80,.35)"); g.addColorStop(1, "rgba(255,150,60,0)"); x.fillStyle = g; x.fillRect(-60, 0, 120, 64); x.restore(); });
        const poolM = (o: number) => new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
        const stripM = new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false }), stripWash = addM(0.45);
        for (const sx of [-4.6, 4.6]) for (const sy of [0.5, 1.0, 1.5, 2.0]) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.012, 0.02), stripM); st.position.set(sx, sy - 0.034, -4.4 + 0.15); scene.add(st);
          const wash = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.42), stripWash); wash.position.set(sx, sy - 0.25, -4.4 + 0.151); scene.add(wash);
        }
        const brassM = mat(0xb08a4a, 0.35, 0.8), shadeM = new THREE.MeshBasicMaterial({ color: 0xffe0aa, fog: false, side: THREE.DoubleSide });
        for (const sxx of [-2.1, 2.1]) {
          const sg = new THREE.Group();
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20), brassM); plate.rotation.x = Math.PI / 2; plate.position.z = 0.01;
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.07), brassM); arm.position.z = 0.05;
          const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 18, 1, true, -Math.PI / 2, Math.PI), shadeM); shade.position.set(0, 0, 0.1); shade.rotation.y = Math.PI / 2 * 0 + Math.PI / 2; shade.rotation.y = 0;
          const up = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), poolM(0.6)); up.rotation.z = Math.PI; up.position.set(0, 0.47, 0.012);
          const dn = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), poolM(0.6)); dn.position.set(0, -0.47, 0.012);
          const sgl = glowSprite(0.55, 0.35); sgl.position.set(0, 0, 0.14);
          sg.add(plate, arm, shade, up, dn, sgl); sg.position.set(sxx, 2.15, -d / 2 + 0.07); shell.add(sg);
        }
        const veins = tex(512, 256, (x) => { const g = x.createRadialGradient(256, 128, 20, 256, 128, 300); g.addColorStop(0, "#ffd9a2"); g.addColorStop(1, "#d98a3c"); x.fillStyle = g; x.fillRect(0, 0, 512, 256); x.strokeStyle = "rgba(150,70,20,.28)"; x.lineWidth = 2; for (let i = 0; i < 14; i++) { x.beginPath(); let px = rnd(i) * 512, py = 0; x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += (rnd(i * 9 + k) - 0.5) * 90; py += 34; x.lineTo(px, py); } x.stroke(); } });
        const pm2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: veins, fog: false })); pm2.rotation.y = -Math.PI / 2; pm2.position.set(w / 2 - 0.065, 1.85, 2.6); shell.add(pm2);
        for (const [fx, fy, fw, fh] of [[0, 0.76, 2.46, 0.04], [0, -0.76, 2.46, 0.04], [1.23, 0, 0.04, 1.56], [-1.23, 0, 0.04, 1.56]] as const) { const fr = new THREE.Mesh(new THREE.BoxGeometry(0.03, fh, fw), brassM); fr.position.set(w / 2 - 0.075, 1.85 + fy, 2.6 + fx); shell.add(fr); }
        const pg = glowSprite(4.2, 0.28); pg.position.set(w / 2 - 0.3, 1.85, 2.6); shell.add(pg);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.46), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, fog: false })); sign.position.set(0, 3.05, -d / 2 + 0.07); shell.add(sign);
        const door = new THREE.Group(); door.position.set(0, 0, d / 2 - 0.07);
        const dpane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.3), paneM); dpane.rotation.y = Math.PI; dpane.position.y = 1.15; door.add(dpane);
        for (const [sx, sy, sz, px, py] of [[1.46, 0.08, 0.08, 0, 2.34], [0.08, 2.4, 0.08, -0.69, 1.2], [0.08, 2.4, 0.08, 0.69, 1.2], [0.08, 2.3, 0.06, 0, 1.15], [0.06, 0.06, 0.06, 0.48, 1.05]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), frameM); b.position.set(px, py, 0); door.add(b); }
        shell.add(door);
        // indirect cove lighting: a hidden warm strip along the top of every wall, washing light down the plaster
        const washTex = tex(8, 128, (x) => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 8, 128); });
        const washM = new THREE.MeshBasicMaterial({ map: washTex, color: 0xffc27a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.4, depthWrite: false, fog: false }), coveM = new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false });
        for (const [len, px, pz, ry] of [[w, 0, -d / 2 + 0.03, 0], [w, 0, d / 2 - 0.03, Math.PI], [d, -w / 2 + 0.03, 0, Math.PI / 2], [d, w / 2 - 0.03, 0, -Math.PI / 2]] as const) {
          const wsh = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.7), washM); wsh.position.set(px, h - 0.85, pz); wsh.rotation.y = ry;
          const cv = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.05), coveM); cv.position.set(px, h - 0.03, pz); cv.rotation.y = ry; shell.add(wsh, cv);
        }
        for (const [sx, sz, px, pz] of [[w, 0.04, 0, -d / 2 + 0.08], [w, 0.04, 0, d / 2 - 0.08], [0.04, d, -w / 2 + 0.08, 0], [0.04, d, w / 2 - 0.08, 0]] as const) { const sk = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.16, sz), mat(0xa89a82, 0.6)); sk.position.set(px, 0.08, pz); sk.receiveShadow = true; shell.add(sk); }
        let lastStep = 0;
        const animate = (now: number, free: boolean, moving: boolean) => {
          const tt = now / 1000;
          const sdt = Math.min(0.05, Math.max(0.001, smokeLast ? tt - smokeLast : 0.016)); smokeLast = tt;
          smokeM.uniforms.uK.value = r.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
          const cvx = free ? (cam.position.x - camLast.x) / sdt : 0, cvz = free ? (cam.position.z - camLast.z) / sdt : 0; camLast.copy(cam.position);
          if (!reduce) { smokeT += sdt; smokeStep(sdt, smokeT, cam.position.x, cam.position.y, cam.position.z, Math.max(-2, Math.min(2, cvx)), Math.max(-2, Math.min(2, cvz))); }
          if (!reduce) {
            for (const f of flames) { const fl = 1 + Math.sin(tt * 11 + f.k) * 0.12 + Math.sin(tt * 23 + f.k * 2) * 0.08; f.m.scale.set(1, 2 * fl, 1); f.g.material.opacity = 0.7 + (fl - 1) * 1.2; }
            sway.forEach((o, i) => { o.rotation.z = Math.sin(tt * 0.7 + i) * 0.012; o.rotation.x = Math.sin(tt * 0.5 + i * 2) * 0.01; });
          }
          if (free) {
            const by = 1.6 + (moving && !reduce ? Math.sin(now / 105) * 0.018 : 0); cam.position.y += (by - cam.position.y) * 0.2;
            if (moving && now - lastStep > 520) { lastStep = now; sfx.wood(); }
          }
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
        const v = new THREE.Vector3(), tmpV = new THREE.Vector3();
        const project = () => {
          const rc = el.getBoundingClientRect();
          for (const s of SPOTS) {
            const b = dots.current[s.id]; if (!b) continue;
            v.set(s.pos[0], s.pos[1] + 0.42, s.pos[2]).project(cam);
            const hide = v.z > 1; b.style.opacity = hide ? "0" : ""; b.style.pointerEvents = hide ? "none" : "";
            b.style.transform = `translate(${(v.x * 0.5 + 0.5) * rc.width}px, ${(-v.y * 0.5 + 0.5) * rc.height}px) translate(-50%, -50%)`;
          }
        };
        const lite = innerWidth < 700;
        const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
        const comp = new EffectComposer(r, rt); const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.2, 0.7, 0.96);
        comp.addPass(new RenderPass(scene, cam));
        // soft contact shadows: ambient occlusion computed from depth and normals. Glows, sprites and smoke are hidden for that pass so they do not count as solid geometry.
        const hideForAO: THREE.Object3D[] = []; scene.traverse((o) => { const mm = (o as THREE.Mesh).material as THREE.Material | undefined; if ((o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints || (mm && !Array.isArray(mm) && (mm.transparent || mm.blending === THREE.AdditiveBlending))) hideForAO.push(o); });
        const ao = new GTAOPass(scene, cam, 512, 512); ao.blendIntensity = 0.9; ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 12 });
        const aoRender = ao.render.bind(ao); ao.render = (...a: Parameters<typeof ao.render>) => { const vis = hideForAO.map((o) => o.visible); hideForAO.forEach((o) => { o.visible = false; }); aoRender(...a); hideForAO.forEach((o, i) => { o.visible = vis[i]; }); };
        comp.addPass(ao); comp.addPass(bloom); comp.addPass(new OutputPass());
        const size = () => { const rc = el.getBoundingClientRect(); r.setSize(rc.width, rc.height); comp.setSize(rc.width, rc.height); cam.aspect = rc.width / rc.height; cam.zoom = Math.max(0.4, Math.min(1, cam.aspect / 1.75)); cam.updateProjectionMatrix(); };
        size(); const ro = new ResizeObserver(size); ro.observe(el);
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const tick = () => {
          raf = requestAnimationFrame(tick);
          if (document.hidden) { last = performance.now(); return; }
          const now = performance.now(), dt = Math.min((now - last) / 1000, 0.1); last = now;
          if (tw) {
            const k = Math.min((now - tw.t0) / (reduce ? 1 : 1300), 1), e = 1 - Math.pow(1 - k, 4); cam.position.lerpVectors(tw.from[0], tw.to[0], e);
            const tg = tmpV.lerpVectors(tw.from[1], tw.to[1], e);
            if (walk) { cam.lookAt(tg); if (k >= 1) { const eu = new THREE.Euler().setFromQuaternion(cam.quaternion, "YXZ"); yaw = eu.y; pitch = eu.x; } } else ctl.target.copy(tg);
            if (k >= 1) tw = null;
          }
          let moving = false;
          if (walk && !tw) {
            if (held.has("tl")) yaw += 1.6 * dt; if (held.has("tr")) yaw -= 1.6 * dt;
            const f = (held.has("f") ? 1 : 0) - (held.has("b") ? 1 : 0), sd = (held.has("sr") ? 1 : 0) - (held.has("sl") ? 1 : 0); moving = !!(f || sd);
            if (f || sd || held.has("tl") || held.has("tr")) {
              cam.position.x += (-Math.sin(yaw) * f + Math.cos(yaw) * sd) * 2 * dt; cam.position.z += (-Math.cos(yaw) * f - Math.sin(yaw) * sd) * 2 * dt;
              cam.position.x = Math.max(-w / 2 + 0.4, Math.min(w / 2 - 0.4, cam.position.x)); cam.position.z = Math.max(-d / 2 + 0.6, Math.min(d / 2 - 0.4, cam.position.z)); aim();
            }
          }
          animate(now, walk && !tw, moving);
          if (!walk) ctl.update(); if (lite) r.render(scene, cam); else comp.render(); project();
        };
        // Static meshes that share a material become one draw call. Anything that moves, sways or is picked stays separate.
        const keep = new Set<THREE.Object3D>([...Object.values(objs), ...sway, ...flames.map((f) => f.m)]);
        scene.updateMatrixWorld(true);
        const groups = new Map<string, THREE.Mesh[]>();
        scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || Array.isArray(m.material) || (m.material as THREE.Material).transparent || !m.geometry.attributes.uv) return;
          for (let a: THREE.Object3D | null = m; a; a = a.parent) if (keep.has(a)) return;
          const inShell = (() => { for (let a: THREE.Object3D | null = m; a; a = a.parent) if (a === shell) return 1; return 0; })();
          const k = [m.material.uuid, m.castShadow, m.receiveShadow, inShell].join("|");
          (groups.get(k) ?? groups.set(k, []).get(k)!).push(m);
        });
        for (const [k, list] of groups) {
          if (list.length < 3) continue;
          try {
            const geos = list.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld); for (const n of Object.keys(g.attributes)) if (n !== "position" && n !== "normal" && n !== "uv") g.deleteAttribute(n); return g; });
            const merged = mergeGeometries(geos, false); if (!merged) continue;
            const mm = new THREE.Mesh(merged, list[0].material); mm.castShadow = list[0].castShadow; mm.receiveShadow = list[0].receiveShadow; mm.matrixAutoUpdate = false;
            (k.endsWith("|1") ? shell : scene).add(mm);
            list.forEach((m) => m.removeFromParent());
          } catch { /* leave this group as separate meshes */ }
        }
        api.current = { fly, project, setMode, hold: (k, on) => { if (on) held.add(k); else held.delete(k); } }; tick(); setReady(true);
        cleanup = () => { removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("pointermove", pmv); removeEventListener("pointerup", pu); cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose(); r.dispose(); pm.dispose(); r.domElement.remove(); scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); }); };
      } catch { setFail(true); }
    })();
    return () => { dead = true; cleanup(); api.current = null; };
  }, []);


  const switchMode = (m: "orbit" | "walk") => { sfx.slide(m === "walk"); setMode(m); setZone("all"); setPick(null); api.current?.setMode(m); };
  const go = (id: string) => { sfx.tick(ZONES.findIndex((z) => z.id === id)); setZone(id); setPick(null); api.current?.fly(id); };
  const open = (s: Spot) => { sfx.wood(); setPick(s.id); setZone(s.zone); api.current?.fly(s.zone); };
  const nm = (c: { slug: string; name: string }) => LABELS[c.slug] ?? c.name;
  const info = (s: Spot) => { const c = catalog.find((x) => x.slug === s.slug); return { c, name: s.soon?.name ?? (c ? nm(c) : s.id), type: s.soon?.type ?? c?.type ?? "", scent: s.scent != null ? shop.fragrances[s.scent]?.name : undefined }; };
  const spot = SPOTS.find((s) => s.id === pick), item = spot ? info(spot) : null;
  const zoneSpots = spot ? SPOTS.filter((s) => s.zone === spot.zone) : [];
  const nextSpot = spot && zoneSpots.length > 1 ? zoneSpots[(zoneSpots.findIndex((s) => s.id === spot.id) + 1) % zoneSpots.length] : null, nextInfo = nextSpot ? info(nextSpot) : null;
  const addBag = (s: Spot) => { sfx.tap(); const c = catalog.find((x) => x.slug === s.slug); if (!c) return; const sc = s.scent ?? c.scents[0] ?? 0; window.dispatchEvent(new CustomEvent("22n-bag-add", { detail: { key: `${c.id}-${sc}-0`, name: c.name, type: c.type, option: (c.scents.length ? (shop.fragrances[sc]?.name ?? "") + ", " : "") + c.size, price: priceFor(c, sc), img: c.cartImg, contain: c.cartContain } })); };
  const visit = (c: { name: string; slug: string }) => (nav ? nav.go(c.name, `/products/${c.slug}`) : void (window.location.href = `/products/${c.slug}`));

  if (fail) return <section className="st st-fail"><h1>The store</h1><p>3D is not available on this device.</p><Button href="/collections">Browse the collection</Button></section>;
  return (
    <section className="st" aria-label="3D store" onPointerDown={() => hint && setHint(false)}>
      <div className="st-view" ref={host} />
      {!ready && <p className="st-load">Opening the store</p>}
      <div className="st-dots">
        {SPOTS.map((s) => { const f = info(s); return <button key={s.id} ref={(n) => { dots.current[s.id] = n; }} className={`st-dot${pick === s.id ? " on" : ""}`} onClick={() => open(s)} aria-label={`${f.name}${f.scent ? ", " + f.scent : ""}, ${f.type}`}><i><Icon z={s.zone} /></i></button>; })}
      </div>
      <div className="st-nav cx cx-night" style={NIGHT_PAGE}><Navbar style={{ width: "100%" }} active="store" cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} /></div>
      <div className="st-fx" aria-hidden="true" />
      <h1 className="st-sr">The store</h1>
      {hint && ready && mode === "orbit" && !pick && <p className="st-hint" role="status">Tap a pin to see a product. Drag to look around.</p>}
      <div className="st-modes">
        <div className="st-seg" role="group" aria-label="View"><button className={mode === "orbit" ? "on" : ""} aria-pressed={mode === "orbit"} onClick={() => switchMode("orbit")}>Overview</button><button className={mode === "walk" ? "on" : ""} aria-pressed={mode === "walk"} onClick={() => switchMode("walk")}>Walk</button></div>
      </div>
      <CartDrawer onCheckout={() => { setCartOpen(false); window.location.href = "/checkout"; }} open={cartOpen} lines={lines} onClose={() => { sfx.slide(false); setCartOpen(false); }}
        onQty={(key, q) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== key) : ls.map((x) => x.key === key ? { ...x, qty: Math.min(q, 20) } : x))}
        onRemove={(key) => setLines((ls) => ls.filter((x) => x.key !== key))} onRestore={(l, i) => setLines((ls) => ls.some((x) => x.key === l.key) ? ls : [...ls.slice(0, Math.max(0, i)), l, ...ls.slice(Math.max(0, i))])} />
      {item && spot && (
        <aside className="st-card" aria-live="polite">
          <button className="st-x" onClick={() => setPick(null)} aria-label="Close">×</button>
          <div className="st-head">
            <div className={`st-thumb${item.c && !spot.soon ? "" : " soon"}`}>{item.c && !spot.soon && <img src={item.c.cartImg} alt="" loading="lazy" style={{ objectFit: item.c.cartContain ? "contain" : "cover" }} />}</div>
            <div className="st-txt">
              <em>{item.type}</em><h2>{item.name}</h2>
              <p>{item.c && !spot.soon ? item.c.tagline : "Coming soon."}</p>
            </div>
          </div>
          {item.c && !spot.soon && <>
            <ul className="st-chips">
              {item.scent && <li>{item.scent}</li>}
              {item.c.size && <li>{item.c.size}</li>}
              {item.c.burnLabel && <li>{item.c.burnLabel}</li>}
            </ul>
            <button className="st-cta" onClick={() => addBag(spot)}>Add to bag<span>₹{priceFor(item.c, spot.scent ?? item.c.scents[0] ?? 0)}</span></button>
            <button className="st-link" onClick={() => visit(item.c!)}>View product</button>
          </>}
          {nextSpot && nextInfo && <button className="st-next" onClick={() => open(nextSpot)}><span className="st-nt">{nextInfo.c && !nextSpot.soon && <img src={nextInfo.c.cartImg} alt="" loading="lazy" style={{ objectFit: nextInfo.c.cartContain ? "contain" : "cover" }} />}</span><span><small>Next stop</small><b>{nextInfo.name}{nextInfo.scent ? `, ${nextInfo.scent}` : ""}</b></span><i aria-hidden="true">›</i></button>}
        </aside>
      )}
      {mode === "walk" && <div className="st-pad" aria-label="Move"><p>Drag to look. W A S D or arrows to move.</p>{([["f", "▲"], ["tl", "◀"], ["b", "▼"], ["tr", "▶"]] as const).map(([k, t]) => <button key={k} className={`k-${k}`} aria-label={{ f: "Forward", b: "Back", tl: "Turn left", tr: "Turn right" }[k]} onPointerDown={() => api.current?.hold(k, true)} onPointerUp={() => api.current?.hold(k, false)} onPointerLeave={() => api.current?.hold(k, false)}>{t}</button>)}</div>}
      <nav className="st-tabs" aria-label="Store zones">{ZONES.map((z) => <button key={z.id} className={zone === z.id ? "on" : ""} onClick={() => go(z.id)}>{z.label}</button>)}</nav>
    </section>
  );
}
