"use client";
import { useEffect, useRef } from "react";
import type * as T from "three";
import { SHELVES, LEDGE_TOP, LEDGE_Z, FRAME_W, FRAME_H, PRODUCTS, type GroupKey, type Kind } from "./shelf-geometry";

type Props = { night: boolean; act: GroupKey | null; onAct: (k: GroupKey | null) => void; onGo: (k: GroupKey, slug?: string) => void; labels: Record<GroupKey, string>; names: Record<string, string>; onReady: () => void };
type Item = { g: T.Group; key: GroupKey; baseY: number; t0: number; h: number; anim: (h: number) => void; top: T.Vector3 };

const ease = (x: number) => 1 - Math.pow(1 - x, 4);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

// The oak shelf (GLB) as a live 3D scene: perspective camera that follows the pointer, placeholder products standing on the ledges
// (real meshes, lit and shadowed with the shelf), hover and click on each group. Three.js loads only here, after the page is up.
// Calls onReady once the first frame is drawn so the CSS fallback can step aside; on any failure the fallback stays.
export default function ShelfCanvas(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const p = useRef(props); p.current = props;
  const api = useRef<{ night: (n: boolean) => void } | null>(null);
  useEffect(() => { api.current?.night(props.night); }, [props.night]);
  useEffect(() => {
    const host = box.current;
    if (!host) return;
    let dead = false, cleanup = () => {};
    (async () => {
      try {
        const X = await import("three");
        const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
        const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
        await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1200))]);
        if (dead) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const renderer = new X.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.outputColorSpace = X.SRGBColorSpace;
        renderer.toneMapping = X.ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true; renderer.shadowMap.type = X.PCFSoftShadowMap;
        renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y";
        host.appendChild(renderer.domElement);
        const scene = new X.Scene();
        const pm = new X.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
        const cam = new X.PerspectiveCamera(11, 1, 0.05, 20);
        const TARGET = new X.Vector3(0, 0.355, LEDGE_Z);
        const key = new X.DirectionalLight(0xfff0d8, 2.4); key.position.set(-0.7, 1.3, 1.3); key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -0.4, near: 0.2, far: 5 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.004;
        const fill = new X.HemisphereLight(0xfff4e0, 0x6b4a2a, 0.5);
        const glow = new X.PointLight(0xffa24a, 0, 2.2, 2); glow.position.set(0.25, 0.5, 0.55);
        // Night: one warm lamp from the upper front that pools on the shelf and falls off into the dark.
        const lamp = new X.SpotLight(0xffddb0, 0, 5, 0.34, 1, 2); lamp.position.set(0.3, 1.1, 1.3);
        lamp.target.position.set(0.0, 0.36, LEDGE_Z);
        lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0003; lamp.shadow.normalBias = 0.003; lamp.shadow.camera.near = 0.5; lamp.shadow.camera.far = 3;
        const rim = new X.DirectionalLight(0xffc98a, 0); rim.position.set(-1.3, 0.35, 0.7);
        // Hover: a soft warm light that blooms on the hovered group; nothing moves.
        const bloom = new X.PointLight(0xffc27a, 0, 0.7, 2); scene.add(bloom);
        scene.add(key, fill, glow, lamp, lamp.target, rim);
        // The wall the shelf is hung on: a few millimetres behind the backplates, fading out at its edges so it blends into the page.
        const fade = document.createElement("canvas"); fade.width = fade.height = 256;
        const fc = fade.getContext("2d")!, fg = fc.createRadialGradient(128, 128, 20, 128, 128, 128);
        fg.addColorStop(0, "#fff"); fg.addColorStop(0.4, "#d8d8d8"); fg.addColorStop(0.75, "#444"); fg.addColorStop(1, "#000"); fc.fillStyle = fg; fc.fillRect(0, 0, 256, 256);
        const fadeTex = new X.CanvasTexture(fade);
        // Limewash plaster: soft cloudy relief so the lamp light rakes across a real surface instead of a flat gradient.
        const pl = document.createElement("canvas"); pl.width = pl.height = 512;
        const pc = pl.getContext("2d")!; pc.fillStyle = "#808080"; pc.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 900; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 14 + Math.random() * 60, g = pc.createRadialGradient(x, y, 0, x, y, r), v = Math.random() < 0.5 ? 255 : 0; g.addColorStop(0, `rgba(${v},${v},${v},.07)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); pc.fillStyle = g; pc.fillRect(x - r, y - r, r * 2, r * 2); }
        for (let i = 0; i < 9000; i++) { const v = Math.random() < 0.5 ? 255 : 0; pc.fillStyle = `rgba(${v},${v},${v},.05)`; pc.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
        const plaster = new X.CanvasTexture(pl); plaster.wrapS = plaster.wrapT = X.RepeatWrapping; plaster.repeat.set(2, 1.6);
        const wallMat = new X.MeshStandardMaterial({ color: 0x2c2019, roughness: 0.95, metalness: 0, bumpMap: plaster, bumpScale: 2.2, transparent: true, alphaMap: fadeTex, depthWrite: false });
        const wall = new X.Mesh(new X.PlaneGeometry(1.5, 1.2), wallMat); // narrow enough that its soft edge fades out inside the canvas, so no mask is needed on the shelf ends
        wall.position.set(0.12, 0.36, -0.014); wall.receiveShadow = true; wall.renderOrder = -1; scene.add(wall);

        const gltf = await new GLTFLoader().loadAsync("/models/22-north-oak-shelves.glb");
        if (dead) { renderer.dispose(); return; }
        gltf.scene.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; const mat = m.material as T.MeshStandardMaterial; if (mat.map) mat.map.anisotropy = 8; } });
        // Shelf finish: the backplate becomes a fluted, slightly deeper oak panel; the ledge gets a fine open-pore grain relief and a satin sheen.
        const stripes = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const cx = c.getContext("2d")!; cx.fillStyle = "#808080"; cx.fillRect(0, 0, w, h); draw(cx); const t = new X.CanvasTexture(c); t.wrapS = t.wrapT = X.RepeatWrapping; t.anisotropy = 8; return t; };
        const flutes = stripes(256, 8, (c) => { const g = c.createLinearGradient(0, 0, 256, 0); for (let i = 0; i < 16; i++) { g.addColorStop(i / 16, "#222"); g.addColorStop((i + 0.5) / 16, "#eee"); } g.addColorStop(1, "#222"); c.fillStyle = g; c.fillRect(0, 0, 256, 8); });
        flutes.repeat.set(1, 1);
        const grain = stripes(512, 512, (c) => { for (let i = 0; i < 1400; i++) { const y = Math.random() * 512, v = Math.random() < 0.5 ? 255 : 0; c.fillStyle = `rgba(${v},${v},${v},${0.03 + Math.random() * 0.07})`; c.fillRect(Math.random() * 512, y, 40 + Math.random() * 300, 1); } });
        const bpMats: T.MeshStandardMaterial[] = [], ledgeMats: T.MeshStandardMaterial[] = [];
        gltf.scene.traverse((o) => {
          const m = o as T.Mesh; if (!m.isMesh) return;
          const base = m.material as T.MeshStandardMaterial, mm = base.clone();
          if (m.name.includes("backplate")) { mm.color.set(0xf2e6d2); mm.bumpMap = flutes; mm.bumpScale = 3; mm.roughness = 0.7; bpMats.push(mm); }
          else { mm.bumpMap = grain; mm.bumpScale = 1.2; mm.roughness = 0.5; ledgeMats.push(mm); }
          m.material = mm;
        });
        scene.add(gltf.scene);
        // Closed candle tiffin (real model). If it fails to load, the placeholder cylinder tin is used instead.
        let tiffin: T.Object3D | null = null, tiffinOpen: T.Object3D | null = null;
        const loadModel = async (url: string) => { try { return (await new GLTFLoader().loadAsync(url)).scene; } catch { return null; } };
        [tiffin, tiffinOpen] = await Promise.all([loadModel("/models/22-north-closed-tiffin.glb"), loadModel("/models/22-north-open-tiffin.glb")]);
        if (dead) { renderer.dispose(); return; }

        // ---- placeholder products ----
        const font = `"transat", "Helvetica Neue", Arial, sans-serif`;
        const tex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
          const c = document.createElement("canvas"); c.width = w; c.height = h;
          const ctx = c.getContext("2d")!; draw(ctx);
          const t = new X.CanvasTexture(c); t.colorSpace = X.SRGBColorSpace; t.anisotropy = 8; return t;
        };
        const text = (ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, spacing: number) => {
          ctx.fillStyle = color; ctx.font = `600 ${size}px ${font}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          (ctx as unknown as { letterSpacing: string }).letterSpacing = spacing + "px"; ctx.fillText(s, x, y);
        };
        const mat = (color: number, rough = 0.5, metal = 0) => new X.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
        const GOLD = mat(0xd9a21c, 0.3, 0.85), CREAM = mat(0xd2c2b4, 0.72), ORANGE = mat(0xcf7a40, 0.6), STONE = mat(0xd9cdb4, 0.8), STICK = mat(0xc99b55, 0.7);
        STONE.side = X.DoubleSide;
        const cyl = (rt: number, rb: number, h: number, m: T.Material, seg = 48) => new X.Mesh(new X.CylinderGeometry(rt, rb, h, seg), m);
        const bx = (w: number, h: number, d: number, m: T.Material) => new X.Mesh(new X.BoxGeometry(w, h, d), m);
        const lathe = (pts: [number, number][], m: T.Material) => new X.Mesh(new X.LatheGeometry(pts.map(([x, y]) => new X.Vector2(x, y)), 48), m);

        // GLTFLoader rewrites node names (spaces become underscores), so find the parts by their numeric prefix.
        const byPrefix = (root: T.Object3D | null | undefined, pre: string) => { let f: T.Object3D | undefined; root?.traverse((o) => { if (!f && o.name.startsWith(pre)) f = o; }); return f; };
        const cd = document.createElement("canvas"); cd.width = cd.height = 128;
        const cx2 = cd.getContext("2d")!, cg = cx2.createRadialGradient(64, 64, 4, 64, 64, 62); cg.addColorStop(0, "rgba(0,0,0,.55)"); cg.addColorStop(0.55, "rgba(0,0,0,.22)"); cg.addColorStop(1, "rgba(0,0,0,0)"); cx2.fillStyle = cg; cx2.fillRect(0, 0, 128, 128);
        const contactMat = new X.MeshBasicMaterial({ map: new X.CanvasTexture(cd), transparent: true, depthWrite: false, opacity: 0.8 });
        const items: Item[] = [];
        const picks: T.Object3D[] = [];
        const build = (kind: Kind): { g: T.Group; anim: (h: number) => void } => {
          const g = new X.Group();
          let anim = (h: number) => { void h; };
          if (kind === "tin" && tiffin) {
            // One closed tiffin. On hover the lid lifts off and slides back, showing the wax and wicks (taken from the open model).
            const t = tiffin.clone(true); g.add(t); t.scale.setScalar(1.7); t.position.y = 0; // model base is at y = 0
            const wax = byPrefix(tiffinOpen, "05");
            if (wax) t.add(wax.clone(true));
            // Brass, not cream: deeper gold, fully metallic, a touch glossier, and it picks up the environment so it reads as metal under the spot.
            t.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; const mm = (m.material as T.MeshStandardMaterial).clone(); if (mm.metalness > 0.5) { mm.color.multiply(new X.Color(0xd9a45c)); mm.metalness = 1; mm.roughness = Math.min(mm.roughness, 0.36); mm.envMapIntensity = 1.8; } m.material = mm; });
            const lid = byPrefix(t, "02");
            const l0 = lid ? lid.position.clone() : new X.Vector3();
            lid?.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { const mm = (m.material as T.MeshStandardMaterial).clone(); mm.roughness = Math.max(mm.roughness, 0.5); mm.envMapIntensity = 0.5; m.material = mm; } }); // the open lid faces the lamp: keep its brass from mirroring it to white
            // Clamp-open: the two wire bail clasps flip off (poses taken from the open model), then the lid lifts straight up and slides back.
            const bails: { o: T.Object3D; p0: T.Vector3; q0: T.Quaternion; p1: T.Vector3; q1: T.Quaternion }[] = [];
            const find = (root: T.Object3D | null | undefined, side: string) => { let f: T.Object3D | undefined; root?.traverse((o) => { if (!f && o.name.startsWith(side) && o.name.includes("bail")) f = o; }); return f; };
            for (const side of ["Left", "Right"]) {
              const o = find(t, side), src = find(tiffinOpen, side);
              if (o && src) bails.push({ o, p0: o.position.clone(), q0: o.quaternion.clone(), p1: src.position.clone(), q1: src.quaternion.clone() });
            }
            const sm = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * c * (c * (c * 6 - 15) + 10); };
            anim = (h) => {
              const ec = sm(h / 0.4), el = Math.min(1, Math.max(0, (h - 0.4) / 0.6)); // clasps clear first, then the lid moves
              for (const b of bails) { b.o.position.lerpVectors(b.p0, b.p1, ec); b.o.quaternion.slerpQuaternions(b.q0, b.q1, ec); }
              if (!lid) return;
              // The lid swings up on its back edge like a hinged tin and stands open, leaning slightly past vertical.
              const bk = 1.2, u = el - 1, f = 1 + (bk + 1) * u * u * u + bk * u * u; // weighted swing: gathers speed, overshoots a touch, settles
              const a = -1.85 * Math.max(0, f), c = Math.cos(a), sn = Math.sin(a);
              const py = 0.0267, pz = -0.0248, lift = 0.004 * Math.sin(Math.PI * Math.min(1, el * 1.6));
              lid.quaternion.setFromAxisAngle(new X.Vector3(1, 0, 0), a);
              lid.position.set(l0.x, l0.y + lift + py - (py * c - pz * sn), l0.z + pz - (py * sn + pz * c));
            };
          } else if (kind === "tin" || kind === "tin-open") {
            const body = cyl(0.062, 0.062, 0.075, GOLD); body.position.y = 0.0375; g.add(body);
            const lab = new X.Mesh(new X.CylinderGeometry(0.0626, 0.0626, 0.04, 32, 1, true, -0.62, 1.24),
              new X.MeshStandardMaterial({ map: tex(512, 128, (c) => text(c, "22° NORTH", 256, 64, 62, "#3a2606", 10)), transparent: true, roughness: 0.5, metalness: 0.2 }));
            lab.position.y = 0.036; lab.rotation.y = 0; g.add(lab);
            const lid = new X.Group(); const lidMesh = cyl(0.066, 0.066, 0.016, GOLD); lid.add(lidMesh); g.add(lid);
            const open = kind === "tin-open";
            if (open) { const wax = cyl(0.054, 0.054, 0.004, mat(0xf3e9d6, 0.9)); wax.position.y = 0.0735; g.add(wax); }
            const base = open ? 0.9 : 0;
            anim = (h) => {
              const o = Math.max(base, h);
              lid.position.set(0.075 * o, 0.083 + 0.012 * o, 0); lid.rotation.set(0, 0, -0.5 * o);
              lid.position.x += open ? 0.012 : 0; if (open) lid.position.y = 0.03;
            };
            if (open) { lid.position.set(0.085, 0.03, 0); lid.rotation.z = -0.9; }
            anim(0);
          } else if (kind === "box" || kind === "box-short") {
            const hgt = kind === "box" ? 0.17 : 0.145;
            const front = new X.MeshStandardMaterial({ map: tex(128, 512, (c) => { c.fillStyle = "#f3e9d6"; c.fillRect(0, 0, 128, 512); c.save(); c.translate(64, 256); c.rotate(Math.PI / 2); text(c, "INCENSE", 0, 0, 46, "#241c17", 14); c.restore(); }), roughness: 0.7 });
            const body = new X.Mesh(new X.BoxGeometry(0.062, hgt, 0.05), [CREAM, CREAM, CREAM, CREAM, front, CREAM]); body.position.y = hgt / 2; g.add(body);
            const band = bx(0.064, 0.014, 0.052, ORANGE); band.position.y = hgt - 0.007; g.add(band);
          } else if (kind === "bundle") {
            const sticks: T.Mesh[] = [];
            for (let i = 0; i < 9; i++) {
              const s = cyl(0.0028, 0.0028, 0.2, STICK, 8); const a = i * 2.4, r = i ? 0.0065 + 0.0065 * ((i * 7) % 3) / 2 : 0; s.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r); s.userData.bx = s.position.x; g.add(s); sticks.push(s);
            }
            const band = cyl(0.02, 0.02, 0.012, ORANGE, 24); band.position.y = 0.04; g.add(band);
            anim = (h) => sticks.forEach((s, i) => { s.rotation.z = -(i - 4) * 0.045 * h; s.position.x = (s.userData.bx as number) + (i - 4) * 0.0012 * h; });
          } else if (kind === "cones") {
            const front = new X.MeshStandardMaterial({ map: tex(256, 128, (c) => { c.fillStyle = "#f3e9d6"; c.fillRect(0, 0, 256, 128); text(c, "CONES", 128, 70, 34, "#241c17", 8); }), roughness: 0.7 });
            const body = new X.Mesh(new X.BoxGeometry(0.076, 0.058, 0.056), [CREAM, CREAM, CREAM, CREAM, front, CREAM]); body.position.y = 0.029; g.add(body);
            const lid = new X.Group(); const l = bx(0.079, 0.014, 0.059, ORANGE); l.position.set(0, 0.007, 0.0295); lid.add(l); lid.position.set(0, 0.058, -0.0295); g.add(lid);
            anim = (h) => { lid.rotation.x = -0.55 * h; };
          } else if (kind === "tray") {
            const t = lathe([[0, 0], [0.06, 0], [0.085, 0.018], [0.08, 0.02], [0.058, 0.006], [0, 0.006]], STONE); g.add(t);
            anim = (h) => { g.rotation.z = 0.09 * h; };
          } else {
            const c = lathe([[0, 0], [0.032, 0], [0.037, 0.075], [0.034, 0.075], [0.03, 0.005], [0, 0.005]], STONE); g.add(c);
          }
          return { g, anim };
        };
        PRODUCTS.forEach((pr, i) => {
          const { g, anim } = build(pr.kind);
          const cs = new X.Mesh(new X.PlaneGeometry(0.2, 0.12), contactMat); cs.rotation.x = -Math.PI / 2; cs.position.y = 0.0008; cs.renderOrder = 1; g.add(cs); // soft grounding shadow under every product
          const baseY = SHELVES[pr.s].y + LEDGE_TOP;
          g.position.set(pr.x, baseY, LEDGE_Z);
          g.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.userData.key = pr.g; m.userData.slug = pr.slug; m.userData.idx = i; picks.push(m); } });
          const top = new X.Box3().setFromObject(g); const tp = new X.Vector3((top.min.x + top.max.x) / 2, top.max.y + 0.05 + (pr.kind === "tin" ? 0.045 : 0), LEDGE_Z);
          scene.add(g);
          items.push({ g, key: pr.g, baseY, t0: 1.0 + i * 0.09, h: 0, anim, top: tp });
        });
        // The tag sits over the first product of the active group.
        // Boutique lighting: a warm LED strip under the two upper shelves washes light down onto the shelf below.
        const ledMat = new X.MeshBasicMaterial({ color: 0xffd9a0 }); const leds: T.SpotLight[] = [];
        ([0, 1] as const).forEach((si) => {
          const sh = SHELVES[si], strip = new X.Mesh(new X.BoxGeometry(sh.w - 0.12, 0.004, 0.006), ledMat);
          strip.position.set(sh.x0 + sh.w / 2, sh.y - 0.003, LEDGE_Z + 0.05); scene.add(strip);
          // Concealed under-shelf LED: a wide, feathered cone that washes the backplate and ledge of the shelf below and fades toward its front edge.
          const cx = sh.x0 + sh.w / 2, nx = SHELVES[si + 1];
          const sp = new X.SpotLight(0xffcf94, 0, 0.8, 1.15, 1, 1.6); sp.position.set(cx, sh.y - 0.012, LEDGE_Z + 0.07);
          sp.target.position.set(cx, nx.y + 0.05, 0.0); scene.add(sp, sp.target); leds.push(sp);
        });
        // Top shelf has no shelf above it: a narrow soft wash from the upper front so it gets the same light-to-shade falloff.
        { const sh = SHELVES[0], cx = sh.x0 + sh.w / 2; const sp = new X.SpotLight(0xffcf94, 0, 1.2, 0.5, 1, 1.6); sp.position.set(cx, sh.y + 0.3, 0.4); sp.target.position.set(cx, sh.y + 0.07, 0.02); scene.add(sp, sp.target); leds.push(sp); }
        // Accent layer (the one that matters): a narrow, feathered, shadow-casting spot per shelf, aimed at its products from above and in front.
        // The wood itself stays dark, so each product group is ~10x brighter than its surround (the hierarchy luxury stores light for).
        const acc: T.SpotLight[] = [];
        ([0, 1, 2] as const).forEach((si) => {
          const sh = SHELVES[si], ps = PRODUCTS.filter((q) => q.s === si), mx = ps.reduce((a, q) => a + q.x, 0) / ps.length;
          const spread = Math.max(...ps.map((q) => q.x)) - Math.min(...ps.map((q) => q.x));
          const sp = new X.SpotLight(0xffe2bd, 0, 1.6, 0.36 + spread * 0.55, 1, 2); const hero = ps.find((q) => q.kind === "bundle" || q.kind === "tin") ?? ps[ps.length - 1], tx = (mx + hero.x) / 2; // brightest on the lead product, falling off toward its neighbours
          sp.position.set(tx + 0.05, sh.y + 0.36, 0.5);
          sp.target.position.set(tx, sh.y + 0.045, 0.03); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0004; sp.shadow.normalBias = 0.004; sp.shadow.radius = 5;
          sp.shadow.camera.near = 0.3; sp.shadow.camera.far = 1.2; scene.add(sp, sp.target); acc.push(sp);
        });
        const firstOf = (k: GroupKey) => items.find((it) => it.key === k);

        // ---- camera, pointer, loop ----
        const size = { w: 1, h: 1, rest: 2 };
        const resize = () => {
          const mob = window.matchMedia("(max-width: 900px), (orientation: portrait)").matches; // phone: the shelf is centred and nothing bleeds off the right
          wall.scale.x = mob ? 0.8 : 1; wall.position.x = mob ? 0 : 0.2;
          const r = host.getBoundingClientRect(); if (!r.width) return;
          renderer.setSize(r.width, r.height, false); size.w = r.width; size.h = r.height;
          cam.aspect = r.width / r.height; cam.updateProjectionMatrix();
          const t = Math.tan((cam.fov * Math.PI) / 360);
          size.rest = Math.max((FRAME_H / 2) / t, (FRAME_W / 2) / (t * cam.aspect)) * 1.14;
        };
        const ro = new ResizeObserver(resize); ro.observe(host); resize();
        const ptr = { x: 0, y: 0, cx: 0, cy: 0 };
        const ray = new X.Raycaster(); const ndc = new X.Vector2();
        const pick = (e: PointerEvent | MouseEvent) => {
          const r = host.getBoundingClientRect();
          ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
          ray.setFromCamera(ndc, cam);
          const hit = ray.intersectObjects(picks, false)[0];
          return hit ? { key: hit.object.userData.key as GroupKey, slug: hit.object.userData.slug as string, idx: hit.object.userData.idx as number } : null;
        };
        let hov: GroupKey | null = null; let hovIdx = -1; // hovIdx: the exact product under the pointer (-1 when the row in the list is hovered)
        const onMove = (e: PointerEvent) => {
          const r = host.getBoundingClientRect();
          ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.y = ((e.clientY - r.top) / r.height) * 2 - 1;
          if (e.pointerType === "touch") return;
          const h = pick(e), k = h?.key ?? null; host.style.cursor = k ? "pointer" : ""; hovIdx = h ? h.idx : -1;
          if (k !== hov) { hov = k; p.current.onAct(k); }
        };
        const onLeave = () => { ptr.x = 0; ptr.y = 0; hovIdx = -1; if (hov) { hov = null; p.current.onAct(null); } host.style.cursor = ""; };
        const onClick = (e: MouseEvent) => { const h = pick(e); if (h) p.current.onGo(h.key, h.slug); };
        host.addEventListener("pointermove", onMove); host.addEventListener("pointerleave", onLeave); host.addEventListener("click", onClick);

        const setNight = (n: boolean) => {
          key.color.set(n ? 0xffe2bc : 0xfff0d8); key.intensity = n ? 0 : 2.4;
          fill.intensity = n ? 0.14 : 0.5; scene.environmentIntensity = n ? 0.2 : 0.7;
          glow.intensity = 0; lamp.intensity = 0; rim.intensity = n ? 0.3 : 0; leds.forEach((l) => { l.intensity = n ? 0.55 : 0.15; }); acc.forEach((a) => { a.intensity = n ? 2.4 : 0; });
          bpMats.forEach((b) => b.color.set(n ? 0x6a5242 : 0xf2e6d2)); ledgeMats.forEach((b) => b.color.set(n ? 0xa88470 : 0xffffff)); ledMat.color.set(n ? 0xb8864a : 0x9c8a6c);
          renderer.toneMappingExposure = 1;
          wallMat.color.set(n ? 0x2c2019 : 0xe8dcc4); wallMat.opacity = n ? 1 : 0.85;
        };
        api.current = { night: setNight }; setNight(p.current.night);

        let raf = 0, visible = true, started = false, t0 = 0, last = performance.now();
        const v = new X.Vector3();
        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          if (!visible) { last = now; return; }
          const dt = Math.min(0.05, (now - last) / 1000); last = now;
          if (!started) { started = true; t0 = now; }
          const t = (now - t0) / 1000;
          const k = reduce ? 1 : ease(clamp01(t / 2.8));
          const sm = 1 - Math.exp(-dt * 4);
          ptr.cx += (ptr.x - ptr.cx) * sm; ptr.cy += (ptr.y - ptr.cy) * sm;
          const sw = reduce ? 0 : k; // after the entrance: a barely-there breathing drift plus a touch of pointer parallax
          const az = (1 - k) * 0.5 + sw * (Math.sin(t * 0.31) * 0.005 + ptr.cx * 0.014);
          const el = 0.06 + (1 - k) * 0.28 + sw * (Math.sin(t * 0.23 + 1) * 0.003 - ptr.cy * 0.007);
          const dist = size.rest * (0.38 + 0.62 * k);
          const tg = TARGET.clone(); tg.x += (1 - k) * 0.28; tg.y += (1 - k) * 0.12;
          cam.position.set(tg.x + dist * Math.sin(az) * Math.cos(el), tg.y + dist * Math.sin(el), tg.z + dist * Math.cos(az) * Math.cos(el));
          cam.lookAt(tg);
          const active = p.current.act;
          for (const it of items) {
            const s = reduce ? 1 : ease(clamp01((t - it.t0) / 0.8));
            it.g.scale.setScalar(Math.max(0.001, s));
            { const to = active === it.key ? 1 : 0, step = dt / (to ? 1.15 : 0.9); it.h = to > it.h ? Math.min(to, it.h + step) : Math.max(to, it.h - step); } // fixed-duration ramp, eased in the lid and glow
            it.anim(it.h);
            it.g.position.y = it.baseY;
          }
          let hs = 0; const gp = new X.Vector3(); let gn = 0;
          for (const it of items) if (it.key === active) { gp.add(it.top); gn++; }
          for (const it of items) hs = Math.max(hs, it.h);
          if (gn) { gp.divideScalar(gn); bloom.position.set(gp.x, gp.y - 0.03, LEDGE_Z + 0.12); }
          bloom.intensity = hs * hs * (p.current.night ? 0.07 : 0.03);
          renderer.render(scene, cam);
          const el2 = tag.current;
          if (el2) {
            const it = active ? (hovIdx >= 0 && items[hovIdx]?.key === active ? items[hovIdx] : firstOf(active)) : null;
            if (it) {
              v.copy(it.top); v.project(cam);
              el2.style.transform = `translate(${((v.x * 0.5 + 0.5) * size.w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * size.h).toFixed(1)}px) translate(-50%, -100%)`;
              el2.textContent = (it === firstOf(active!) && hovIdx < 0 ? p.current.labels[active!] : (p.current.names[PRODUCTS[items.indexOf(it)].slug] ?? p.current.labels[active!])) + " →"; el2.style.opacity = "1";
            } else el2.style.opacity = "0";
          }
          if (!ready) { ready = true; p.current.onReady(); }
        };
        let ready = false;
        const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0 }); io.observe(host);
        raf = requestAnimationFrame(frame);
        cleanup = () => {
          cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
          host.removeEventListener("pointermove", onMove); host.removeEventListener("pointerleave", onLeave); host.removeEventListener("click", onClick);
          renderer.dispose(); pm.dispose(); renderer.domElement.remove();
        };
      } catch { /* no WebGL or file: the CSS version stays */ }
    })();
    return () => { dead = true; api.current = null; cleanup(); };
  }, []);
  return <div ref={box} className="sh-canvas" aria-hidden="true"><div ref={tag} className="sh-tag3d" /></div>;
}
