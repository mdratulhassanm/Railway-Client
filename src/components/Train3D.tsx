import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Interactive 3D Bangladesh Railway train at Dhaka station, dusk.
 * Drag to rotate, scroll/pinch to zoom. Coach chips fly the camera to a
 * coach; auto-rotate pauses on interaction and resumes after 6s idle.
 * Everything is procedural (canvas textures, shader sky) — no assets.
 */
const COACHES = [
  { code: 'KA', cls: 'Snigdha', note: 'AC chair · 40 seats · 2 + 2', color: 0x1463a6 },
  { code: 'KHA', cls: 'Shovon Chair', note: 'Chair coach · 48 seats · 2 + 2', color: 0x0e7a5f },
  { code: 'GA', cls: 'AC Berth', note: 'Sleeping berths · 32 berths', color: 0xd9511a },
];

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

/** Deterministic PRNG so the scene looks identical on every load. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** Shared-geometry cache: identical boxes/cylinders reuse one geometry. */
const geoCache = new Map<string, THREE.BufferGeometry>();
function boxGeo(w: number, h: number, d: number) {
  const key = `b${w}|${h}|${d}`;
  let g = geoCache.get(key);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); geoCache.set(key, g); }
  return g;
}
function cylGeo(rTop: number, rBot: number, h: number, seg = 16) {
  const key = `c${rTop}|${rBot}|${h}|${seg}`;
  let g = geoCache.get(key);
  if (!g) { g = new THREE.CylinderGeometry(rTop, rBot, h, seg); geoCache.set(key, g); }
  return g;
}

function std(color: number, roughness = 0.6, metalness = 0.1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(
  w: number, h: number, d: number, mat: THREE.Material,
  x = 0, y = 0, z = 0, cast = true, receive = true,
) {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

function cyl(
  rTop: number, rBot: number, h: number, mat: THREE.Material,
  x = 0, y = 0, z = 0, seg = 16,
) {
  const m = new THREE.Mesh(cylGeo(rTop, rBot, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ */
/* Procedural canvas textures                                          */
/* ------------------------------------------------------------------ */

function canvasTexture(
  w: number, h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat?: [number, number],
) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

/** Speckled noise fill used for ground / ballast / paving. */
function speckle(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  base: string, flecks: string[], count: number, seed: number, size = 2,
) {
  const rand = mulberry32(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = flecks[Math.floor(rand() * flecks.length)];
    ctx.globalAlpha = 0.25 + rand() * 0.6;
    const s = 1 + rand() * size;
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

function glowTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeGlow(tex: THREE.Texture, color: number, scale: number, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: tex, color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(scale);
  return s;
}

/* ------------------------------------------------------------------ */
/* Shared materials (created once per scene mount)                     */
/* ------------------------------------------------------------------ */

interface Palette {
  darkMetal: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  roofGrey: THREE.MeshStandardMaterial;
  frameDark: THREE.MeshStandardMaterial;
  glassLit: THREE.MeshStandardMaterial[];
  glassDark: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  orange: THREE.MeshStandardMaterial;
  navy: THREE.MeshStandardMaterial;
  bellows: THREE.MeshStandardMaterial;
  glow: THREE.Texture;
}

function makePalette(glow: THREE.Texture): Palette {
  return {
    darkMetal: std(0x1c2126, 0.55, 0.55),
    steel: std(0x8d99a6, 0.35, 0.85),
    chrome: std(0xc9d4de, 0.18, 0.95),
    roofGrey: std(0xd7dde3, 0.5, 0.25),
    frameDark: std(0x10161d, 0.5, 0.4),
    glassLit: [0xffd98a, 0xffc978, 0xffe6b0].map((c) =>
      new THREE.MeshStandardMaterial({
        color: c, emissive: 0xffa94d, emissiveIntensity: 1.15, roughness: 0.35,
      })),
    glassDark: new THREE.MeshStandardMaterial({
      color: 0x16324a, roughness: 0.12, metalness: 0.7,
      emissive: 0x0a1c2c, emissiveIntensity: 0.5,
    }),
    white: std(0xf2f5f8, 0.45, 0.1),
    orange: std(0xf26a1b, 0.45, 0.15),
    navy: std(0x0b2a4a, 0.5, 0.2),
    bellows: std(0x14181d, 0.9, 0.05),
    glow,
  };
}

/* ------------------------------------------------------------------ */
/* Bogie with wheels, hubs, axles, side frames                         */
/* ------------------------------------------------------------------ */

function buildBogie(P: Palette, axles: number[], length: number) {
  const g = new THREE.Group();
  g.add(box(length, 0.3, 1.72, P.darkMetal, 0, 0.62, 0));
  for (const sz of [-0.86, 0.86]) {
    g.add(box(length, 0.34, 0.12, P.frameDark, 0, 0.52, sz)); // side frame
    g.add(box(length * 0.5, 0.16, 0.14, P.darkMetal, 0, 0.74, sz)); // spring plank
  }
  const wheelMat = std(0x2b3138, 0.38, 0.8);
  for (const wx of axles) {
    const axle = cyl(0.055, 0.055, 1.56, P.steel, wx, 0.63, 0, 10);
    axle.rotation.x = Math.PI / 2;
    g.add(axle);
    for (const wz of [-0.78, 0.78]) {
      const wheel = cyl(0.3, 0.3, 0.12, wheelMat, wx, 0.63, wz, 24);
      wheel.rotation.x = Math.PI / 2;
      const hub = cyl(0.11, 0.11, 0.16, P.steel, wx, 0.63, wz, 14);
      hub.rotation.x = Math.PI / 2;
      const flange = cyl(0.34, 0.34, 0.035, wheelMat, wx, 0.63, wz - Math.sign(wz) * 0.07, 24);
      flange.rotation.x = Math.PI / 2;
      g.add(wheel, hub, flange);
    }
    for (const sz of [-0.86, 0.86]) {
      g.add(cyl(0.09, 0.09, 0.2, P.steel, wx, 0.66, sz, 10)); // coil spring
    }
  }
  return g;
}

/** Rounded coach roof: shallow cylinder arc spanning the body width. */
function roundedRoof(P: Palette, length: number, width: number, edgeY: number, mat?: THREE.Material) {
  const R = 2.0;
  const half = Math.asin((width / 2) / R);
  const geo = new THREE.CylinderGeometry(
    R, R, length, 24, 1, true, Math.PI / 2 - half, half * 2,
  );
  geo.rotateZ(Math.PI / 2); // axis -> X, arc -> top
  const mesh = new THREE.Mesh(geo, mat ?? P.roofGrey);
  // circle centre sits below the eaves so the arc edges meet edgeY
  mesh.position.y = edgeY - R * Math.cos(half);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Small canvas number/code plate. */
function plateTexture(lines: string[], bg = '#0b2a4a', fg = '#ffffff') {
  return canvasTexture(256, 96, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lines.length === 1) {
      ctx.font = '800 52px system-ui, sans-serif';
      ctx.fillText(lines[0], w / 2, h / 2 + 2);
    } else {
      ctx.font = '800 40px system-ui, sans-serif';
      ctx.fillText(lines[0], w / 2, h / 2 - 20);
      ctx.font = '600 24px system-ui, sans-serif';
      ctx.globalAlpha = 0.85;
      ctx.fillText(lines[1], w / 2, h / 2 + 24);
    }
  });
}

function addPlate(
  parent: THREE.Group, tex: THREE.Texture,
  w: number, h: number, x: number, y: number, z: number, flip = false,
) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.1 }),
  );
  m.position.set(x, y, z);
  if (flip) m.rotation.y = Math.PI;
  parent.add(m);
  return m;
}

/* ------------------------------------------------------------------ */
/* Coach                                                               */
/* ------------------------------------------------------------------ */

interface CoachResult {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
}

function buildCoach(
  P: Palette, color: number, code: string, cls: string, seed: number,
): CoachResult {
  const rand = mulberry32(seed);
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color, roughness: 0.34, metalness: 0.28,
    emissive: 0xff8c3a, emissiveIntensity: 0,
  });
  const darker = new THREE.Color(color).multiplyScalar(0.55);
  const darkMat = std(darker.getHex(), 0.5, 0.2);

  // body, skirt, livery stripes
  g.add(box(6.6, 1.9, 2.1, bodyMat, 0, 1.75, 0));
  g.add(box(6.62, 0.34, 2.12, darkMat, 0, 0.94, 0));
  g.add(box(6.62, 0.15, 2.12, P.white, 0, 1.3, 0));
  g.add(box(6.63, 0.07, 2.13, P.orange, 0, 1.45, 0));
  g.add(box(6.62, 0.09, 2.12, darkMat, 0, 2.66, 0)); // cantrail
  g.add(box(6.3, 0.3, 1.9, P.frameDark, 0, 0.66, 0)); // underframe

  // rounded roof + end caps + AC pods
  g.add(roundedRoof(P, 6.7, 2.24, 2.7));
  for (const ex of [-3.32, 3.32]) g.add(box(0.07, 0.36, 2.16, darkMat, ex, 2.85, 0));
  for (const ax of [-1.7, 1.7]) {
    g.add(box(1.5, 0.17, 1.15, P.roofGrey, ax, 3.06, 0));
    g.add(box(1.3, 0.05, 0.95, P.steel, ax, 3.16, 0));
  }

  // windows with frames, mullions, varied lit/unlit glass
  const frameGeo = boxGeo(0.8, 0.8, 0.05);
  const glassGeo = boxGeo(0.67, 0.67, 0.06);
  const mullGeo = boxGeo(0.045, 0.67, 0.07);
  for (let i = 0; i < 7; i++) {
    const wx = -2.55 + i * 0.85;
    for (const side of [-1, 1]) {
      const lit = rand() > 0.28;
      const glassMat = lit
        ? P.glassLit[Math.floor(rand() * P.glassLit.length)]
        : P.glassDark;
      const frame = new THREE.Mesh(frameGeo, P.frameDark);
      frame.position.set(wx, 2.06, side * 1.055);
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.set(wx, 2.06, side * 1.06);
      const mull = new THREE.Mesh(mullGeo, P.frameDark);
      mull.position.set(wx, 2.06, side * 1.062);
      g.add(frame, glass, mull);
    }
  }

  // end doors (both sides) with lit porthole, handle, steps, handrails
  for (const dx of [-3.02, 3.02]) {
    for (const side of [-1, 1]) {
      g.add(box(0.6, 1.72, 0.07, darkMat, dx, 1.66, side * 1.055));
      g.add(box(0.34, 0.5, 0.08, P.glassLit[1], dx, 2.12, side * 1.06));
      const handle = cyl(0.018, 0.018, 0.3, P.chrome, dx + 0.2, 1.55, side * 1.12, 8);
      g.add(handle);
      g.add(box(0.62, 0.07, 0.34, P.steel, dx, 0.72, side * 1.18));
      g.add(box(0.62, 0.07, 0.4, P.steel, dx, 0.44, side * 1.24));
      for (const hx of [dx - 0.38, dx + 0.38]) {
        g.add(cyl(0.02, 0.02, 1.5, P.chrome, hx, 1.55, side * 1.14, 8));
      }
    }
    // gangway face on each end
    g.add(box(0.1, 1.78, 1.36, P.bellows, Math.sign(dx) * 3.33, 1.72, 0));
    g.add(box(0.12, 0.62, 0.5, P.glassDark, Math.sign(dx) * 3.34, 2.1, 0));
  }

  // code plates both sides
  const plate = plateTexture([code, cls.toUpperCase()]);
  addPlate(g, plate, 1.0, 0.36, 0, 1.32, 1.07);
  addPlate(g, plate, 1.0, 0.36, 0, 1.32, -1.07, true);

  // bogies
  for (const bx of [-2.35, 2.35]) {
    const bogie = buildBogie(P, [-0.55, 0.55], 1.7);
    bogie.position.x = bx;
    g.add(bogie);
  }
  return { group: g, bodyMat };
}

/** Ribbed gangway bellows bridging the gap between two vehicles. */
function buildBellows(P: Palette, width: number) {
  const g = new THREE.Group();
  g.add(box(width, 1.8, 1.34, P.bellows, 0, 1.72, 0));
  const ribs = Math.max(2, Math.round(width / 0.16));
  for (let i = 0; i < ribs; i++) {
    const x = -width / 2 + (i + 0.5) * (width / ribs);
    g.add(box(0.055, 1.88, 1.42, P.frameDark, x, 1.72, 0));
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Locomotive                                                          */
/* ------------------------------------------------------------------ */

interface LocoResult {
  group: THREE.Group;
  stackPos: THREE.Vector3; // local exhaust position (for smoke)
  headGlow: THREE.Sprite;
}

function buildLocomotive(P: Palette): LocoResult {
  const g = new THREE.Group();
  const hoodMat = new THREE.MeshStandardMaterial({
    color: 0x0e7a5f, roughness: 0.36, metalness: 0.3,
  });
  const hoodDark = std(0x09503e, 0.5, 0.25);

  // frame + walkway
  g.add(box(6.4, 0.34, 2.16, P.frameDark, 0, 0.72, 0));
  g.add(box(6.5, 0.08, 2.3, P.steel, 0, 0.92, 0));
  g.add(box(0.5, 0.55, 1.7, P.orange, 3.35, 0.55, 0)); // pilot / plow

  // long hood (front, +X) with panel seams and grilles
  g.add(box(3.7, 1.42, 1.78, hoodMat, 1.15, 1.67, 0));
  g.add(box(3.72, 0.14, 1.8, P.white, 1.15, 1.28, 0));
  g.add(box(3.73, 0.07, 1.81, P.orange, 1.15, 1.42, 0));
  for (let i = 0; i < 4; i++) {
    const px = -0.35 + i * 0.95;
    for (const side of [-1, 1]) {
      g.add(box(0.78, 0.92, 0.04, hoodDark, px, 1.78, side * 0.9));
      g.add(box(0.66, 0.8, 0.045, P.frameDark, px, 1.78, side * 0.905));
    }
  }
  // nose taper + chevron
  g.add(box(0.55, 1.15, 1.95, hoodMat, 3.12, 1.5, 0));
  for (const s of [-1, 1]) {
    const chev = box(0.06, 0.16, 0.95, P.orange, 3.42, 1.32, s * 0.42);
    chev.rotation.x = s * 0.62;
    g.add(chev);
  }

  // cab with glass, roof arc, sun visors
  g.add(box(1.8, 2.15, 2.14, P.navy, -1.75, 2.0, 0));
  g.add(box(1.82, 0.13, 2.16, P.white, -1.75, 1.28, 0));
  g.add(box(1.83, 0.07, 2.17, P.orange, -1.75, 1.42, 0));
  const cabRoof = roundedRoof(P, 1.95, 2.28, 3.08, P.roofGrey);
  cabRoof.position.x = -1.75;
  g.add(cabRoof);
  for (const side of [-1, 1]) {
    g.add(box(1.15, 0.72, 0.06, P.glassDark, -1.75, 2.62, side * 1.08));
    g.add(box(1.3, 0.06, 0.3, P.navy, -1.75, 3.04, side * 1.18)); // visor
    g.add(box(0.55, 1.5, 0.06, hoodDark, -2.42, 1.7, side * 1.08)); // cab door
  }
  g.add(box(0.06, 0.72, 1.5, P.glassDark, -0.83, 2.62, 0)); // front glass
  g.add(box(0.06, 0.72, 0.08, P.navy, -0.82, 2.62, 0)); // centre pillar

  // short hood behind cab
  g.add(box(0.85, 1.1, 1.7, hoodMat, -3.05, 1.5, 0));

  // roof gear: exhaust stacks, muffler, radiator fans, horn, beacon
  g.add(box(1.5, 0.22, 1.1, hoodDark, 0.55, 2.48, 0));
  const stackPos = new THREE.Vector3(0.25, 2.85, 0);
  for (const sx of [0.25, 0.85]) {
    g.add(cyl(0.13, 0.17, 0.34, P.darkMetal, sx, 2.72, 0, 14));
    g.add(cyl(0.16, 0.16, 0.06, P.frameDark, sx, 2.9, 0, 14));
  }
  for (const fx of [1.75, 2.45]) {
    const fan = cyl(0.42, 0.42, 0.1, P.frameDark, fx, 2.42, 0, 24);
    g.add(fan);
    g.add(cyl(0.1, 0.1, 0.14, P.steel, fx, 2.44, 0, 12));
  }
  for (const s of [-1, 1]) { // twin horn trumpets on cab roof
    const horn = cyl(0.035, 0.11, 0.42, P.chrome, -1.35, 3.32, s * 0.22, 12);
    horn.rotation.z = Math.PI / 2 - 0.12;
    g.add(horn);
  }
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xffb84d, emissive: 0xff9500, emissiveIntensity: 2.2,
    }),
  );
  beacon.position.set(-2.25, 3.34, 0);
  g.add(beacon);

  // handrails along walkway + stanchions + steps
  for (const side of [-1, 1]) {
    const rail = cyl(0.02, 0.02, 6.1, P.chrome, 0.1, 1.62, side * 1.13, 8);
    rail.rotation.z = Math.PI / 2;
    g.add(rail);
    for (let i = 0; i < 7; i++) {
      g.add(cyl(0.016, 0.016, 0.68, P.chrome, -2.8 + i * 0.97, 1.28, side * 1.13, 6));
    }
    for (const sx of [-2.5, 2.9]) {
      g.add(box(0.55, 0.06, 0.3, P.steel, sx, 0.66, side * 1.2));
      g.add(box(0.55, 0.06, 0.36, P.steel, sx, 0.38, side * 1.26));
    }
  }

  // number plates
  const plate = plateTexture(['3012', 'BANGLADESH RAILWAY']);
  addPlate(g, plate, 0.95, 0.36, -1.55, 1.72, 1.085);
  addPlate(g, plate, 0.95, 0.36, -1.55, 1.72, -1.085, true);
  const frontPlate = plateTexture(['3012']);
  const fp = addPlate(g, frontPlate, 0.8, 0.3, 3.41, 1.78, 0);
  fp.rotation.y = Math.PI / 2;

  // headlight: housing, lens, glow, volumetric cone, spotlight, ditch lights
  const housing = cyl(0.2, 0.23, 0.22, P.frameDark, 3.42, 2.18, 0, 18);
  housing.rotation.z = Math.PI / 2;
  g.add(housing);
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 20),
    new THREE.MeshStandardMaterial({
      color: 0xfff3cf, emissive: 0xffd76a, emissiveIntensity: 3.4,
    }),
  );
  lens.position.set(3.54, 2.18, 0);
  lens.rotation.y = Math.PI / 2;
  g.add(lens);
  const headGlow = makeGlow(P.glow, 0xffd98a, 1.9, 0.95);
  headGlow.position.set(3.62, 2.18, 0);
  g.add(headGlow);

  const coneLen = 14;
  const coneGeo = new THREE.ConeGeometry(2.5, coneLen, 32, 1, true);
  coneGeo.rotateZ(Math.PI / 2); // apex toward -X …
  coneGeo.translate(coneLen / 2, 0, 0); // … apex at origin, base at +X
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(0xffc978) } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float a = pow(vUv.y, 2.4) * 0.30;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.set(3.55, 2.18, 0);
  cone.rotation.z = -0.045; // slight downward tilt
  g.add(cone);

  const beam = new THREE.SpotLight(0xffd9a0, 260, 44, 0.4, 0.55, 1.6);
  beam.position.set(3.55, 2.18, 0);
  beam.target.position.set(20, 0.2, 0);
  g.add(beam, beam.target);

  for (const s of [-1, 1]) {
    const ditch = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfff3cf, emissive: 0xffd76a, emissiveIntensity: 2.6,
      }),
    );
    ditch.position.set(3.44, 1.02, s * 0.72);
    const dg = makeGlow(P.glow, 0xffd98a, 0.55, 0.8);
    dg.position.copy(ditch.position);
    g.add(ditch, dg);
  }

  // fuel tank + air reservoirs between bogies
  g.add(box(2.2, 0.55, 1.5, P.darkMetal, 0, 0.42, 0));
  for (const s of [-1, 1]) {
    const tank = cyl(0.21, 0.21, 1.6, P.steel, 0, 0.48, s * 0.92, 14);
    tank.rotation.z = Math.PI / 2;
    g.add(tank);
  }

  // Co-Co bogies
  for (const bx of [-2.05, 2.05]) {
    const bogie = buildBogie(P, [-0.62, 0, 0.62], 2.1);
    bogie.position.x = bx;
    g.add(bogie);
  }
  return { group: g, stackPos, headGlow };
}

/* ------------------------------------------------------------------ */
/* Sky, stars, moon                                                    */
/* ------------------------------------------------------------------ */

function buildSky(P: Palette) {
  const g = new THREE.Group();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.72, 0, 0.42).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 zenith  = vec3(0.035, 0.075, 0.17);
        vec3 mid     = vec3(0.13, 0.22, 0.38);
        vec3 horizon = vec3(0.85, 0.45, 0.24);
        vec3 below   = vec3(0.10, 0.09, 0.10);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, zenith, smoothstep(0.18, 0.65, h));
        col = mix(below, col, smoothstep(-0.12, 0.005, h));
        // warm sunset glow around the sun azimuth, hugging the horizon
        vec3 flat = normalize(vec3(vDir.x, 0.0, vDir.z));
        float sunAmt = pow(max(dot(flat, uSunDir), 0.0), 3.0);
        float band = exp(-abs(h - 0.015) * 7.0);
        col += vec3(1.0, 0.48, 0.18) * sunAmt * band * 0.85;
        col += vec3(1.0, 0.62, 0.30) * pow(max(dot(vDir, normalize(uSunDir + vec3(0.0, 0.06, 0.0))), 0.0), 40.0) * 0.9;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(95, 40, 20), skyMat);
  g.add(dome);

  // stars (upper sky only, brighter near zenith)
  const rand = mulberry32(777);
  const starCount = 850;
  const pos = new Float32Array(starCount * 3);
  const col = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const y = 0.04 + Math.pow(rand(), 0.75) * 0.96;
    const r = Math.sqrt(Math.max(0, 1 - y * y)) * 92;
    pos[i * 3] = Math.cos(theta) * r;
    pos[i * 3 + 1] = y * 92;
    pos[i * 3 + 2] = Math.sin(theta) * r;
    const b = (0.25 + rand() * 0.75) * (0.12 + Math.min(1, y * 2.2) * 0.88);
    const warm = rand() > 0.8;
    col[i * 3] = b;
    col[i * 3 + 1] = b * (warm ? 0.88 : 0.94);
    col[i * 3 + 2] = b * (warm ? 0.75 : 1.0);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 1.5, sizeAttenuation: false, vertexColors: true,
    transparent: true, opacity: 0.9, depthWrite: false, fog: false,
  }));
  g.add(stars);

  // moon disc + halo
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 32),
    new THREE.MeshBasicMaterial({ color: 0xf4ecd8, fog: false }),
  );
  moon.position.set(-38, 21, -46);
  moon.lookAt(0, 4, 0);
  const moonGlow = makeGlow(P.glow, 0xdfe8ff, 15, 0.5);
  moonGlow.position.copy(moon.position);
  g.add(moon, moonGlow);
  return g;
}

/* ------------------------------------------------------------------ */
/* Ground, tracks                                                      */
/* ------------------------------------------------------------------ */

function buildTrack(P: Palette, z: number, length: number) {
  const g = new THREE.Group();
  const ballastTex = canvasTexture(256, 256, (ctx, w, h) =>
    speckle(ctx, w, h, '#3d3a38', ['#55504b', '#2c2a28', '#6b655e', '#484440'], 2600, 42, 3),
    [length / 3, 1.2]);
  const ballast = new THREE.Mesh(
    boxGeo(length, 0.16, 3.5),
    new THREE.MeshStandardMaterial({ map: ballastTex, roughness: 1 }),
  );
  ballast.position.set(0, 0.05, z);
  ballast.receiveShadow = true;
  g.add(ballast);

  // sleepers: one InstancedMesh with per-instance tint variation
  const spacing = 0.92;
  const count = Math.floor(length / spacing);
  const sleepers = new THREE.InstancedMesh(
    boxGeo(0.36, 0.09, 2.35), std(0x4a3826, 0.95, 0), count,
  );
  const dummy = new THREE.Object3D();
  const rand = mulberry32(99);
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    dummy.position.set(-length / 2 + (i + 0.5) * spacing, 0.155, z);
    dummy.rotation.y = (rand() - 0.5) * 0.012;
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
    tint.setScalar(0.8 + rand() * 0.45);
    sleepers.setColorAt(i, tint);
  }
  sleepers.receiveShadow = true;
  sleepers.castShadow = false;
  g.add(sleepers);

  // rails: foot + polished head
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xd9e1e8, roughness: 0.22, metalness: 0.95,
  });
  for (const rz of [-0.75, 0.75]) {
    g.add(box(length, 0.05, 0.17, P.darkMetal, 0, 0.225, z + rz, false, true));
    g.add(box(length, 0.09, 0.075, railMat, 0, 0.285, z + rz, false, true));
  }
  return g;
}

function buildGround() {
  const tex = canvasTexture(512, 512, (ctx, w, h) => {
    speckle(ctx, w, h, '#22302a', ['#2b3d31', '#1a2620', '#33463a', '#3d3a2c'], 5200, 7, 3);
  }, [18, 10]);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(190, 110),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.03;
  ground.receiveShadow = true;
  return ground;
}

/* ------------------------------------------------------------------ */
/* Station: platform, canopy, lamps, sign, benches, people             */
/* ------------------------------------------------------------------ */

interface StationResult {
  group: THREE.Group;
  lampLights: THREE.PointLight[];
  lampGlows: THREE.Sprite[];
}

function buildStation(P: Palette): StationResult {
  const g = new THREE.Group();
  const lampLights: THREE.PointLight[] = [];
  const lampGlows: THREE.Sprite[] = [];

  // platform slab with paving texture + painted edge lines
  const paveTex = canvasTexture(256, 256, (ctx, w, h) => {
    speckle(ctx, w, h, '#7d8590', ['#6b727c', '#8f97a1', '#5d646e'], 1500, 21, 2);
    ctx.strokeStyle = 'rgba(40,46,54,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo((i * w) / 4, 0); ctx.lineTo((i * w) / 4, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (i * h) / 4); ctx.lineTo(w, (i * h) / 4); ctx.stroke();
    }
  }, [26, 3]);
  const platform = new THREE.Mesh(
    boxGeo(48, 0.58, 4.8),
    new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.9 }),
  );
  platform.position.set(0, 0.26, -4.55);
  platform.castShadow = true;
  platform.receiveShadow = true;
  g.add(platform);
  g.add(box(48, 0.03, 0.22, P.white, 0, 0.565, -2.5, false, true)); // white edge line
  g.add(box(48, 0.035, 0.42, std(0xe8b93c, 0.8, 0), 0, 0.565, -2.95, false, true)); // tactile strip
  // access ramp at each end
  for (const s of [-1, 1]) {
    const ramp = box(2.6, 0.14, 4.8, std(0x6b727c, 0.9, 0), s * 25.2, 0.26, -4.55);
    ramp.rotation.z = -s * 0.21;
    g.add(ramp);
  }

  // canopy: sloped roof, fascia, trusses, pillars
  const canopyMat = std(0x14406b, 0.55, 0.35);
  const roof = box(37, 0.13, 5.9, canopyMat, 0, 5.78, -4.75);
  roof.rotation.x = 0.055;
  g.add(roof);
  g.add(box(37, 0.52, 0.14, P.orange, 0, 5.42, -1.92)); // fascia band
  g.add(box(37, 0.1, 0.16, P.white, 0, 5.13, -1.92));
  const beamMat = std(0x3d4c5c, 0.45, 0.7);
  g.add(box(37, 0.16, 0.16, beamMat, 0, 5.52, -2.1)); // front beam
  g.add(box(37, 0.16, 0.16, beamMat, 0, 5.85, -7.3)); // rear beam
  for (let x = -18; x <= 18; x += 3) {
    const rafter = box(0.12, 0.12, 5.6, beamMat, x, 5.68, -4.7);
    rafter.rotation.x = 0.055;
    g.add(rafter);
  }
  for (let x = -16.5; x <= 16.5; x += 5.5) {
    g.add(cyl(0.13, 0.16, 5.3, beamMat, x, 3.2, -6.9, 12)); // pillar
    g.add(box(0.55, 0.18, 0.55, P.darkMetal, x, 0.64, -6.9)); // base
    const brace = box(0.1, 0.1, 4.4, beamMat, x, 4.62, -4.6); // diagonal brace
    brace.rotation.x = -0.34;
    g.add(brace);
    const tie = box(0.08, 0.08, 4.9, beamMat, x, 5.45, -4.55);
    g.add(tie);
  }

  // hanging lamps: rod + shade + bulb + glow; real light every other lamp
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe2ae, emissive: 0xffc36b, emissiveIntensity: 2.6,
  });
  let lampIndex = 0;
  for (let x = -15; x <= 15; x += 5) {
    g.add(cyl(0.02, 0.02, 0.55, P.darkMetal, x, 5.42, -4.4, 6));
    const shade = cyl(0.09, 0.34, 0.26, P.navy, x, 5.08, -4.4, 18);
    g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), bulbMat);
    bulb.position.set(x, 4.93, -4.4);
    g.add(bulb);
    const glow = makeGlow(P.glow, 0xffc98a, 1.65, 0.75);
    glow.position.copy(bulb.position);
    g.add(glow);
    lampGlows.push(glow);
    if (lampIndex % 2 === 0) {
      const light = new THREE.PointLight(0xffc98a, 42, 17, 1.9);
      light.position.set(x, 4.85, -4.2);
      g.add(light);
      lampLights.push(light);
    }
    lampIndex++;
  }

  // DHAKA station sign board (double-sided)
  const signTex = canvasTexture(1024, 220, (ctx, w, h) => {
    ctx.fillStyle = '#0b2a4a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f26a1b';
    ctx.fillRect(0, h - 26, w, 26);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, w - 20, h - 46);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '800 104px system-ui, sans-serif';
    ctx.fillText('DHAKA', w / 2, 118);
    ctx.font = '600 40px system-ui, sans-serif';
    ctx.globalAlpha = 0.88;
    ctx.fillText('ঢাকা  ·  BANGLADESH RAILWAY  ·  PLATFORM 1', w / 2, 172);
  });
  for (const px of [-2.4, 2.4]) g.add(cyl(0.07, 0.07, 3.4, beamMat, -6 + px, 2.25, -6.35, 10));
  g.add(box(5.6, 1.25, 0.1, P.navy, -6, 3.55, -6.35));
  addPlate(g, signTex, 5.5, 1.18, -6, 3.55, -6.29);
  addPlate(g, signTex, 5.5, 1.18, -6, 3.55, -6.41, true);

  // benches
  const benchWood = std(0x7a5230, 0.8, 0.05);
  for (const bx of [-12.5, 1.5, 11]) {
    const bench = new THREE.Group();
    for (let i = 0; i < 3; i++) bench.add(box(2.4, 0.07, 0.16, benchWood, 0, 1.02, -0.2 + i * 0.2));
    for (let i = 0; i < 2; i++) {
      const back = box(2.4, 0.15, 0.06, benchWood, 0, 1.38 + i * 0.26, -0.34 - i * 0.05);
      back.rotation.x = -0.18;
      bench.add(back);
    }
    for (const lx of [-1.0, 1.0]) bench.add(box(0.1, 0.48, 0.55, P.darkMetal, lx, 0.79, 0));
    bench.position.set(bx, 0, -5.9);
    g.add(bench);
  }

  // waiting passengers (simple stylised figures) + luggage
  const people: Array<[number, number, number, number]> = [
    // x, z, body colour, facing
    [-9.5, -3.6, 0xc0392b, 0.3], [-8.8, -3.9, 0x2471a3, -0.2],
    [6.8, -3.7, 0x7d3c98, 0.15], [13.5, -4.1, 0x1e8449, -0.4],
    [-1.5, -5.55, 0xb7950b, 3.1],
  ];
  const skinMat = std(0x9c6644, 0.7, 0);
  for (const [px, pz, col, face] of people) {
    const person = new THREE.Group();
    const body = cyl(0.16, 0.21, 0.95, std(col, 0.75, 0), 0, 0.98, 0, 12);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skinMat);
    head.position.y = 1.62;
    head.castShadow = true;
    const legs = cyl(0.13, 0.16, 0.55, std(0x2c3e50, 0.8, 0), 0, 0.28, 0, 10);
    person.add(body, head, legs);
    person.position.set(px, 0.55, pz);
    person.rotation.y = face;
    g.add(person);
  }
  g.add(box(0.55, 0.75, 0.28, std(0x922b21, 0.6, 0.1), -9.05, 0.93, -3.35)); // suitcase
  g.add(box(0.7, 0.5, 0.5, std(0x9a7b4f, 0.85, 0), 7.35, 0.8, -3.5)); // crate
  g.add(box(0.6, 0.42, 0.44, std(0x7e6640, 0.85, 0), 7.3, 1.26, -3.52));

  return { group: g, lampLights, lampGlows };
}

/* ------------------------------------------------------------------ */
/* Catenary poles + wires, colour-light signals                        */
/* ------------------------------------------------------------------ */

function buildCatenary(P: Palette) {
  const g = new THREE.Group();
  const mastMat = std(0x46545f, 0.45, 0.75);
  const poleX = [-21, -10.5, 0, 10.5, 21];
  for (const px of poleX) {
    g.add(cyl(0.09, 0.13, 6.6, mastMat, px, 3.3, 3.1, 10));
    g.add(box(0.5, 0.3, 0.5, P.darkMetal, px, 0.15, 3.1));
    const arm = box(0.09, 0.09, 3.4, mastMat, px, 6.35, 1.45);
    g.add(arm);
    const diag = box(0.06, 0.06, 3.3, mastMat, px, 6.05, 1.55);
    diag.rotation.x = 0.32;
    g.add(diag);
    g.add(cyl(0.025, 0.025, 0.75, mastMat, px, 5.95, 0, 6)); // drop tube
  }
  // contact wire (straight) + catenary wire (sagging spans) + droppers
  const wireMat = new THREE.LineBasicMaterial({
    color: 0xaec4d8, transparent: true, opacity: 0.5,
  });
  const contactPts: THREE.Vector3[] = [];
  const catPts: THREE.Vector3[] = [];
  const dropPts: THREE.Vector3[] = [];
  for (let x = -26; x <= 26; x += 0.5) {
    contactPts.push(new THREE.Vector3(x, 5.58, 0));
    const span = ((x + 21) % 10.5) / 10.5; // 0..1 within a span
    const sag = Math.sin(span * Math.PI) * 0.55;
    catPts.push(new THREE.Vector3(x, 6.35 - sag, 0));
    if (Math.abs(x % 2.625) < 0.26) {
      dropPts.push(new THREE.Vector3(x, 6.35 - sag, 0), new THREE.Vector3(x, 5.58, 0));
    }
  }
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(contactPts), wireMat));
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(catPts), wireMat));
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(dropPts), wireMat));
  return g;
}

interface SignalResult { group: THREE.Group; glow: THREE.Sprite }

function buildSignal(P: Palette, aspect: 'green' | 'red'): SignalResult {
  const g = new THREE.Group();
  g.add(cyl(0.07, 0.09, 4.4, P.steel, 0, 2.2, 0, 10));
  g.add(box(0.44, 0.3, 0.44, P.darkMetal, 0, 0.15, 0));
  for (let i = 0; i < 6; i++) g.add(box(0.34, 0.04, 0.04, P.steel, 0, 0.7 + i * 0.55, -0.16));
  g.add(box(0.52, 1.25, 0.34, P.frameDark, 0, 4.35, 0)); // head
  g.add(box(0.62, 1.35, 0.05, P.darkMetal, 0, 4.35, 0.18)); // back plate
  const aspects: Array<[number, number, boolean]> = [
    [0xff3b30, 4.72, aspect === 'red'],
    [0xffb020, 4.35, false],
    [0x2ee66b, 3.98, aspect === 'green'],
  ];
  let glow: THREE.Sprite | null = null;
  for (const [col, y, lit] of aspects) {
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.115, 18),
      new THREE.MeshStandardMaterial({
        color: col, emissive: col, emissiveIntensity: lit ? 2.8 : 0.12,
        roughness: 0.3,
      }),
    );
    lens.position.set(0, y, -0.18);
    lens.rotation.y = Math.PI; // face the approaching train (-X side view)
    const hood = cyl(0.14, 0.16, 0.22, P.frameDark, 0, y + 0.05, -0.24, 12);
    hood.rotation.x = Math.PI / 2;
    g.add(lens, hood);
    if (lit) {
      glow = makeGlow(P.glow, col, 1.15, 0.85);
      glow.position.set(0, y, -0.3);
      g.add(glow);
    }
  }
  return { group: g, glow: glow as THREE.Sprite };
}

/* ------------------------------------------------------------------ */
/* Backdrop: buildings, trees, hills, water tower, grass               */
/* ------------------------------------------------------------------ */

function buildingTexture(seed: number) {
  return canvasTexture(128, 256, (ctx, w, h) => {
    const rand = mulberry32(seed);
    ctx.fillStyle = '#131c28';
    ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 6; c++) {
        const lit = rand() > 0.55;
        ctx.fillStyle = lit
          ? (rand() > 0.3 ? 'rgba(255,196,110,0.95)' : 'rgba(190,220,255,0.9)')
          : 'rgba(70,90,115,0.5)';
        ctx.fillRect(10 + c * 20, 12 + r * 17, 11, 9);
      }
    }
  });
}

function buildBackdrop() {
  const g = new THREE.Group();
  const rand = mulberry32(2024);

  // distant city silhouettes with lit windows
  const facades = [buildingTexture(11), buildingTexture(23), buildingTexture(37)];
  for (let i = 0; i < 15; i++) {
    const w = 4.5 + rand() * 5;
    const h = 6 + rand() * 11;
    const x = -46 + i * 6.4 + (rand() - 0.5) * 2.5;
    const z = -27 - rand() * 9;
    const tex = facades[i % facades.length];
    const side = new THREE.MeshBasicMaterial({ map: tex });
    const top = new THREE.MeshBasicMaterial({ color: 0x0e1622 });
    const b = new THREE.Mesh(boxGeo(w, h, 4.5), [side, side, top, top, side, side]);
    b.position.set(x, h / 2 - 0.2, z);
    g.add(b);
  }
  // low hills on the horizon
  const hillMat = std(0x1a2733, 1, 0);
  for (const [hx, hz, hr, hh] of [[-58, -48, 30, 9], [52, -52, 36, 11], [0, -62, 44, 8]] as const) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 24), hillMat);
    hill.position.set(hx, hh / 2 - 0.4, hz);
    g.add(hill);
  }

  // water tower silhouette
  const tower = new THREE.Group();
  const towerMat = std(0x27333f, 0.7, 0.4);
  for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]] as const) {
    const leg = cyl(0.09, 0.09, 7.6, towerMat, lx * 0.85, 3.8, lz * 0.85, 8);
    leg.rotation.z = -lx * 0.045;
    leg.rotation.x = lz * 0.045;
    tower.add(leg);
  }
  tower.add(cyl(2.1, 2.1, 2.6, towerMat, 0, 8.9, 0, 20));
  tower.add(cyl(0.15, 2.35, 1.1, towerMat, 0, 10.75, 0, 20));
  tower.position.set(-24, 0, -17);
  g.add(tower);

  // trees: trunk + clustered canopy blobs (shared geometry/materials)
  const trunkMat = std(0x3d2c1e, 0.95, 0);
  const leafMats = [std(0x1e4030, 0.95, 0), std(0x26503a, 0.95, 0), std(0x183528, 0.95, 0)];
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const treeSpots: Array<[number, number, number]> = [
    [-19, -11, 1.25], [-14.5, -12.5, 1.0], [16, -11.5, 1.35], [21, -10.5, 1.05],
    [26, -13, 1.4], [-27, -12, 1.3], [8, -13.5, 0.9], [-4, -14, 1.1],
    [-30, 7.5, 1.2], [30, 8, 1.3], [36, 4, 1.0], [-36, 3, 1.1],
  ];
  for (const [tx, tz, s] of treeSpots) {
    const tree = new THREE.Group();
    tree.add(cyl(0.11 * s, 0.16 * s, 1.9 * s, trunkMat, 0, 0.95 * s, 0, 8));
    const blobs = 3 + Math.floor(rand() * 2);
    for (let i = 0; i < blobs; i++) {
      const blob = new THREE.Mesh(blobGeo, leafMats[Math.floor(rand() * 3)]);
      const bs = (0.95 + rand() * 0.7) * s;
      blob.scale.set(bs, bs * 0.85, bs);
      blob.position.set(
        (rand() - 0.5) * 1.3 * s,
        (2.1 + rand() * 1.1) * s,
        (rand() - 0.5) * 1.3 * s,
      );
      blob.castShadow = true;
      tree.add(blob);
    }
    tree.position.set(tx, 0, tz);
    g.add(tree);
  }

  // grass tufts in the foreground verge (instanced cones)
  const tuftCount = 140;
  const tufts = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.16, 0.42, 6), std(0x2a4a34, 1, 0), tuftCount,
  );
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < tuftCount; i++) {
    const side = rand() > 0.72 ? -1 : 1;
    dummy.position.set(
      -30 + rand() * 60,
      0.16,
      side > 0 ? 2.6 + rand() * 6.5 : -8.6 - rand() * 3,
    );
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
    const sc = 0.7 + rand() * 1.1;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.36, 0.4, 0.16 + rand() * 0.14);
    tufts.setColorAt(i, tint);
  }
  g.add(tufts);
  return g;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function Train3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<(index: number) => void>(() => {});
  const resetRef = useRef<() => void>(() => {});
  const [active, setActive] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setFailed(true);
      return;
    }
    const height = mount.clientHeight || 380;
    const width = mount.clientWidth || 800;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x2c3247, 40, 115);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 260);
    const HOME_POS = new THREE.Vector3(15, 5.6, 17);
    const HOME_TGT = new THREE.Vector3(-0.8, 1.8, -0.6);
    camera.position.copy(HOME_POS);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(HOME_TGT);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 6;
    controls.maxDistance = 44;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI / 2.04;
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = 0.55;

    /* Lighting rig: dusk hemisphere, warm sunset key, cool fill */
    scene.add(new THREE.HemisphereLight(0x8fb4e0, 0x3a2a1c, 0.55));
    const sun = new THREE.DirectionalLight(0xffa257, 2.7);
    sun.position.set(-24, 11, 13);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 80;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x6f9fd8, 0.5);
    fill.position.set(20, 12, -14);
    scene.add(fill);

    /* Scene assembly */
    const glowTex = glowTexture();
    const P = makePalette(glowTex);
    scene.add(buildSky(P));
    scene.add(buildGround());
    scene.add(buildTrack(P, 0, 58));
    scene.add(buildTrack(P, 5.4, 58)); // second running line, foreground depth
    const station = buildStation(P);
    scene.add(station.group);
    scene.add(buildCatenary(P));
    scene.add(buildBackdrop());

    const sigGreen = buildSignal(P, 'green');
    sigGreen.group.position.set(17.6, 0, 2.55);
    sigGreen.group.rotation.y = Math.PI / 2; // aspects face the train
    scene.add(sigGreen.group);
    const sigRed = buildSignal(P, 'red');
    sigRed.group.position.set(-19.5, 0, 2.55);
    sigRed.group.rotation.y = Math.PI / 2;
    scene.add(sigRed.group);

    /* Train: locomotive + KA / KHA / GA with bellows between */
    const train = new THREE.Group();
    const loco = buildLocomotive(P);
    loco.group.position.x = 11.55;
    train.add(loco.group);
    const coachX = [4.05, -3.1, -10.25];
    const coachMats: THREE.MeshStandardMaterial[] = [];
    COACHES.forEach((c, i) => {
      const coach = buildCoach(P, c.color, c.code, c.cls, 1000 + i * 137);
      coach.group.position.x = coachX[i];
      coachMats.push(coach.bodyMat);
      train.add(coach.group);
    });
    // tail lamp on the rear coach
    const tail = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff5040, emissive: 0xe02010, emissiveIntensity: 2.4,
      }),
    );
    tail.position.set(-13.72, 1.95, 0);
    const tailGlow = makeGlow(P.glow, 0xff5040, 0.8, 0.85);
    tailGlow.position.copy(tail.position);
    train.add(tail, tailGlow);
    for (const [bx, bw] of [[7.85, 0.95], [0.48, 0.55], [-6.68, 0.55]] as const) {
      const bellows = buildBellows(P, bw);
      bellows.position.x = bx;
      train.add(bellows);
    }
    scene.add(train);

    // soft highlight pool under the focused coach
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTex, color: 0xff9a4d, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.4), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(coachX[0], 0.36, 0);
    scene.add(pool);

    /* Exhaust smoke: recycled soft sprites drifting from the stack */
    const smokeCount = reducedMotion ? 0 : 26;
    const smoke: Array<{ s: THREE.Sprite; life: number; seed: number }> = [];
    const stackWorld = loco.stackPos.clone().add(loco.group.position);
    for (let i = 0; i < smokeCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: glowTex, color: 0xb8c2cc, transparent: true, opacity: 0,
        depthWrite: false,
      });
      const s = new THREE.Sprite(mat);
      s.position.copy(stackWorld);
      scene.add(s);
      smoke.push({ s, life: i / smokeCount, seed: Math.random() * 10 });
    }

    /* Camera fly-to tween (eased, ~1.15s) + idle auto-rotate */
    interface Tween {
      start: number; dur: number;
      fromPos: THREE.Vector3; toPos: THREE.Vector3;
      fromTgt: THREE.Vector3; toTgt: THREE.Vector3;
    }
    let tween: Tween | null = null;
    let lastInteract = performance.now();
    let focused: number | null = null;

    const flyTo = (pos: THREE.Vector3, tgt: THREE.Vector3) => {
      tween = {
        start: performance.now(), dur: reducedMotion ? 1 : 1150,
        fromPos: camera.position.clone(), toPos: pos,
        fromTgt: controls.target.clone(), toTgt: tgt,
      };
      controls.autoRotate = false;
      lastInteract = performance.now();
    };
    focusRef.current = (index: number) => {
      focused = index;
      const x = coachX[index];
      pool.position.x = x;
      flyTo(new THREE.Vector3(x + 3.6, 3.6, 10.2), new THREE.Vector3(x, 1.65, 0));
    };
    resetRef.current = () => {
      focused = null;
      flyTo(HOME_POS.clone(), HOME_TGT.clone());
    };
    const onInteract = () => {
      tween = null; // user grab cancels any flight
      controls.autoRotate = false;
      lastInteract = performance.now();
    };
    controls.addEventListener('start', onInteract);
    renderer.domElement.addEventListener('wheel', onInteract, { passive: true });

    /* Render loop */
    let raf = 0;
    let firstFrame = true;
    const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const now = performance.now();

      // idle vibration (loco idles a touch harder than the coaches)
      if (!reducedMotion) {
        train.position.y = Math.sin(t * 9.5) * 0.006 + Math.sin(t * 23) * 0.0025;
        loco.group.position.y = Math.sin(t * 17) * 0.008;
      }

      // exhaust smoke lifecycle
      for (const p of smoke) {
        p.life += dt * 0.16;
        if (p.life > 1) p.life -= 1;
        const l = p.life;
        p.s.position.set(
          stackWorld.x - l * 3.4 + Math.sin(p.seed + l * 5) * 0.35 * l,
          stackWorld.y + l * 3.1,
          stackWorld.z + Math.cos(p.seed + l * 4) * 0.3 * l,
        );
        const sc = 0.55 + l * 2.6;
        p.s.scale.set(sc, sc, 1);
        (p.s.material as THREE.SpriteMaterial).opacity =
          Math.sin(Math.min(l * 1.15, 1) * Math.PI) * 0.16;
      }

      // tasteful lamp breathing / signal + headlight shimmer
      const flicker = 1 + Math.sin(t * 13.7) * 0.018 + Math.sin(t * 4.3) * 0.02;
      station.lampLights.forEach((l, i) => {
        l.intensity = 42 * (i === 1 ? flicker : 1 + Math.sin(t * 3 + i * 2.1) * 0.03);
      });
      station.lampGlows.forEach((gl, i) => {
        const s = 1.65 * (1 + Math.sin(t * 2.6 + i * 1.7) * 0.035);
        gl.scale.set(s, s, 1);
      });
      const sigPulse = 1.12 + Math.sin(t * 2.2) * 0.07;
      sigGreen.glow.scale.set(sigPulse, sigPulse, 1);
      const headPulse = 1.9 + Math.sin(t * 7.3) * 0.05;
      loco.headGlow.scale.set(headPulse, headPulse, 1);

      // coach highlight easing
      coachMats.forEach((m, i) => {
        const target = focused === i ? 0.34 : 0;
        m.emissiveIntensity += (target - m.emissiveIntensity) * Math.min(1, dt * 6);
      });
      const poolTarget = focused === null ? 0 : 0.34;
      poolMat.opacity += (poolTarget - poolMat.opacity) * Math.min(1, dt * 5);

      // camera tween
      if (tween) {
        const k = Math.min(1, (now - tween.start) / tween.dur);
        const e = easeInOutCubic(k);
        camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
        controls.target.lerpVectors(tween.fromTgt, tween.toTgt, e);
        if (k >= 1) { tween = null; lastInteract = now; }
      } else if (!reducedMotion && !controls.autoRotate && now - lastInteract > 6000) {
        controls.autoRotate = true; // resume after 6s idle
      }

      controls.update();
      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        setReady(true);
      }
    };
    animate();

    /* Resize via ResizeObserver (covers layout changes, not just window) */
    const onResize = () => {
      const w = mount.clientWidth || width;
      const h = mount.clientHeight || height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (ro) ro.observe(mount);
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onInteract);
      renderer.domElement.removeEventListener('wheel', onInteract);
      controls.dispose();
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      const texs = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(m)) m.forEach((mm) => mats.add(mm));
        else if (m) mats.add(m);
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      mats.forEach((m) => {
        const withMap = m as THREE.MeshStandardMaterial;
        if (withMap.map) texs.add(withMap.map);
        m.dispose();
      });
      texs.forEach((tx) => tx.dispose());
      geos.forEach((geo) => geo.dispose());
      geoCache.clear();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      focusRef.current = () => {};
      resetRef.current = () => {};
    };
  }, []);

  if (failed) {
    return (
      <div className="flex h-[380px] items-center justify-center bg-navy2 px-6 text-center text-sm font-semibold text-[#b9d0e4]">
        3D view is not available on this device (WebGL blocked). You can still search and book below.
      </div>
    );
  }

  const activeCoach = active === null ? null : COACHES[active];
  return (
    <div
      className="relative h-[380px] overflow-hidden"
      style={{
        background:
          'radial-gradient(58% 42% at 82% 68%, rgba(255,166,88,.55) 0%, rgba(255,166,88,0) 62%), linear-gradient(180deg,#16283f 0%,#27435f 34%,#5b6d80 58%,#c98a5e 76%,#3d3a38 77%,#26292d 100%)',
      }}
    >
      <style>{`
        @keyframes train3d-card-in {
          from { opacity: 0; transform: translateY(8px) scale(.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes train3d-spin { to { transform: rotate(360deg); } }
        .train3d-card-in { animation: train3d-card-in .45s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) {
          .train3d-card-in { animation: none; }
        }
      `}</style>

      {/* WebGL canvas (fades in once the first frame is on screen) */}
      <div
        ref={mountRef}
        role="img"
        aria-label="Interactive 3D train at Dhaka station at dusk. Drag to rotate, pinch or scroll to zoom."
        className="h-full w-full cursor-grab touch-none transition-opacity duration-700 active:cursor-grabbing"
        style={{ opacity: ready ? 1 : 0 }}
      />

      {/* cinematic vignette + legibility gradients */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(115% 90% at 50% 42%, rgba(0,0,0,0) 55%, rgba(4,12,24,.42) 100%), linear-gradient(180deg, rgba(4,12,24,.28) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 72%, rgba(4,12,24,.45) 100%)',
        }}
      />

      {/* loading state */}
      <div
        aria-hidden={ready}
        className="pointer-events-none absolute inset-0 z-[4] flex flex-col items-center justify-center gap-3 transition-opacity duration-500"
        style={{ opacity: ready ? 0 : 1 }}
      >
        <svg
          width="34" height="34" viewBox="0 0 24 24" fill="none"
          style={{ animation: 'train3d-spin 1s linear infinite' }}
        >
          <circle cx="12" cy="12" r="9" stroke="rgba(255,255,255,.25)" strokeWidth="2.5" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke="#ff9a5c" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-white/85">
          Building Dhaka station…
        </span>
      </div>

      {/* hint pill */}
      <div className="pointer-events-none absolute left-4 top-4 z-[3] flex items-center gap-2.5 rounded-full border border-white/20 bg-navy2/55 px-3.5 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ff9a5c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
        <span>Drag to rotate</span>
        <span className="h-3 w-px bg-white/30" aria-hidden />
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ff9a5c" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3M11 8v6M8 11h6" />
        </svg>
        <span>Pinch to zoom</span>
      </div>

      {/* coach info card */}
      <div
        key={activeCoach ? activeCoach.code : 'overview'}
        className="train3d-card-in pointer-events-none absolute left-4 top-[60px] z-[3] max-w-[262px] rounded-2xl border border-white/20 bg-navy2/55 px-4 py-3 text-white shadow-lg backdrop-blur-md"
      >
        {activeCoach ? (
          <>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ff9a5c]">
              Coach {activeCoach.code}
            </span>
            <b className="block text-[16px] leading-tight">{activeCoach.cls}</b>
            <span className="mt-0.5 block text-xs font-semibold text-[#b9d0e4]">
              {activeCoach.note}
            </span>
          </>
        ) : (
          <>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ff9a5c]">
              Dhaka · Platform 1
            </span>
            <b className="block text-[16px] leading-tight">Subarna Express, ready to depart</b>
            <span className="mt-0.5 block text-xs font-semibold text-[#b9d0e4]">
              Tap a coach below to fly in close.
            </span>
          </>
        )}
      </div>

      {/* coach chips + reset */}
      <div className="absolute inset-x-4 bottom-4 z-[3] flex flex-wrap items-stretch gap-2">
        {COACHES.map((c, i) => {
          const isActive = active === i;
          return (
            <button
              key={c.code}
              type="button"
              aria-pressed={isActive}
              onClick={() => { setActive(i); focusRef.current(i); }}
              className={`min-h-[46px] rounded-2xl border px-4 py-2 text-left text-sm font-extrabold shadow-lg backdrop-blur-md transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                isActive
                  ? 'border-signal/60 bg-signal/90 text-white'
                  : 'border-white/25 bg-white/10 text-white hover:bg-white/20 active:bg-white/25'
              }`}
            >
              Coach {c.code}
              <small
                className={`block text-[10.5px] font-semibold leading-tight ${
                  isActive ? 'text-orange-100' : 'text-[#b9d0e4]'
                }`}
              >
                {c.cls}
              </small>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => { setActive(null); resetRef.current(); }}
          className="ml-auto flex min-h-[46px] items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-2 text-sm font-extrabold text-white shadow-lg backdrop-blur-md transition-all duration-300 hover:bg-white/20 active:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 12a9 9 0 1 0 2.64-6.36" />
            <path d="M3 3v6h6" />
          </svg>
          Reset view
        </button>
      </div>
    </div>
  );
}
