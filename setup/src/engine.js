// ───────── 술 가져와! 바: three.js 장면 (Poly Haven 재질 · HDRI) ─────────
// 단위는 미터. 바닥 y=0. 바 카운터 손님 쪽 앞면이 z≈.47, 뒤 벽돌 벽이 z=-1.75. 카메라는 +z 쪽에서 본다.
// 재질: red_brick_03 · dark_wood · dark_wooden_planks · concrete_floor_02 · concrete_floor_worn_001 · metal_plate_03 · fabric_leather_01 (polyhaven.com, CC0)
// 빛: lythwood_lounge HDRI(반사) · 창밖 shanghai_bund HDRI(야경)
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MOB = () => Math.min(innerWidth, innerHeight) < 700 || matchMedia("(pointer:coarse)").matches;
const SF = `"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Noto Sans CJK KR", sans-serif`;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);

// ── 네온 간판: 굵은 글씨의 뼈대를 따라 유리관을 그린다 ──
function thin(m, w, h) { const P = (x, y) => m[y * w + x]; let ch = true; const dl = [];
  while (ch) { ch = false;
    for (let it = 0; it < 2; it++) { dl.length = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { if (!m[y * w + x]) continue;
        const p2 = P(x, y - 1), p3 = P(x + 1, y - 1), p4 = P(x + 1, y), p5 = P(x + 1, y + 1), p6 = P(x, y + 1), p7 = P(x - 1, y + 1), p8 = P(x - 1, y), p9 = P(x - 1, y - 1);
        const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
        const A = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2); if (A !== 1) continue;
        if (it === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue; dl.push(y * w + x); }
      if (dl.length) { ch = true; for (const i of dl) m[i] = 0; } } }
  return m; }
function neonCanvas(text, fs, color, font) { const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }); x.font = font || `700 ${fs}px ${SF}`;
  const pad = Math.round(fs * .9), tw = Math.ceil(x.measureText(text).width), w = tw + pad * 2, h = Math.ceil(fs * 1.25 + pad * 2); c.width = w; c.height = h;
  x.font = font || `700 ${fs}px ${SF}`; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(text, pad, h / 2);
  const d = x.getImageData(0, 0, w, h), m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d.data[i * 4 + 3] > 110 ? 1 : 0;
  thin(m, w, h); for (let i = 0; i < m.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = m[i] ? 255 : 0; }
  const sk = document.createElement("canvas"); sk.width = w; sk.height = h; sk.getContext("2d").putImageData(d, 0, 0);
  const mk = () => { const q = document.createElement("canvas"); q.width = w; q.height = h; return [q, q.getContext("2d")]; };
  const stamp = (dst, r) => { const n = Math.max(8, Math.round(r * 3)); dst.drawImage(sk, 0, 0); for (let rr = r; rr > 0; rr -= Math.max(1, r / 3)) for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; dst.drawImage(sk, Math.cos(a) * rr, Math.sin(a) * rr); } };
  const [tm, tx] = mk(), [cm, cx] = mk(), r = Math.max(2, fs * .05); stamp(tx, r); stamp(cx, r * .4);
  const tint = (src, col) => { const [o, ox] = mk(); ox.drawImage(src, 0, 0); ox.globalCompositeOperation = "source-in"; ox.fillStyle = col; ox.fillRect(0, 0, w, h); return o; };
  const tube = tint(tm, color), core = tint(cm, "rgba(255,255,255,.92)"), [out, o] = mk();
  o.shadowColor = color; for (const [b, a] of [[fs * .45, .45], [fs * .18, .8], [fs * .06, 1]]) { o.shadowBlur = b; o.globalAlpha = a; o.drawImage(tube, 0, 0); }
  o.shadowBlur = fs * .03; o.shadowColor = "#fff"; o.globalAlpha = 1; o.drawImage(core, 0, 0);
  const [off, f] = mk(); f.globalAlpha = .7; f.drawImage(tint(tm, "#7a6e68"), 0, 0); f.globalAlpha = .45; f.drawImage(tint(cm, "#e8ded6"), 0, 0);
  return { on: out, off, w, h }; }

// 두들긴 금속(망치 자국) 노멀 지도
function hammeredNormal(N) { const hgt = new Float32Array(N * N);
  for (let k = 0; k < 900; k++) { const cx = Math.random() * N, cy = Math.random() * N, r = 6 + Math.random() * 12, d = .6 + Math.random() * .6;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const q = Math.hypot(x - cx, y - cy) / r; if (q > 1) continue;
      const i = ((y + N) % N) * N + (x + N) % N; hgt[i] = Math.min(hgt[i], -d * (Math.cos(q * Math.PI) * .5 + .5)); } }
  const c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"), im = x.createImageData(N, N), H = (a, b) => hgt[((b + N) % N) * N + (a + N) % N];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = (H(i + 1, j) - H(i - 1, j)) * 1.6, dy = (H(i, j + 1) - H(i, j - 1)) * 1.6, l = Math.hypot(dx, dy, 1), o = (j * N + i) * 4;
    im.data[o] = (-dx / l * .5 + .5) * 255; im.data[o + 1] = (dy / l * .5 + .5) * 255; im.data[o + 2] = (1 / l * .5 + .5) * 255; im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }

// ── 잔 모양 ──
const GLASS = {
  highball: { out: [[0, .03], [.012, .031], [.15, .033], [.152, .0325]], fill: .125, bottom: .014, r: .028 },
  rocks: { out: [[0, .037], [.018, .041], [.088, .043], [.09, .042]], fill: .06, bottom: .02, r: .038 },
  shot: { out: [[0, .02], [.01, .021], [.062, .024], [.064, .0235]], fill: .05, bottom: .012, r: .019 },
  mug: { out: [[0, .04], [.01, .041], [.105, .042], [.107, .041]], fill: .09, bottom: .01, r: .037, opaque: true },
  coupe: { stem: .095, bowl: t => [t * .045, Math.max(.003, Math.sin(t * 1.4) * .055 + .004)], fill: .033 },
  martini: { stem: .1, bowl: t => [t * .08, .004 + t * .056], fill: .065 },
  wine: { stem: .085, bowl: t => [t * .11, Math.max(.004, Math.sin(.15 + t * Math.PI * .6) * .045)], fill: .05 },
};
export function glassType(s) { s = s || ""; return /마티니/.test(s) ? "martini" : /쿠페/.test(s) ? "coupe" : /와인|플루트|샴페인/.test(s) ? "wine" : /샷/.test(s) ? "shot" : /머그/.test(s) ? "mug" : /록|올드/.test(s) ? "rocks" : "highball"; }
const lathe = (prof, seg) => new THREE.LatheGeometry(prof.map(([y, r]) => new THREE.Vector2(Math.max(0, r), y)), seg);
// 두께 있는 열린 잔 하나를 닫힌 회전체로(바깥 벽 → 테두리 → 안쪽 벽 → 안 바닥)
function shellProf(out, thick, bottom) { const top = out[out.length - 1];
  const inn = out.slice().reverse().filter(([y]) => y > bottom).map(([y, r]) => [y, Math.max(.001, r - thick)]);
  return [[0, 0], ...out, [top[0] + thick * .4, top[1] - thick * .5], ...inn, [bottom, Math.max(.001, out[0][1] - thick)], [bottom, 0]]; }
function glassGeo(kind) { const t = GLASS[kind] || GLASS.highball, seg = MOB() ? 20 : 32;
  let g, l, h, rad;
  if (t.out) { g = lathe(shellProf(t.out, .0032, t.bottom), seg); l = lathe([[t.bottom + .001, 0], [t.bottom + .001, t.r], [t.fill, t.r + .002], [t.fill, 0]], seg);
    h = t.out[t.out.length - 1][0]; rad = t.out[t.out.length - 1][1]; }
  else { const pr = []; for (let i = 0; i <= 14; i++) { const [dy, r] = t.bowl(i / 14); pr.push([t.stem + dy, r]); }
    const outP = [[0, 0], [0, .038], [.003, .037], [.006, .006], [t.stem - .004, .004], ...pr]; const top = pr[pr.length - 1];
    const inn = pr.slice().reverse().filter(([y]) => y > t.stem + .004).map(([y, r]) => [y, Math.max(.001, r - .0018)]);
    g = lathe([...outP, [top[0] + .0008, top[1] - .0009], ...inn, [t.stem + .004, 0]], seg);
    const lp = [[t.stem + .006, 0]]; for (let i = 0; i <= 14; i++) { const [dy, r] = t.bowl(i / 14); if (dy > t.fill) break; lp.push([t.stem + dy + .003, Math.max(.001, r - .003)]); }
    lp.push([lp[lp.length - 1][0], 0]); l = lp.length > 2 ? lathe(lp, seg) : null; h = top[0]; rad = Math.max(...pr.map(p => p[1])); }
  return { g, l, h, rad, opaque: !!t.opaque }; }

// ── 병: 사진의 실루엣을 회전체로 ──
function profile(im) { const w = 64, h = 96, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data; let L = w, Rr = 0, T = h; for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) if (d[(y * w + X) * 4 + 3] > 90) { L = Math.min(L, X); Rr = Math.max(Rr, X); T = Math.min(T, y); }
  const cx = (L + Rr + 1) / 2 / w, rows = []; let rmax = 0;
  for (let y = 0; y < h; y += 2) { let r = 0; for (let X = 0; X < w; X++) if (d[(y * w + X) * 4 + 3] > 90) r = Math.max(r, Math.abs((X + .5) / w - cx)); rows.push([y / (h - 1), r]); rmax = Math.max(rmax, r); }
  rows.push([1, rows[rows.length - 1][1]]);
  return { rows: rows.filter(([v, r], i) => r > 0 || (rows[i + 1] && rows[i + 1][1] > 0)), cx, rmax, top: 1 - T / h }; }
const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.decoding = "async"; im.crossOrigin = "anonymous";
  im.onload = () => { if (im.naturalWidth && im.naturalHeight && !/^data:image\/svg/.test(src)) return res(im);
    const c = document.createElement("canvas"); c.width = 208; c.height = 430; try { c.getContext("2d").drawImage(im, 0, 0, 208, 430); } catch {} c.naturalWidth = 208; c.naturalHeight = 430; res(c); };
  im.onerror = () => res(null); im.src = window.HB && window.HB.cors ? window.HB.cors(src) : src; });

// ────────────────────────────────────────────────────────────
export function create(canvas, opt = {}) {
  const mob = MOB(), seg = mob ? 20 : 36, MOD = opt.style === "modern";   // MOD: 모던 바(월넛 벽판 · 오크 칸 선반 · 매입등)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.transmissionResolutionScale = mob ? .5 : 1;
  RectAreaLightUniformsLib.init();
  const aniso = Math.min(mob ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x040304);
  const camera = new THREE.PerspectiveCamera(34, 1, .05, MOD ? 1800 : 80);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: mob ? 2 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  // 물건이 닿는 자리의 접촉 그림자(앰비언트 오클루전) — 컴퓨터에서만(휴대폰은 무거워서 뺀다)
  let gtao = null; if (MOD && !mob) { gtao = new GTAOPass(scene, camera, 256, 256); gtao.updateGtaoMaterial({ radius: .32, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); gtao.blendIntensity = .85; composer.addPass(gtao); }
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, mob ? .3 : .45, 1.1); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let W = 1, H = 1, raf = 0, S = null, ready = false, onFrame = null, shift = 0, GEN = 0, BGEN = 0, shDirty = true;
  const cam = { yaw: 0, pitch: 0, dist: 0, base: null, tw: null, btw: null };
  const DEFV = { t: [.05, 1.55, -.45], d: 6.4, yaw: -.16, pitch: .07 };
  const WALLZ = -1.75, CEIL = 3.4, LWX = -3.6, RWX = 4.4;
  const BAR = { x0: -1.85, x1: 1.85, top: 1.09, zf: .47, zb: -.18 };
  const SHELF = [1.42, 1.86, 2.30], TOPB = 2.68, BACKX = 1.58, FZ = -1.36;   // 선반 높이 · 맨 위 판 · 선반 앞 끝 z
  const TT = { x: 1.2, z: .1 }, CAL = MOD ? { x: -2.82, y: 1.72, w: 1.12, h: 1.12 } : { x: -2.62, y: 1.78, w: 1.6, h: 1.6 };
  const WIN = MOD ? { z0: -1.5, z1: 5.9, y0: 0, y1: CEIL } : { z0: -1.15, z1: 1.45, y0: .38, y1: 3.02 };

  // ── 텍스처·재질 ──
  const TL = new THREE.TextureLoader(); let nLoad = 0, nDone = 0;
  const prog = () => opt.onProgress && opt.onProgress(nLoad ? nDone / nLoad : 0);
  const tex = (url, srgb) => { nLoad++; return new Promise(res => TL.load(url, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; nDone++; prog(); res(t); }, undefined, () => { nDone++; prog(); res(null); })); };
  const imgData = url => { nLoad++; return new Promise(res => { const im = new Image(); im.onload = () => { nDone++; prog(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); res(x.getImageData(0, 0, im.width, im.height)); }; im.onerror = () => { nDone++; prog(); res(null); }; im.src = url; }); };
  const M = {}, T = {};
  // 1m당 몇 번 반복할지
  const DENS = { brick: .86, floor: .72, wood: 1.05, plaster: .55, concrete: .4, steel: 1.2, steelD: 1.2, hammer: 1.6, leather: 1, black: 1 };
  async function loadMaterials(root) { const jobs0 = [];
    const P = root + "img/ph/", names = ["brick", "floor", "wood", "plaster", "concrete", "steel", "leather"], set = {};
    if (MOD) { jobs0.push(tex(P + "marble_d.webp", true).then(t => (set.marbled = t)), tex(P + "window_city.jpg", true).then(t => (T.night = t)));
      for (const n of ["linen"]) for (const k of ["d", "n", "a"]) jobs0.push(tex(P + n + "_" + k + ".webp", k === "d").then(t => (set[n + k] = t)));
      for (const n of ["parquet", "oakv", "walv"]) for (const k of ["d", "n", "a"]) jobs0.push(tex(P + n + "_" + k + ".webp", k === "d").then(t => (set[n + k] = t)));
      // Poly Haven 실사 스캔 모델(CC0)
      const GL = new GLTFLoader(); T.models = {};
      for (const n of ["modern_arm_chair_01", "potted_plant_02", "potted_plant_04", "brass_vase_01"]) { nLoad++;
        jobs0.push(new Promise(res => GL.load(root + "img/m/" + n + ".glb", g => { T.models[n] = g.scene; nDone++; prog(); res(); }, undefined, () => { nDone++; prog(); res(); }))); } }
    const jobs = names.flatMap(n => [tex(P + n + "_d.webp", true).then(t => (set[n + "d"] = t)), tex(P + n + "_n.webp").then(t => (set[n + "n"] = t)), tex(P + n + "_a.webp").then(t => (set[n + "a"] = t))]);
    jobs.push(...jobs0); jobs.push(tex(P + "city.jpg", true).then(t => (T.city = t)));
    jobs.push(Promise.all([imgData(P + "env_m.webp"), imgData(P + "env_e.png")]).then(([m, e]) => { T.envData = m && e ? [m, e] : null; }));
    await Promise.all(jobs);
    const std = (n, o) => { const m = new THREE.MeshStandardMaterial({ map: set[n + "d"], normalMap: set[n + "n"], roughnessMap: set[n + "a"], aoMap: set[n + "a"], metalnessMap: o.metal ? set[n + "a"] : null, roughness: 1, metalness: 0, ...o.p });
      if (o.ns) m.normalScale.set(o.ns, o.ns); return m; };
    if (MOD) { DENS.oak = .75; DENS.walnut = .55; DENS.wallM = .5; DENS.ceilM = .4; DENS.floorM = .45; DENS.fabric = 1.4; DENS.solid = 1; DENS.marble = .45; DENS.brassS = 2; }
    M.brick = std("brick", { ns: 1.6, p: { color: new THREE.Color(.92, .86, .84), aoMapIntensity: 1 } });
    M.floor = std("floor", { ns: 1, p: { color: new THREE.Color(.62, .58, .56), roughness: .78 } });
    M.plaster = std("plaster", { ns: 1.2, p: { color: new THREE.Color(.38, .35, .33) } });
    M.concrete = std("concrete", { ns: 1, p: { color: new THREE.Color(.42, .41, .40) } });
    M.leather = std("leather", { ns: .9, p: { color: new THREE.Color(.42, .30, .23), roughness: .8 } });
    M.steel = std("steel", { ns: .6, metal: true, p: { color: new THREE.Color(.42, .40, .40), metalness: .55, roughness: 1 } });
    M.steelD = std("steel", { ns: .6, metal: true, p: { color: new THREE.Color(.24, .23, .23), metalness: .5, roughness: .9 } });
    M.black = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: .5, metalness: .35, normalMap: set.steeln, roughnessMap: set.steela });
    M.wood = new THREE.MeshPhysicalMaterial({ map: set.woodd, normalMap: set.woodn, roughnessMap: set.wooda, aoMap: set.wooda, color: new THREE.Color(.62, .5, .45), roughness: .6, clearcoat: .4, clearcoatRoughness: .12, envMapIntensity: .45 });
    M.woodS = new THREE.MeshStandardMaterial({ map: set.woodd, normalMap: set.woodn, roughnessMap: set.wooda, color: new THREE.Color(.5, .44, .42), roughness: .8 });
    M.hammer = new THREE.MeshStandardMaterial({ color: new THREE.Color(.13, .10, .08), metalness: .75, roughness: .5, normalMap: hammeredNormal(mob ? 256 : 512), roughnessMap: set.steela });
    M.hammer.normalScale.set(.55, .55);
    M.chrome = new THREE.MeshStandardMaterial({ color: 0xdedede, metalness: 1, roughness: .16 });
    if (MOD) {
      // 실제 촬영 무늬목(Poly Haven oak_veneer_01 · walnut_veneer): 결이 세로로 흐른다
      M.oak = new THREE.MeshPhysicalMaterial({ map: set.oakvd, normalMap: set.oakvn, roughnessMap: set.oakva, color: new THREE.Color(.86, .8, .74), roughness: 1, clearcoat: .18, clearcoatRoughness: .35, envMapIntensity: .6 });
      M.walnut = new THREE.MeshPhysicalMaterial({ map: set.walvd, normalMap: set.walvn, roughnessMap: set.walva, color: new THREE.Color(.52, .42, .36), roughness: 1, clearcoat: .22, clearcoatRoughness: .3, envMapIntensity: .6 });
      M.solid = new THREE.MeshPhysicalMaterial({ color: 0xeeebe5, roughness: .32, clearcoat: .35, clearcoatRoughness: .25, envMapIntensity: .5 });
      M.wallM = new THREE.MeshStandardMaterial({ color: 0xc8b8a2, roughness: .92, normalMap: set.plastern }); M.wallM.normalScale.set(.12, .12);
      M.ceilM = new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: .9 });
      M.floorM = new THREE.MeshPhysicalMaterial({ map: set.parquetd, normalMap: set.parquetn, roughnessMap: set.parqueta, aoMap: set.parqueta, color: new THREE.Color(.72, .62, .54), roughness: .55, clearcoat: .35, clearcoatRoughness: .3 });
      M.fabric = std("leather", { ns: .8, p: { color: new THREE.Color(1, .78, .6), roughness: .62 } });
      M.marble = new THREE.MeshPhysicalMaterial({ map: set.marbled, color: new THREE.Color(.86, .85, .83), roughness: .2, clearcoat: .7, clearcoatRoughness: .08, envMapIntensity: .8 });
      M.opal = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: .35, emissive: new THREE.Color(1, .8, .58) });
      M.brassS = new THREE.MeshStandardMaterial({ color: 0xcfa45e, metalness: 1, roughness: .32, envMapIntensity: 1.2 });
      M.drape = new THREE.MeshPhysicalMaterial({ map: set.linend, normalMap: set.linenn, roughnessMap: set.linena, color: new THREE.Color(.98, .82, .64), vertexColors: true, roughness: 1, sheen: 1, sheenColor: new THREE.Color(1, .95, .88), sheenRoughness: .55, side: THREE.DoubleSide }); M.drape.normalScale.set(.6, .6);
      M.grille = std("leather", { ns: .3, p: { color: new THREE.Color(.09, .09, .09), roughness: 1 } });
      M.cone = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: .55, metalness: .2 });
      M.cubby = new THREE.MeshStandardMaterial({ map: set.oakvd, color: new THREE.Color(.62, .52, .42), roughness: .85, emissive: new THREE.Color(1, .58, .28),
        emissiveMap: canvasTex(32, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#fff"); g.addColorStop(.35, "#9a9a9a"); g.addColorStop(1, "#262626"); x.fillStyle = g; x.fillRect(0, 0, w, h); }, false) });
      M.dl = new THREE.MeshBasicMaterial({ color: 0xffffff }); }
    M.brass = new THREE.MeshStandardMaterial({ color: 0xc9a062, metalness: 1, roughness: .28 });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: .9 });
    M.glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .015, transmission: 1, thickness: .006, ior: 1.5, envMapIntensity: 1.3, specularIntensity: 1 });
    M.glassLite = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .03, transparent: true, opacity: .14, envMapIntensity: 1.6, depthWrite: false });
    M.pane = new THREE.MeshPhysicalMaterial({ color: 0xbfd0d8, metalness: 0, roughness: .02, transparent: true, opacity: .07, envMapIntensity: 1, depthWrite: false });
    M.acrylic = new THREE.MeshStandardMaterial({ color: 0x08080a, metalness: 0, roughness: .18, envMapIntensity: .45 });
    M.shade = new THREE.MeshStandardMaterial({ color: 0x070707, roughness: .38, metalness: .15 });
    M.shadeIn = new THREE.MeshStandardMaterial({ color: 0x9c948a, roughness: .55, side: THREE.BackSide, emissive: new THREE.Color(1, .62, .3) });
    M.bulb = new THREE.MeshPhysicalMaterial({ color: 0xfff1d8, roughness: .04, transparent: true, opacity: .35, emissive: new THREE.Color(1, .6, .28), depthWrite: false });
    M.fil = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.led = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.ledU = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.fridgeIn = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.ttLed = new THREE.MeshBasicMaterial({ color: 0xff4020 });
    M.wineB = new THREE.MeshPhysicalMaterial({ color: 0x0d2414, roughness: .12, clearcoat: 1, clearcoatRoughness: .05 });
    M.blob = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      alphaMap: canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, "#fff"); g.addColorStop(.5, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h); }, false) });
    M.city = new THREE.MeshBasicMaterial({ map: T.city, color: new THREE.Color(.9, .9, .9) });
    // LP
    T.record = canvasTex(1024, 1024, (x, w, h) => { x.fillStyle = "#070707"; x.fillRect(0, 0, w, h); const c = w / 2;
      for (let r = c * .36; r < c * .98; r += 1.4) { x.strokeStyle = `rgba(255,255,255,${(.025 + Math.random() * .05).toFixed(3)})`; x.lineWidth = .8; x.beginPath(); x.arc(c, c, r, 0, 7); x.stroke(); }
      for (const r of [.55, .7, .84]) { x.strokeStyle = "rgba(0,0,0,.9)"; x.lineWidth = 4; x.beginPath(); x.arc(c, c, c * r, 0, 7); x.stroke(); }
      const g = x.createRadialGradient(c, c, 0, c, c, c * .33); g.addColorStop(0, "#f0c14a"); g.addColorStop(1, "#c8541e"); x.fillStyle = g; x.beginPath(); x.arc(c, c, c * .33, 0, 7); x.fill();
      x.fillStyle = "#3a1206"; x.textAlign = "center"; x.font = `700 ${c * .09}px ${SF}`; x.fillText("술 가져와!", c, c - c * .1); x.font = `500 ${c * .055}px ${SF}`; x.fillText("SIDE A · 33⅓", c, c + c * .17);
      x.fillStyle = "#111"; x.beginPath(); x.arc(c, c, c * .025, 0, 7); x.fill(); });
    T.record.anisotropy = aniso;
    M.record = new THREE.MeshPhysicalMaterial({ map: T.record, roughness: .32, clearcoat: .6, clearcoatRoughness: .2 });
    M.recordEdge = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .4 });
    // 반사·바탕빛 HDRI: 가수(RGB) + 지수 두 장을 실수로 되살린다
    if (T.envData) { const [m, e] = T.envData, n = m.width * m.height, f = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { const s = Math.pow(2, e.data[i * 4] - 128) / 255, y = Math.floor(i / m.width), o = ((m.height - 1 - y) * m.width + i % m.width) * 4;
        f[o] = m.data[i * 4] * s; f[o + 1] = m.data[i * 4 + 1] * s; f[o + 2] = m.data[i * 4 + 2] * s; f[o + 3] = 1; }
      const et = new THREE.DataTexture(f, m.width, m.height, THREE.RGBAFormat, THREE.FloatType); et.mapping = THREE.EquirectangularReflectionMapping; et.magFilter = et.minFilter = THREE.LinearFilter; et.needsUpdate = true;
      const pm = new THREE.PMREMGenerator(renderer); T.env = pm.fromEquirectangular(et).texture; pm.dispose(); et.dispose(); T.envData = null; }
  }

  // ── 지오메트리 모으기: 재질별로 합쳐서 그리기 횟수를 줄인다 ──
  let buckets = {};
  const worldUV = (g, d, swap, off) => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v;
      if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
      if (swap) [u, v] = [v, u]; uv[i * 2] = u * d + off[0]; uv[i * 2 + 1] = v * d + off[1]; }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g; };
  const put = (g, key, o = {}) => { const k = key + "|" + (o.cast === false ? 0 : 1) + (o.recv === false ? 0 : 1); for (const a of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(a)) g.deleteAttribute(a);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    (buckets[k] = buckets[k] || []).push(g.index ? g.toNonIndexed() : g); return g; };
  const bx = (x0, y0, z0, x1, y1, z1, key, o = {}) => { const w = x1 - x0, h = y1 - y0, d = z1 - z0, r = Math.min(o.r || 0, w / 2.1, h / 2.1, d / 2.1);
    const g = r > .0008 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    worldUV(g, o.d ?? DENS[key] ?? 1, o.swap, o.off || [rnd(0, 3), rnd(0, 3)]); return put(g, key, o); };
  const rod = (a, b, r, key, o = {}) => { const dir = new THREE.Vector3().subVectors(b, a), len = dir.length(), g = new THREE.CylinderGeometry(r, r, len, o.seg || 10, 1, !!o.open);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return put(g, key, o); };
  const lat = (prof, x, y, z, key, o = {}) => { const g = lathe(prof, o.seg || seg); if (o.uv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * o.uv[0], uv.getY(i) * o.uv[1]); } g.translate(x, y, z); return put(g, key, o); };
  const tube = (pts, r, key, o = {}) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), o.n || 40, r, o.rs || 10, false), key, o);
  let inBuild = false;
  function flush(parent) { const out = [];
    for (const [k, list] of Object.entries(buckets)) { const [key, f] = k.split("|"), g = mergeGeometries(list, false); list.forEach(x => x.dispose()); if (!g) continue;
      const m = new THREE.Mesh(g, M[key]); m.castShadow = f[0] === "1"; m.receiveShadow = f[1] === "1"; m.userData.key = key; m.userData.st = inBuild; m.matrixAutoUpdate = false; m.updateMatrix(); parent.add(m); out.push(m); }
    buckets = {}; return out; }

  // ── 장면 짓기 ──
  async function build(root) {
    const gen = ++GEN; root = root || ""; inBuild = true;
    if (!M.brick) await loadMaterials(root);
    if (gen !== GEN) return false;
    if (S) dispose();
    scene.environment = T.env || null; scene.environmentRotation.set(0, 1.2, 0);
    const G = new THREE.Group(); scene.add(G);
    S = { G, bottles: {}, bottleOrder: [], glasses: {}, glassOrder: [], stools: [], blobs: [], picks: [], L: {}, open: 0, openT: 0, spin: 0, spinT: 0, ang: 0, arm: 0, armT: 0, flick: 0, t: 0 };
    const { x0, x1, top, zf, zb } = BAR;

    const mz = (WIN.z0 + WIN.z1) / 2, bz1 = WALLZ + .6, fr = { x0: 1.1, x1: 1.72 };
    if (!MOD) {
    // 방: 벽돌 뒤 벽, 왼쪽 벽(창), 오른쪽 벽, 천장, 바닥
    bx(LWX - .2, 0, WALLZ - .12, RWX + .2, CEIL, WALLZ, "brick", { off: [0, 0], cast: false });
    const lw = (za, zb2, ya, yb) => bx(LWX - .22, ya, za, LWX, yb, zb2, "plaster", { cast: false });
    lw(WALLZ, 7, 0, WIN.y0); lw(WALLZ, 7, WIN.y1, CEIL); lw(WALLZ, WIN.z0, WIN.y0, WIN.y1); lw(WIN.z1, 7, WIN.y0, WIN.y1);
    bx(RWX, 0, WALLZ, RWX + .2, CEIL, 7, "plaster", { cast: false });
    bx(LWX, CEIL, WALLZ, RWX, CEIL + .2, 7, "concrete", { cast: false });
    bx(LWX, -.05, WALLZ, RWX, 0, 7.2, "floor", { cast: false, off: [0, 0] });
    bx(LWX, 0, 7, RWX, CEIL, 7.2, "plaster", { cast: false });
    // 창: 검은 철 창틀 + 유리 + 밖의 야경
    const fx0 = LWX - .14, fx1 = LWX - .06, fw = .05;
    bx(fx0, WIN.y0, WIN.z0, fx1, WIN.y0 + fw, WIN.z1, "black"); bx(fx0, WIN.y1 - fw, WIN.z0, fx1, WIN.y1, WIN.z1, "black");
    bx(fx0, WIN.y0, WIN.z0, fx1, WIN.y1, WIN.z0 + fw, "black"); bx(fx0, WIN.y0, WIN.z1 - fw, fx1, WIN.y1, WIN.z1, "black");
    bx(fx0, WIN.y0, mz - .025, fx1, WIN.y1, mz + .025, "black"); bx(fx0, 1.02, WIN.z0, fx1, 1.06, WIN.z1, "black");
    bx(LWX - .02, WIN.y0 - .04, WIN.z0 - .04, LWX + .04, WIN.y0, WIN.z1 + .04, "steelD");    // 창턱
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(WIN.z1 - WIN.z0, WIN.y1 - WIN.y0), M.pane); pane.rotation.y = Math.PI / 2; pane.position.set(LWX - .1, (WIN.y0 + WIN.y1) / 2, mz); G.add(pane);
    // 야경(120° 투시 사진)을 창에서 14m, 뒤쪽으로 45° 돌린 판에 건다. 수평선은 눈높이(1.7m)
    { const D = 14, k = D / 886.8, cw = 3072 * k, ch = 865 * k, cy = 1.7 + (644 - 432.5) * k, c = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), M.city);
      c.rotation.y = Math.PI / 4; c.position.set(LWX - D * .7071, cy, mz - D * .7071); G.add(c); }
    // 바깥 난간
    rod(V3(LWX - .75, 1.0, WIN.z0 - 1), V3(LWX - .75, 1.0, WIN.z1 + 1), .02, "black", { cast: false });
    for (let z = WIN.z0 - .6; z < WIN.z1 + .8; z += .9) rod(V3(LWX - .75, 0, z), V3(LWX - .75, 1.0, z), .018, "black", { cast: false });

    // ── 앞 카운터: 짙은 월넛 상판 + 검은 철 틀 + 두들긴 금속 판 ──
    bx(x0 - .04, top - .055, zb - .03, x1 + .04, top, zf + .1, "wood", { r: .012, off: [.3, .1] });
    for (const px of [x0, -.64, .59, x1 - .05]) bx(px, .1, zf - .05, px + .05, top - .055, zf, "black");
    bx(x0, top - .13, zf - .05, x1, top - .055, zf, "black"); bx(x0, .1, zf - .05, x1, .17, zf, "black");
    const pn = [[x0 + .05, -.64], [-.59, .59], [.64, x1 - .05]];
    for (const [a, b] of pn) bx(a, .17, zf - .045, b, top - .13, zf - .028, "hammer");
    bx(x0, .1, zb, x1, top - .055, zf - .044, "steelD");                                    // 몸통
    for (const sx of [x0 - .012, x1]) { bx(sx, .17, zb + .05, sx + .012, top - .13, zf - .05, "hammer"); }
    for (const sx of [x0 - .02, x1 - .03]) { bx(sx, .1, zb, sx + .05, top - .055, zb + .05, "black"); }
    bx(x0 + .03, 0, zb + .05, x1 - .03, .1, zf - .1, "black");                                // 발치
    bx(x0 - .05, top - .066, zf + .04, x1 + .05, top - .055, zf + .1, "black", { cast: false });      // 상판 밑 LED 홈(앞 턱이 줄을 가린다)
    bx(x0 - .05, top - .088, zf + .088, x1 + .05, top - .066, zf + .1, "black", { cast: false });
    S.ledU = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .004, .008), M.ledU); S.ledU.position.set(0, top - .07, zf + .065); G.add(S.ledU);
    // 발걸이(검은 관) + 받침
    rod(V3(x0 + .06, .22, zf + .17), V3(x1 - .06, .22, zf + .17), .022, "black", { seg: 16 });
    for (const rx of [x0 + .22, -.6, .6, x1 - .22]) rod(V3(rx, .22, zf - .02), V3(rx, .22, zf + .17), .012, "black");
    for (const rx of [x0 + .06, x1 - .06]) rod(V3(rx, 0, zf + .17), V3(rx, .22, zf + .17), .022, "black", { seg: 16 });

    // ── 뒤 바: 낮은 장 + 개수대 + 와인 냉장고 ──
    bx(-1.75, .1, WALLZ, 1.75, .9, bz1 - .02, "steelD");
    bx(-1.72, 0, WALLZ, 1.72, .1, bz1 - .06, "black");
    const nd = 5, dw = (fr.x0 - .02 + 1.73) / nd;
    for (let i = 0; i < nd; i++) { const dx = -1.73 + i * dw; bx(dx + .006, .13, bz1 - .02, dx + dw - .006, .87, bz1 - .002, "steel", { r: .004 });
      const hx = dx + dw / 2 + (i % 2 ? -dw * .38 : dw * .38); rod(V3(hx, .55, bz1 + .022), V3(hx, .8, bz1 + .022), .006, "chrome", { seg: 8 });
      rod(V3(hx, .56, bz1), V3(hx, .56, bz1 + .022), .004, "chrome", { seg: 6 }); rod(V3(hx, .79, bz1), V3(hx, .79, bz1 + .022), .004, "chrome", { seg: 6 }); }
    bx(-1.78, .9, WALLZ, 1.78, .94, bz1 + .03, "wood", { r: .006 });
    // 개수대 + 꺾인 수전
    bx(.42, .905, WALLZ + .14, .98, .941, WALLZ + .48, "chrome", { cast: false });
    tube([V3(.7, .94, WALLZ + .09), V3(.7, 1.2, WALLZ + .09), V3(.7, 1.28, WALLZ + .19), V3(.7, 1.2, WALLZ + .3), V3(.7, 1.13, WALLZ + .31)], .011, "black", { n: 30 });
    lat([[0, .028], [.012, .028], [.016, .02]], .7, .94, WALLZ + .09, "black", { seg: 16 });
    // 와인 냉장고
    bx(fr.x0, .1, WALLZ, fr.x0 + .03, .9, bz1, "black"); bx(fr.x1 - .03, .1, WALLZ, fr.x1, .9, bz1, "black");
    bx(fr.x0, .1, bz1 - .03, fr.x1, .16, bz1, "black"); bx(fr.x0, .84, bz1 - .03, fr.x1, .9, bz1, "black");
    S.fridgeIn = new THREE.Mesh(new THREE.PlaneGeometry(fr.x1 - fr.x0 - .06, .68), M.fridgeIn); S.fridgeIn.position.set((fr.x0 + fr.x1) / 2, .5, WALLZ + .05); G.add(S.fridgeIn);
    for (const ry of [.32, .58]) { bx(fr.x0 + .03, ry - .008, WALLZ + .06, fr.x1 - .03, ry, bz1 - .06, "chrome", { cast: false });
      for (let k = 0; k < 4; k++) { const wx = fr.x0 + .1 + k * .14, g = lathe([[0, 0], [0, .036], [.17, .036], [.21, .014], [.29, .012], [.3, 0]], 14); g.rotateX(-Math.PI / 2); g.translate(wx, ry + .038, WALLZ + .42); put(g, "wineB", { cast: false }); } }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(fr.x1 - fr.x0 - .06, .68), M.glassLite); door.position.set((fr.x0 + fr.x1) / 2, .5, bz1 - .012); G.add(door);
    // 대리석 대신 위에 둔 록 글라스 몇 개
    // ── 천장에 매단 검은 철 선반 틀 + 월넛 선반 + LED ──
    const fzb = WALLZ + .015, sq = .03;
    const post = (x, z, y0, y1) => bx(x - sq / 2, y0, z - sq / 2, x + sq / 2, y1, z + sq / 2, "black");
    for (const x of [-1.6, -.53, .53, 1.6]) { post(x, FZ, .94, TOPB + .03); post(x, fzb + .02, .94, TOPB + .03); }
    for (const x of [-1.6, 1.6]) { post(x, FZ, TOPB + .03, CEIL); }
    for (const y of [...SHELF, TOPB]) { bx(-1.6, y, FZ - sq / 2, 1.6, y + sq, FZ + sq / 2, "black");
      for (const x of [-1.6, 1.6]) bx(x - sq / 2, y, fzb, x + sq / 2, y + sq, FZ, "black");
      bx(-1.585, y + sq, fzb, 1.585, y + sq + .032, FZ - .012, "woodS", { r: .004, off: [rnd(0, 3), .2] }); }
    // 선반 밑 LED 줄(빛 나는 선)
    S.led = []; for (const y of [...SHELF, TOPB]) { const l = new THREE.Mesh(new THREE.BoxGeometry(3.08, .004, .008), M.led); l.position.set(0, y - .004, FZ - .05); G.add(l); S.led.push(l); }
    // 잔 걸이: 첫 선반 아래 레일 + 거꾸로 매단 와인잔
    for (const z of [FZ - .1, FZ - .16]) bx(-1.5, SHELF[0] - .016, z - .006, .32, SHELF[0], z + .006, "black");
    { const wg = glassGeo("wine").g; wg.rotateX(Math.PI); const n = mob ? 8 : 13, im = new THREE.InstancedMesh(wg, M.glass, n), m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { m4.makeTranslation(-1.42 + i * (1.68 / (n - 1)), SHELF[0] - .012, FZ - .13); im.setMatrixAt(i, m4); } G.add(im); S.rack = im; }
    // 뒤 바 위: 록 글라스 줄 + 얼음통
    for (let i = 0; i < 5; i++) { const g = new THREE.Mesh(glassGeo("rocks").g, M.glass); g.position.set(-1.45 + i * .1, .94, WALLZ + .4 + (i % 2) * .05); G.add(g); }
    lat([[0, .085], [.01, .09], [.2, .1], [.205, .102], [.21, 0]], -.2, .94, WALLZ + .35, "chrome", { seg: 28 });

    // ── 펜던트 3개: 검은 원뿔 갓 + 에디슨 전구 ──
    S.pend = [-1.05, 0, 1.05].map(x => ({ x, y: 2.40, z: .14 }));
    S.spots = [];
    for (const [i, p] of S.pend.entries()) {
      rod(V3(p.x, CEIL, p.z), V3(p.x, p.y + .24, p.z), .0032, "rubber", { seg: 6, cast: false });
      lat([[0, .055], [.012, .055], [.02, 0]], p.x, CEIL - .02, p.z, "black", { seg: 20, cast: false });
      lat([[0, .02], [.075, .02], [.085, .012]], p.x, p.y + .07, p.z, "black", { seg: 16, cast: false });
      const sh = [[0, .17], [.004, .172], [.03, .155], [.15, .075], [.2, .047], [.235, .03], [.25, 0]];
      lat(sh, p.x, p.y, p.z, "shade", { seg: 40, cast: false });
      lat(sh.map(([y, r]) => [y + .002, r - .004]).slice(0, -1), p.x, p.y, p.z, "shadeIn", { seg: 40, cast: false });
      lat([[-.13, 0], [-.125, .012], [-.11, .027], [-.085, .036], [-.055, .034], [-.03, .022], [-.012, .014], [0, .013]], p.x, p.y + .07, p.z, "bulb", { seg: 28, cast: false, recv: false });
      for (const a of [0, 2.1, 4.2]) { const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push(V3(p.x + Math.cos(a) * .016 * Math.sin(t * Math.PI), p.y - .035 + t * .055, p.z + Math.sin(a) * .016 * Math.sin(t * Math.PI))); }
        tube(pts, .0011, "fil", { n: 16, rs: 5, cast: false, recv: false }); }
      const sp = new THREE.SpotLight(0xffa860, 0, 0, .5, .85, 2); sp.position.set(p.x, p.y - .005, p.z); sp.target.position.set(p.x, 0, p.z + .05);
      if (!mob || i === 1) { sp.castShadow = true; sp.shadow.mapSize.set(mob ? 512 : 1024, mob ? 512 : 1024); sp.shadow.camera.near = .05; sp.shadow.camera.far = 5; sp.shadow.bias = -.0004; sp.shadow.normalBias = .02; sp.shadow.radius = 5; sp.shadow.blurSamples = 12; }
      G.add(sp, sp.target); S.spots.push(sp);
    }
    // 천장 레일 조명: 벽돌 벽에 빛 무늬를 떨어뜨린다
    bx(-2.9, CEIL - .035, -.36, 2.4, CEIL, -.3, "black", { cast: false });
    S.track = [];
    for (const [tx, ax, ay] of [[-2.55, CAL.x, CAL.y], [-.95, -.95, 1.6], [.95, .95, 1.6]]) {
      const dir = V3(ax - tx, ay - (CEIL - .12), WALLZ - (-.33)).normalize(), can = new THREE.CylinderGeometry(.038, .042, .15, 20); can.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, -1, 0), dir));
      can.translate(tx, CEIL - .14, -.33); put(can, "black", { cast: false }); rod(V3(tx, CEIL - .035, -.33), V3(tx, CEIL - .12, -.33), .012, "black", { cast: false });
      const s = new THREE.SpotLight(0xffc890, 0, 0, tx < -2 ? .5 : .36, .55, 2); s.position.set(tx, CEIL - .16, -.33); s.target.position.set(ax, ay, WALLZ);
      if (!mob && tx > -2) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.camera.near = .3; s.shadow.camera.far = 6; s.shadow.bias = -.0005; s.shadow.normalBias = .02; }
      G.add(s, s.target); S.track.push(s); }

    } else {
    // ════ 모던 바: 따뜻한 회벽 · 월넛 벽판 · 오크 칸 선반(칸마다 뒤에서 빛) · 흰 상판 카운터 · 매입등 ════
    bx(LWX - .2, 0, WALLZ - .12, RWX + .2, CEIL, WALLZ, "wallM", { off: [0, 0], cast: false });
    // 왼쪽: 바닥부터 천장까지 통창(가운데 기둥 하나) — 밖은 하늘 배경(야경 파노라마)이라 어느 각도에서도 끊기지 않는다
    const lw = (za, zb2, ya, yb) => bx(LWX - .22, ya, za, LWX, yb, zb2, "wallM", { cast: false });
    lw(WALLZ, WIN.z0, 0, CEIL); lw(WIN.z1, 7, 0, CEIL);
    bx(RWX, 0, WALLZ, RWX + .2, CEIL, 7, "wallM", { cast: false });
    bx(LWX, CEIL, WALLZ, RWX, CEIL + .2, 7, "ceilM", { cast: false });
    bx(LWX, -.05, WALLZ, RWX, 0, 7.2, "floorM", { cast: false, off: [0, 0] });
    bx(LWX, 0, 7, RWX, CEIL, 7.2, "wallM", { cast: false });
    bx(LWX, 0, WALLZ, RWX, .08, WALLZ + .015, "black", { cast: false });                       // 걸레받이
    const colZ = 2.15, fw = .045, fx0 = LWX - .1, fx1 = LWX - .02;
    bx(LWX - .1, 0, colZ - .24, LWX + .32, CEIL, colZ + .24, "wallM", { cast: false });             // 기둥
    bx(LWX - .14, 0, WIN.z0, LWX + .02, .06, WIN.z1, "black", { cast: false });                   // 아래 틀
    bx(LWX - .14, CEIL - .08, WIN.z0, LWX + .02, CEIL, WIN.z1, "black", { cast: false });         // 위 틀
    for (const z of [WIN.z0, (WIN.z0 + colZ - .24) / 2, colZ - .24, colZ + .24, (colZ + .24 + WIN.z1) / 2, WIN.z1]) bx(fx0, 0, z - fw / 2, fx1, CEIL, z + fw / 2, "black", { cast: false });
    for (const [za, zb2] of [[WIN.z0, colZ - .24], [colZ + .24, WIN.z1]]) { const pane = new THREE.Mesh(new THREE.PlaneGeometry(zb2 - za, CEIL), M.pane); pane.rotation.y = Math.PI / 2; pane.position.set(LWX - .06, CEIL / 2, (za + zb2) / 2); G.add(pane); }
    buildCity();
    // 커튼: 리넨 핀치 플리츠 커튼 — 창 칸마다 양쪽에서 한 장씩, 천장 레일에 매달려 열고 닫힌다(커튼을 누르면 움직임)
    {
      bx(LWX + .1, CEIL - .035, WIN.z0, LWX + .2, CEIL, WIN.z1, "black", { cast: false });                    // 천장 레일
      const Hc = CEIL - .06, rng = mulberry(7); S.curtains = []; S.cur = S.curT = 1;
      for (const [za, zb2] of [[WIN.z0 + .02, colZ - .26], [colZ + .26, WIN.z1 - .02]]) for (const side of [0, 1]) {
        const half = (zb2 - za) / 2 + .03, n = Math.max(6, Math.round(half / .155)), sx = n * 14, sy = 34, g = new THREE.PlaneGeometry(1, 1, sx, sy);
        const me = new THREE.Mesh(g, M.drape); me.castShadow = true; me.receiveShadow = true; G.add(me);
        S.curtains.push({ me, g, uv0: g.attributes.uv.array.slice(), za, zb: zb2, side, half, n, ph: Array.from({ length: n + 2 }, () => rng() * .5), Hc });
        S.picks.push({ kind: "curtain", box: new THREE.Box3(V3(LWX - .05, 0, za), V3(LWX + .45, CEIL, zb2)) }); }
      layCurtains(); }


    // 월넛 벽판: 뒤 바 전체 뒤에 바닥부터 천장까지
    bx(-2.02, .08, WALLZ, 2.02, CEIL, WALLZ + .02, "walnut", { cast: false, off: [0, 0] });
    for (const ex of [-2.02, 2.0]) bx(ex, .08, WALLZ, ex + .02, CEIL, WALLZ + .03, "walnut", { cast: false });

    // ── 앞 카운터: 흰 상판(앞 끝이 둥근) + 월넛 앞판 + 상판 밑 빛 ──
    bx(x0 - .06, top - .06, zb - .03, x1 + .06, top, zf + .1, "marble", { r: .02, off: [.1, .3] });
    bx(x0, .06, zf - .05, x1, top - .06, zf - .03, "walnut", { swap: true, off: [.2, 0] });
    { const fh = top - .06 - .09, n = Math.round((x1 - x0) / .045);   // 세로 홈(반원 기둥)
      for (let i = 0; i < n; i++) { const g = new THREE.CylinderGeometry(.021, .021, fh, 10, 1, true, -Math.PI / 2, Math.PI); g.translate(x0 + (i + .5) * (x1 - x0) / n, .09 + fh / 2, zf - .03);
        worldUV(g, .8, true, [rnd(0, 2), 0]); put(g, "walnut"); } }
    bx(x0 - .005, .06, zf - .035, x1 + .005, .09, zf + .002, "brassS", { cast: false });
    bx(x0, .06, zb, x1, top - .05, zf - .035, "woodS");
    for (const sx of [x0 - .03, x1]) bx(sx, .06, zb, sx + .03, top - .05, zf, "walnut", { swap: true });
    bx(x0 + .04, 0, zb + .05, x1 - .04, .06, zf - .07, "black", { cast: false });             // 들어간 발치
    S.ledU = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .004, .01), M.ledU); S.ledU.position.set(0, top - .053, zf + .045); G.add(S.ledU);
    // 크롬 발걸이
    rod(V3(x0 + .08, .2, zf + .13), V3(x1 - .08, .2, zf + .13), .017, "brassS", { seg: 16 });
    for (const rx of [x0 + .25, -.6, .6, x1 - .25]) rod(V3(rx, .2, zf - .01), V3(rx, .2, zf + .13), .009, "brassS");

    // ── 뒤 바: 손잡이 없는 월넛 장 + 흰 상판 + 개수대 + 와인 냉장고 ──
    bx(-1.75, .1, WALLZ, 1.75, .9, bz1 - .02, "woodS");
    bx(-1.72, 0, WALLZ, 1.72, .1, bz1 - .06, "black");
    const nd = 5, dw = (fr.x0 - .02 + 1.73) / nd;
    for (let i = 0; i < nd; i++) { const dx = -1.73 + i * dw; bx(dx + .004, .12, bz1 - .02, dx + dw - .004, .88, bz1 - .002, "walnut", { swap: true }); }
    bx(-1.78, .9, WALLZ, 1.78, .94, bz1 + .03, "marble", { r: .008 });
    bx(.42, .905, WALLZ + .14, .98, .941, WALLZ + .48, "chrome", { cast: false });
    tube([V3(.7, .94, WALLZ + .09), V3(.7, 1.2, WALLZ + .09), V3(.7, 1.28, WALLZ + .19), V3(.7, 1.2, WALLZ + .3), V3(.7, 1.13, WALLZ + .31)], .01, "chrome", { n: 30 });
    lat([[0, .026], [.012, .026], [.016, .02]], .7, .94, WALLZ + .09, "chrome", { seg: 16 });
    bx(fr.x0, .1, WALLZ, fr.x0 + .03, .9, bz1, "black"); bx(fr.x1 - .03, .1, WALLZ, fr.x1, .9, bz1, "black");
    bx(fr.x0, .1, bz1 - .03, fr.x1, .16, bz1, "black"); bx(fr.x0, .84, bz1 - .03, fr.x1, .9, bz1, "black");
    S.fridgeIn = new THREE.Mesh(new THREE.PlaneGeometry(fr.x1 - fr.x0 - .06, .68), M.fridgeIn); S.fridgeIn.position.set((fr.x0 + fr.x1) / 2, .5, WALLZ + .05); G.add(S.fridgeIn);
    for (const ry of [.32, .58]) { bx(fr.x0 + .03, ry - .008, WALLZ + .06, fr.x1 - .03, ry, bz1 - .06, "chrome", { cast: false });
      for (let k = 0; k < 4; k++) { const wx = fr.x0 + .1 + k * .14, g = lathe([[0, 0], [0, .036], [.17, .036], [.21, .014], [.29, .012], [.3, 0]], 14); g.rotateX(-Math.PI / 2); g.translate(wx, ry + .038, WALLZ + .42); put(g, "wineB", { cast: false }); } }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(fr.x1 - fr.x0 - .06, .68), M.glassLite); door.position.set((fr.x0 + fr.x1) / 2, .5, bz1 - .012); G.add(door);

    // ── 오크 칸 선반: 4칸 × 3단, 칸마다 뒤판이 위에서부터 빛난다 ──
    const CX = [-1.62, -.81, 0, .81, 1.62], ct = .032, zin = WALLZ + .02;
    for (const y of [...SHELF, TOPB]) bx(CX[0] - ct / 2, y, zin, CX[4] + ct / 2, y + .045, FZ, "oak", { r: .003, swap: true });
    for (const y of SHELF) bx(CX[0] - ct / 2, y + .045, zin, CX[4] + ct / 2, y + .062, FZ - .012, "oak", { r: .002, swap: true });
    for (const x of CX) bx(x - ct / 2, SHELF[0], zin, x + ct / 2, TOPB + .062, FZ, "oak", { r: .004 });
    for (const y of [...SHELF, TOPB]) bx(CX[0] - ct / 2, y + .052, FZ, CX[4] + ct / 2, y + .062, FZ + .004, "brassS", { cast: false });
    bx(-2.02, CEIL - .12, WALLZ, 2.02, CEIL - .1, WALLZ + .14, "ceilM", { cast: false });          // 간접등 턱
    S.cove = new THREE.Mesh(new THREE.BoxGeometry(4, .006, .01), M.led); S.cove.position.set(0, CEIL - .124, WALLZ + .1); G.add(S.cove);
    const rowsY = [[SHELF[0] + .062, SHELF[1]], [SHELF[1] + .062, SHELF[2]], [SHELF[2] + .062, TOPB]];
    for (const [ya, yb] of rowsY) for (let c = 0; c < 4; c++) { const g = new THREE.PlaneGeometry(CX[c + 1] - CX[c] - ct, yb - ya); g.translate((CX[c] + CX[c + 1]) / 2, (ya + yb) / 2, zin + .004); worldUV(g, DENS.oak, false, [c * .37, 0]); put(g, "oak", { cast: false }); }
    S.led = []; for (const [, yb] of rowsY) { const l = new THREE.Mesh(new THREE.BoxGeometry(3.2, .004, .008), M.led); l.position.set(0, yb - .004, FZ - .03); G.add(l); S.led.push(l); }
    // 첫 선반 아래 크롬 레일 + 거꾸로 매단 와인잔
    for (const z of [FZ - .1, FZ - .16]) bx(-1.5, SHELF[0] - .012, z - .005, .32, SHELF[0], z + .005, "chrome");
    { const wg = glassGeo("wine").g; wg.rotateX(Math.PI); const n = mob ? 8 : 13, im = new THREE.InstancedMesh(wg, M.glass, n), m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { m4.makeTranslation(-1.42 + i * (1.68 / (n - 1)), SHELF[0] - .012, FZ - .13); im.setMatrixAt(i, m4); } G.add(im); S.rack = im; }
    for (let i = 0; i < 5; i++) { const g = new THREE.Mesh(glassGeo("rocks").g, M.glass); g.position.set(-1.45 + i * .1, .94, WALLZ + .4 + (i % 2) * .05); G.add(g); }
    lat([[0, .085], [.01, .09], [.2, .1], [.205, .102], [.21, 0]], -.2, .94, WALLZ + .35, "chrome", { seg: 28 });

    // ── 매입 다운라이트: 카운터 위 3개 + 벽 비춤 3개 (펜던트 없음) ──
    S.pend = [-1.05, 0, 1.05].map(x => ({ x, y: CEIL - .01, z: .3 }));
    S.spots = [];
    const trim = (x, z, r) => { lat([[0, .006], [r + .012, .006], [r + .014, 0]], x, CEIL - .006, z, "black", { seg: 24, cast: false });
      const d = new THREE.Mesh(new THREE.CircleGeometry(r, 24), M.dl); d.rotation.x = Math.PI / 2; d.position.set(x, CEIL - .007, z); G.add(d); };
    for (const p of S.pend) { const gy = 2.5;
      rod(V3(p.x, CEIL, p.z), V3(p.x, gy + .1, p.z), .004, "brassS", { seg: 6, cast: false });
      lat([[0, .045], [.01, .045], [.014, 0]], p.x, CEIL - .014, p.z, "brassS", { seg: 20, cast: false });
      lat([[0, .022], [.05, .02], [.055, 0]], p.x, gy + .08, p.z, "brassS", { seg: 16, cast: false });
      const gl = new THREE.Mesh(new THREE.SphereGeometry(.085, 32, 20), M.opal); gl.position.set(p.x, gy, p.z); G.add(gl); }
    for (const [i, p] of S.pend.entries()) {
      const sp = new THREE.SpotLight(0xffc488, 0, 0, .62, .8, 2); sp.position.set(p.x, 2.4, p.z); sp.target.position.set(p.x, 0, p.z + .05);
      if (!mob || i === 1) { sp.castShadow = true; sp.shadow.mapSize.set(mob ? 512 : 1024, mob ? 512 : 1024); sp.shadow.camera.near = .1; sp.shadow.camera.far = 5; sp.shadow.bias = -.0004; sp.shadow.normalBias = .02; sp.shadow.radius = 5; sp.shadow.blurSamples = 12; }
      G.add(sp, sp.target); S.spots.push(sp); }
    S.track = [];
    for (const [tx, tz, ax, ay] of [[-2.62, -.6, CAL.x, CAL.y], [-.95, -.75, -.95, 1.6], [.95, -.75, .95, 1.6]]) { trim(tx, tz, .035);
      const s = new THREE.SpotLight(0xffc890, 0, 0, tx < -2 ? .5 : .42, .6, 2); s.position.set(tx, CEIL - .02, tz); s.target.position.set(ax, ay, WALLZ);
      if (!mob && tx > -2) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.camera.near = .3; s.shadow.camera.far = 6; s.shadow.bias = -.0005; s.shadow.normalBias = .02; }
      G.add(s, s.target); S.track.push(s); }
    for (const x of [-2.6, 2.6, 3.6]) trim(x, 1.6, .04);
    // ── 오른쪽 벽: LP장(리스닝 바처럼) — 아래 세로 홈 월넛 문짝 장 + 위 스피커 한 쌍 + 벽에 짜 넣은 LP 칸(꽂힌 LP · 앞으로 세운 커버 몇 장) ──
    { const lx0 = 2.2, lx1 = 3.95, lz0 = WALLZ, lz1 = WALLZ + .46, t = .026, LP = .312;
      // 아래 장
      const cy0 = .08, cy1 = .78; bx(lx0, cy0, lz0, lx1, cy1, lz1 - .02, "woodS"); bx(lx0 + .02, 0, lz0, lx1 - .02, cy0, lz1 - .07, "black", { cast: false });
      { const fh = cy1 - cy0 - .03, n = Math.round((lx1 - lx0) / .04);
        for (let i = 0; i < n; i++) { const g = new THREE.CylinderGeometry(.019, .019, fh, 10, 1, true, -Math.PI / 2, Math.PI); g.translate(lx0 + (i + .5) * (lx1 - lx0) / n, cy0 + .015 + fh / 2, lz1 - .02); worldUV(g, .8, true, [rnd(0, 2), 0]); put(g, "walnut"); } }
      bx(lx0 - .015, cy1, lz0, lx1 + .015, cy1 + .04, lz1 + .01, "marble", { r: .006 });
      // 스피커 한 쌍(장 위)
      for (const sx of [lx0 + .2, lx1 - .2]) { const sy = cy1 + .04, w = .22, h = .36, d = .26, fz = lz0 + .12 + d; bx(sx - w / 2, sy, lz0 + .12, sx + w / 2, sy + h, fz, "walnut", { r: .008 });
        bx(sx - w / 2 + .012, sy + .012, fz - .004, sx + w / 2 - .012, sy + h - .012, fz + .003, "grille", { cast: false });
        for (const [prof, yy, key] of [[[[0, .074], [.004, .068], [.022, .022], [.024, 0]], sy + .12, "cone"], [[[0, .024], [.006, .02], [.009, 0]], sy + .27, "brassS"]]) { const g = lathe(prof, 28); g.rotateX(Math.PI / 2); g.translate(sx, yy, fz + .002); put(g, key, { cast: false }); } }
      // 벽에 짜 넣은 LP 칸: 4칸 × 3단(1.2 ~ 2.45m)
      const nC = 4, cw = (lx1 - lx0) / nC, ry = [1.22, 1.64, 2.06, 2.48], gz1 = lz0 + .38;
      for (const y of ry) bx(lx0 - t / 2, y - t, lz0, lx1 + t / 2, y, gz1, "walnut", { r: .003, swap: true });
      for (let i = 0; i <= nC; i++) { const x = lx0 + i * cw; bx(x - t / 2, ry[0] - t, lz0, x + t / 2, ry[3], gz1, "walnut"); }
      bx(lx0, ry[0], lz0, lx1, ry[3], lz0 + .012, "walnut", { cast: false });
      S.lpLed = []; for (let r = 1; r < 4; r++) { const l = new THREE.Mesh(new THREE.BoxGeometry(lx1 - lx0 - .04, .004, .008), M.led); l.position.set((lx0 + lx1) / 2, ry[r] - t - .004, gz1 - .03); G.add(l); }
      const spine = canvasTex(32, 256, (x, w, h) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); for (let k = 0; k < 6; k++) { x.fillStyle = `rgba(0,0,0,${.15 + Math.random() * .35})`; x.fillRect(w * .3, 20 + Math.random() * (h - 60), w * .4, 4 + Math.random() * 26); }
        for (let k = 0; k < 400; k++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .05})`; x.fillRect(Math.random() * w, Math.random() * h, 1, 2); } }, true);
      const pal = ["#e9e1d2", "#1b1b1b", "#c49a45", "#23324a", "#6d2a22", "#5d6b52", "#d8d0c0", "#2f2f33", "#a8522f", "#8a7a5e", "#f2efe6", "#3e4c5c", "#b9a27a", "#111"];
      const n = 12 * 70, rec = new THREE.InstancedMesh(new THREE.BoxGeometry(.0042, LP, LP), new THREE.MeshStandardMaterial({ map: spine, roughness: .72 }), n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
      const faceOut = { "1,1": 0, "0,2": 1, "2,3": 2 };   // 앞으로 세워 커버를 보이는 칸 (단,칸)
      let k = 0;
      for (let r = 0; r < 3; r++) for (let c = 0; c < nC; c++) { const ax = lx0 + c * cw + t / 2 + .004, bxx = lx0 + (c + 1) * cw - t / 2 - .004, y0 = ry[r];
        if (faceOut[r + "," + c] !== undefined) continue;
        const fill = .7 + Math.random() * .25; let x = ax;
        while (x < ax + (bxx - ax) * fill && k < n) { const th = .0042 + Math.random() * .0018; x += th / 2;
          m4.compose(V3(x, y0 + LP / 2 + .001, lz0 + .012 + LP / 2 + .02 + Math.random() * .012), q.setFromEuler(new THREE.Euler(0, (Math.random() - .5) * .03, 0)), V3(th / .0042, 1, 1)); rec.setMatrixAt(k, m4);
          rec.setColorAt(k, col.set(pal[Math.floor(Math.random() * pal.length)]).multiplyScalar(.75 + Math.random() * .3)); k++; x += th / 2 + .0006; }
        for (let j = 0; j < 2 && k < n; j++) { const lean = .14 + j * .08; x += .006;
          m4.compose(V3(x + Math.sin(lean) * LP / 2, y0 + Math.cos(lean) * LP / 2, lz0 + .012 + LP / 2 + .025), q.setFromEuler(new THREE.Euler(0, 0, -lean)), V3(1, 1, 1)); rec.setMatrixAt(k, m4);
          rec.setColorAt(k, col.set(pal[Math.floor(Math.random() * pal.length)])); k++; } }
      rec.count = k; rec.castShadow = rec.receiveShadow = true; G.add(rec);
      // 앞으로 세운 앨범 커버(지어낸 앨범들)
      const titles = [["BLUE HOUR", "Trio Lumen"], ["SLOW POUR", "The Amber Room"], ["NEAT", "Oak & Smoke"], ["LAST CALL", "Velvet Ice"], ["MIDNIGHT HIGHBALL", "Kim Sora Quartet"]];
      const coverTex = (i) => canvasTex(512, 512, (x, w, h) => { const P2 = [["#1d2a3a", "#c9a45c", "#e9e1d2"], ["#e7dfcf", "#b5452f", "#1b1b1b"], ["#2b2b2b", "#d8c39a", "#7a8c6e"], ["#c49a45", "#1b1b1b", "#f2efe6"], ["#0f1c2e", "#e2b866", "#8fa7c7"]][i % 5];
        x.fillStyle = P2[0]; x.fillRect(0, 0, w, h); const rr = (a) => Math.random() * a;
        if (i % 3 === 0) { x.fillStyle = P2[1]; x.beginPath(); x.arc(w * (.4 + rr(.2)), h * (.38 + rr(.12)), w * (.2 + rr(.08)), 0, 7); x.fill(); x.strokeStyle = P2[2]; x.lineWidth = 3; x.beginPath(); x.arc(w * .5, h * .42, w * .3, 0, 7); x.stroke(); }
        else if (i % 3 === 1) { for (let j = 0; j < 7; j++) { x.fillStyle = j % 2 ? P2[1] : P2[2]; x.fillRect(w * .1 + j * w * .11, h * .14, w * .06, h * (.3 + rr(.3))); } }
        else { x.fillStyle = P2[1]; x.fillRect(0, h * .55, w, h * .45); x.fillStyle = P2[2]; x.fillRect(w * .12, h * .12, w * .3, w * .3); }
        x.fillStyle = P2[i % 3 === 2 ? 0 : 2]; x.font = `700 34px ${SF}`; x.textAlign = "left"; x.fillText(titles[i][0], 34, h - 66); x.font = `400 22px ${SF}`; x.fillText(titles[i][1], 34, h - 34);
        for (let j = 0; j < 1500; j++) { x.fillStyle = `rgba(${Math.random() < .5 ? "0,0,0" : "255,255,255"},${Math.random() * .04})`; x.fillRect(rr(w), rr(h), 2, 2); } }, true);
      const cover = (i, x, y, z, lean) => { const side = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: .8 }), me = new THREE.Mesh(new THREE.BoxGeometry(LP, LP, .004), [side, side, side, side, new THREE.MeshStandardMaterial({ map: coverTex(i), roughness: .6 }), side]);
        me.position.set(x, y + Math.cos(lean) * LP / 2, z + Math.sin(lean) * LP / 2); me.rotation.x = -lean; me.castShadow = me.receiveShadow = true; G.add(me); };
      for (const [key, i] of Object.entries(faceOut)) { const [r, c] = key.split(",").map(Number); cover(i, lx0 + (c + .5) * cw, ry[r], lz0 + .03, .07); }
      cover(3, (lx0 + lx1) / 2 - .1, cy1 + .04, lz0 + .03, .1); cover(4, (lx0 + lx1) / 2 + .16, cy1 + .04, lz0 + .07, .06);
      S.lpL = new THREE.SpotLight(0xffc890, 0, 0, .42, .75, 2); S.lpL.position.set((lx0 + lx1) / 2, CEIL - .02, WALLZ + 1.0); S.lpL.target.position.set((lx0 + lx1) / 2, 1.2, WALLZ);
      if (!mob) { S.lpL.castShadow = true; S.lpL.shadow.mapSize.set(1024, 1024); S.lpL.shadow.bias = -.0005; S.lpL.shadow.normalBias = .02; } G.add(S.lpL, S.lpL.target); trim((lx0 + lx1) / 2, WALLZ + 1.0, .04); }
    // ── 창가 라운지: 코냑 가죽 라운지 의자 한 쌍 + 대리석 사이드 테이블(촛불) + 리넨 갓 플로어 램프 ──
    const place = (n, x, y, z, ry, sc) => { const src = T.models && T.models[n]; if (!src) return null; const o = src.clone(true);
      o.traverse(c => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; if (c.material) c.material.envMapIntensity = .7; } }); o.position.set(x, y, z); o.rotation.y = ry || 0; o.scale.setScalar(sc || 1); G.add(o); return o; };
    { const chair = (x, z, ry) => { if (place("modern_arm_chair_01", x, 0, z, ry + (opt.chairRot ?? 0))) { blob(x, .002, z, 1.1, 1.1, .5, G); return; } const g = new THREE.Group(), RB = (w, h, d, r, px, py, pz, rx) => { const gg = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), M.fabric); if (rx) gg.rotation.x = rx; gg.position.set(px, py, pz); gg.castShadow = gg.receiveShadow = true; g.add(gg); };
        RB(.62, .16, .6, .06, 0, .36, .02); RB(.62, .5, .14, .06, 0, .62, -.26, -.18); RB(.12, .26, .62, .05, -.34, .5, 0); RB(.12, .26, .62, .05, .34, .5, 0);
        for (const [lx, lz] of [[-.32, -.26], [.32, -.26], [-.32, .28], [.32, .28]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.018, .012, .28, 10), M.walnut); l.position.set(lx, .14, lz); l.castShadow = true; g.add(l); }
        g.position.set(x, 0, z); g.rotation.y = ry; G.add(g); const bl = blob(0, .002, 0, 1.1, 1.1, .5, g); };
      chair(-2.85, .05, Math.PI / 2 + .4); chair(-2.85, 1.35, Math.PI / 2 - .4);
      const tx = -2.85, tz = .7;
      lat([[0, .2], [.012, .2], [.02, .03], [.42, .025], [.5, .07], [.52, 0]], tx, 0, tz, "brassS", { seg: 28 });
      { const g = new THREE.CylinderGeometry(.27, .27, .03, 40); g.translate(tx, .535, tz); worldUV(g, .6, false, [.3, .2]); put(g, "marble"); }
      lat([[0, .035], [.004, .036], [.08, .036], [.082, 0]], tx + .06, .55, tz - .04, "glassLite", { seg: 20, cast: false, recv: false });
      M.candle = new THREE.MeshBasicMaterial({ color: 0xffa040 }); { const f = new THREE.Mesh(new THREE.SphereGeometry(.009, 10, 8), M.candle); f.scale.y = 1.8; f.position.set(tx + .06, .62, tz - .04); G.add(f); }
      lat([[0, .03], [.06, .03], [.062, 0]], tx + .06, .55, tz - .04, "solid", { seg: 16, cast: false });
      // 플로어 램프: 둥근 놋쇠 받침 + 기둥 + 리넨 갓(안에서 빛남)
      const fx = -3.2, fz = -.75;
      lat([[0, .16], [.012, .16], [.02, 0]], fx, 0, fz, "brassS", { seg: 28 }); rod(V3(fx, .02, fz), V3(fx, 1.48, fz), .011, "brassS", { seg: 12 });
      M.shadeL = new THREE.MeshStandardMaterial({ color: 0xe9dcc4, roughness: .9, emissive: new THREE.Color(1, .78, .5), side: THREE.DoubleSide, emissiveIntensity: 1 });
      { const sh = new THREE.Mesh(new THREE.CylinderGeometry(.17, .22, .26, 36, 1, true), M.shadeL); sh.position.set(fx, 1.5, fz); G.add(sh); }
      S.lampL = new THREE.PointLight(0xffc488, 0, 3.4, 2); S.lampL.position.set(fx, 1.42, fz); G.add(S.lampL);
      blob(fx, .002, fz, .5, .5, .4, G);
      place("potted_plant_02", -3.15, 0, -1.25, .6, 1.35); blob(-3.15, .002, -1.25, .8, .8, .5, G);
      place("brass_vase_01", 2.62, .82, WALLZ + .26, 0, .62); place("potted_plant_04", 1.5, .94, WALLZ + .4, .4, 1.1); }
    // ── 오른쪽 옆벽: 월넛 세로 루버(흡음 벽) + 오팔 유리 벽등 한 쌍 ──
    { const z0 = WALLZ + .05, z1 = 3.6; bx(RWX - .02, .08, z0, RWX, CEIL - .1, z1, "black", { cast: false });
      for (let z = z0 + .02; z < z1 - .02; z += .065) bx(RWX - .05, .08, z, RWX - .02, CEIL - .1, z + .035, "walnut", { cast: false });
      for (const sz of [.1, 2.1]) { bx(RWX - .06, 1.72, sz - .05, RWX - .05, 1.98, sz + .05, "brassS", { cast: false }); rod(V3(RWX - .06, 1.85, sz), V3(RWX - .16, 1.85, sz), .008, "brassS", { seg: 8, cast: false });
        const g = new THREE.Mesh(new THREE.SphereGeometry(.07, 24, 16), M.opal); g.position.set(RWX - .19, 1.86, sz); G.add(g); } }



    }
    // ── 턴테이블 ──
    const tt = { x: TT.x, z: TT.z };
    bx(tt.x - .23, top, tt.z - .18, tt.x + .23, top + .08, tt.z + .18, "wood", { r: .008 });
    bx(tt.x - .225, top + .08, tt.z - .175, tt.x + .225, top + .088, tt.z + .175, "rubber", { r: .002 });
    for (const [fx, fz] of [[-.19, -.14], [.19, -.14], [-.19, .14], [.19, .14]]) lat([[0, .02], [.012, .022], [.016, .016]], tt.x + fx, top - .012, tt.z + fz, "black", { seg: 14 });
    lat([[0, .152], [.016, .152], [.018, .148]], tt.x - .045, top + .088, tt.z, "chrome", { seg: 64 });
    lat([[0, .004], [.03, .003]], tt.x - .045, top + .106, tt.z, "chrome", { seg: 10 });
    const piv = [tt.x + .16, top + .088, tt.z - .12];
    lat([[0, .028], [.012, .028], [.014, .016], [.05, .014], [.052, 0]], piv[0], piv[1], piv[2], "chrome", { seg: 20 });
    lat([[0, .014], [.012, .014], [.014, .01]], tt.x + .18, top + .088, tt.z + .13, "chrome", { seg: 14 });
    S.record = new THREE.Group(); S.record.position.set(tt.x - .045, top + .106, tt.z); G.add(S.record);
    { const rg = new THREE.CylinderGeometry(.148, .148, .002, 96, 1); const rm = new THREE.Mesh(rg, [M.recordEdge, M.record, M.recordEdge]); rm.castShadow = rm.receiveShadow = true; S.record.add(rm); }
    S.armG = new THREE.Group(); S.armG.position.set(...piv); G.add(S.armG);
    { const ah = .054, ag = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, ah, -.045), V3(0, ah, 0), V3(-.012, ah, .08), V3(-.04, ah, .2), V3(-.05, ah, .222)]), 40, .0045, 10);
      const a1 = new THREE.Mesh(ag, M.chrome), hs = new THREE.Mesh(new THREE.BoxGeometry(.034, .014, .034), M.rubber), cw = new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .024, 16), M.chrome);
      hs.position.set(-.051, ah - .009, .225); cw.rotation.x = Math.PI / 2; cw.position.set(0, ah - .002, -.06); [a1, hs, cw].forEach(m => { m.castShadow = true; S.armG.add(m); }); }
    S.ttLedM = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .004, 10), M.ttLed); S.ttLedM.position.set(tt.x + .14, top + .09, tt.z + .135); G.add(S.ttLedM);
    S.picks.push({ kind: "tt", box: new THREE.Box3(V3(tt.x - .25, top, tt.z - .2), V3(tt.x + .25, top + .2, tt.z + .2)) });
    // 카운터 위 소품: 셰이커, 지거, 바 매트
    const sx = -1.35, sz = .12;
    lat([[0, .043], [.004, .045], [.15, .05], [.16, .046], [.17, .036], [.21, .03], [.22, .02], [.235, .02], [.245, .012], [.25, 0]], sx, top + .006, sz, "chrome", { seg: 36 });
    lat([[0, .02], [.002, .021], [.028, .004], [.032, .004], [.058, .022], [.06, .022]], sx + .14, top + .006, sz + .05, "chrome", { seg: 24 });
    bx(-1.6, top, -.02, -.95, top + .006, .26, "rubber", { r: .002 });


    // 모던 의자: 천 방석 + 등받이 + 가는 검은 다리 4개 + 네모 발걸이
    if (MOD) { const fab = [], blk = [], RB = (w, h, d, r, x, y, z, rx) => { const g = new RoundedBoxGeometry(w, h, d, 3, r); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
      fab.push(RB(.42, .075, .4, .03, 0, .725, 0)); fab.push(RB(.4, .3, .055, .025, 0, .93, .2, -.16));
      for (const [lx, lz] of [[-.17, -.16], [.17, -.16], [-.17, .16], [.17, .16]]) { const A = V3(lx, .69, lz), B = V3(lx * 1.2, 0, lz * 1.2), d = new THREE.Vector3().subVectors(B, A), L = d.length();
        const lg = new THREE.CylinderGeometry(.011, .011, L, 10); lg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); lg.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); blk.push(lg); }
      for (const [a1, a2] of [[[-.19, -.18], [.19, -.18]], [[-.19, .18], [.19, .18]], [[-.19, -.18], [-.19, .18]], [[.19, -.18], [.19, .18]]]) { const A = V3(a1[0], .27, a1[1]), B = V3(a2[0], .27, a2[1]), d = new THREE.Vector3().subVectors(B, A), L = d.length();
        const g = new THREE.CylinderGeometry(.008, .008, L, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, .27, (A.z + B.z) / 2); blk.push(g); }
      for (const [lx, lz] of [[-.17, .16], [.17, .16]]) { const g = new THREE.CylinderGeometry(.009, .009, .2, 8); g.rotateX(-.16); g.translate(lx, .84, lz + .02); blk.push(g); }
      const norm = l => mergeGeometries(l.map(g => { for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; }));
      S.stoolGeo = [norm(fab), norm(blk)]; S.stoolMat = [M.fabric, M.black]; } else {
    // ── 의자: 가죽 방석 + 검은 다리 4개 + 발걸이 고리 ──
    { const sg = { leather: [], black: [] };
      const seat = lathe([[0, 0], [0, .165], [.006, .18], [.025, .192], [.055, .19], [.072, .172], [.08, .12], [.083, 0]], seg), uv = seat.attributes.uv, sp = seat.attributes.position, sn = seat.attributes.normal;
      for (let i = 0; i < uv.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i); Math.abs(sn.getY(i)) > .55 ? uv.setXY(i, x * 1.6 + .5, z * 1.6 + .5) : uv.setXY(i, Math.atan2(x, z) * .19 * 1.6, y * 1.6); } seat.translate(0, .72, 0); sg.leather.push(seat);
      const plate = new THREE.CylinderGeometry(.15, .15, .022, 32); plate.translate(0, .71, 0); sg.black.push(plate);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, A = V3(Math.cos(a) * .115, .70, Math.sin(a) * .115), B = V3(Math.cos(a) * .215, 0, Math.sin(a) * .215), d = new THREE.Vector3().subVectors(B, A), L = d.length();
        const lg = new THREE.CylinderGeometry(.012, .012, L, 10); lg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); lg.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); sg.black.push(lg);
        const ft = new THREE.CylinderGeometry(.016, .016, .012, 10); ft.translate(B.x, .006, B.z); sg.black.push(ft); }
      const ring = new THREE.TorusGeometry(.177, .01, 10, 48); ring.rotateX(Math.PI / 2); ring.translate(0, .28, 0); sg.black.push(ring);
      const norm = l => mergeGeometries(l.map(g => { for (const a of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(a)) g.deleteAttribute(a); return g.index ? g.toNonIndexed() : g; }));
      S.stoolGeo = [norm(sg.leather), norm(sg.black)]; } }
    S.stoolG = new THREE.Group(); G.add(S.stoolG);
    S.bottleG = new THREE.Group(); G.add(S.bottleG);
    S.glassG = new THREE.Group(); G.add(S.glassG);
    S.blobG = new THREE.Group(); G.add(S.blobG);
    blob(0, .001, zf + .15, 4.4, .9, .55, G); blob(TT.x, top + .001, TT.z, .62, .5, .5, G);

    flush(G);

    // ── 빛 ──
    const ra = (w, h, col, pos, look) => { const l = new THREE.RectAreaLight(col, 0, w, h); l.position.copy(pos); l.lookAt(look); G.add(l); return l; };
    S.shelfL = MOD ? [SHELF[1], SHELF[2], TOPB, SHELF[0]].filter((y, i) => !mob || i < 3).map(y => ra(3.2, .03, 0xffb46a, V3(0, y - .008, FZ - .06), V3(0, y - 1, FZ - .12)))
      : [...SHELF, TOPB].filter((y, i) => !mob || i > 0).map(y => ra(3.1, .03, 0xffb46a, V3(0, y - .008, FZ - .05), V3(0, y - 1, FZ - .1)));
    S.underL = mob ? null : MOD ? ra(x1 - x0, .02, 0xffb878, V3(0, top - .056, zf + .045), V3(0, 0, zf + .02)) : ra(x1 - x0, .025, 0xffaa5c, V3(0, top - .074, zf + .066), V3(0, 0, zf + .16));
    S.winL = ra(WIN.z1 - WIN.z0, WIN.y1 - WIN.y0, MOD ? 0x8e98b0 : 0x7b8ccf, V3(LWX - .05, (WIN.y0 + WIN.y1) / 2, mz), V3(5, (WIN.y0 + WIN.y1) / 2, mz));
    S.neonL = new THREE.PointLight(MOD ? 0xffc890 : 0xff4fa0, 0, 3.2, 2); S.neonL.position.set(0, 2.98, WALLZ + .35); G.add(S.neonL);
    S.closedL = new THREE.PointLight(0xff3a2a, 0, 2, 2); S.closedL.position.set(2.42, 2.05, WALLZ + .3); G.add(S.closedL);
    S.fridgeL = new THREE.PointLight(0xe8f0ff, 0, 1.1, 2); S.fridgeL.position.set((fr.x0 + fr.x1) / 2, .78, WALLZ + .3); G.add(S.fridgeL);
    S.hemi = MOD ? new THREE.HemisphereLight(0xfff0dc, 0x5a4434, 0) : new THREE.HemisphereLight(0x8090b0, 0x1a1210, 0); G.add(S.hemi);
    if (MOD) { S.coveL = ra(4, .05, 0xffcf96, V3(0, CEIL - .13, WALLZ + .08), V3(0, 0, WALLZ + .02));
      S.amb = mob ? null : ra(5, 3, 0xfff1e0, V3(0, CEIL - .05, 2.2), V3(0, 0, 2.2)); }

    // ── 네온 간판 ──
    await (document.fonts && document.fonts.load ? Promise.race([document.fonts.load(`700 64px "Pretendard Variable"`, "술가져와"), new Promise(r => setTimeout(r, 1500))]).catch(() => {}) : 0);
    if (gen !== GEN) return false;
    S.neon = [];
    const neon = (nc, cx, cy, px, key) => { const w = nc.w * px, h = nc.h * px, g = new THREE.PlaneGeometry(w, h);
      const on = new THREE.CanvasTexture(nc.on), off = new THREE.CanvasTexture(nc.off); on.colorSpace = off.colorSpace = THREE.SRGBColorSpace;
      const mOff = new THREE.MeshBasicMaterial({ map: off, transparent: true, depthWrite: false, opacity: .8 }), mOn = new THREE.MeshBasicMaterial({ map: on, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const a = new THREE.Mesh(g, mOff), b = new THREE.Mesh(g, mOn); a.position.set(cx, cy, WALLZ + (MOD && key === "main" ? .035 : .045)); b.position.set(cx, cy, WALLZ + (MOD && key === "main" ? .037 : .047)); a.renderOrder = 2; b.renderOrder = 3; G.add(a, b);
      // 투명 아크릴 받침 + 놋쇠 볼트
      if (!MOD) { bx(cx - w * .42, cy - h * .3, WALLZ, cx + w * .42, cy + h * .3, WALLZ + .012, "acrylic", { cast: false });
      for (const [ux, uy] of [[-.4, -.27], [.4, -.27], [-.4, .27], [.4, .27]]) rod(V3(cx + ux * w, cy + uy * h, WALLZ), V3(cx + ux * w, cy + uy * h, WALLZ + .03), .006, "brass", { seg: 10, cast: false }); }
      S.neon.push({ key, on: mOn, off: mOff }); };
    // ── 모던 간판: 글자 뒤에서 벽으로 빛이 번지는 후광 글자 + 검은 판의 OPEN/CLOSED ──
    function modernSigns() {
      const SZ = 1 / 900, wz = WALLZ + .02;
      const cv = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
      const plane = (t, w, h, x, y, z, o) => { const m = o.add ? new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
          : new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .5, color: o.col || 0xffffff, roughness: o.r ?? .45, metalness: o.m ?? .3 });
        const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.position.set(x, y, z); me.renderOrder = o.add ? 3 : 2; G.add(me); return m; };
      // 술 가져와! — 아이보리 빛 글자면(채널 글자) + 놋쇠 옆면 + 벽에 번지는 후광. 고해상도 캔버스 + 밉맵 + 반투명 섞기로 가장자리를 매끄럽게
      const FS = 300, SZ2 = SZ * 200 / FS, font = `800 ${FS}px ${SF}`, pad = 200; let tw = 0; { const x = document.createElement("canvas").getContext("2d"); x.font = font; tw = Math.ceil(x.measureText("술 가져와!").width); }
      const W = tw + pad * 2, H = FS + pad * 2, cx = -.22, cy = 3.07;
      const txt = (fill, blur) => cv(W, H, (x, w, h) => { x.font = font; x.textAlign = "center"; x.textBaseline = "middle"; if (blur) x.filter = `blur(${blur}px)`; x.fillStyle = fill; x.fillText("술 가져와!", w / 2, h / 2 + 12); if (blur) { x.filter = `blur(${blur * .4}px)`; x.fillText("술 가져와!", w / 2, h / 2 + 12); } });
      const shape = txt("#ffffff");
      for (let i = 0; i < 6; i++) { const m = new THREE.MeshStandardMaterial({ map: shape, transparent: true, depthWrite: false, color: 0x7a5a2c, roughness: .4, metalness: .85 }), me = new THREE.Mesh(new THREE.PlaneGeometry(W * SZ2, H * SZ2), m); me.position.set(cx, cy, wz + .006 + i * .005); me.renderOrder = 2 + i * .01; G.add(me); }
      M.signFace = new THREE.MeshStandardMaterial({ map: shape, transparent: true, depthWrite: false, color: 0xf6ecd8, roughness: .5, emissive: new THREE.Color(1, .88, .68), emissiveMap: shape, emissiveIntensity: .4 });
      { const me = new THREE.Mesh(new THREE.PlaneGeometry(W * SZ2, H * SZ2), M.signFace); me.position.set(cx, cy, wz + .037); me.renderOrder = 2.2; G.add(me); }
      const halo = plane(txt("#ffb86a", 46), W * SZ2 * 1.08, H * SZ2 * 1.14, cx, cy, wz + .003, { add: true });
      S.neon.push({ key: "main", on: halo });
      // OPEN / CLOSED: 간판 오른쪽, 검은 판 + 금빛 글자 + 판 뒤 후광
      const pw = .5, ph = .14, px = cx + tw * SZ2 / 2 + .14 + pw / 2, py = cy - .05;   // 간판 오른쪽, 글자 아랫줄에 맞춤
      const word = (t, col) => cv(512, 144, (x, w, h) => { x.textAlign = "left"; x.textBaseline = "middle"; x.font = `500 64px ${SF}`; x.letterSpacing = "18px";
        x.fillStyle = col; x.filter = "blur(10px)"; x.globalAlpha = .55; x.fillText(t, 24, h / 2); x.filter = "none"; x.globalAlpha = 1; x.fillText(t, 24, h / 2); });
      const oT = plane(word("OPEN", "#ffd9a0"), pw, ph, px, py, wz + .01, { add: true }), cT = plane(word("CLOSED", "#9c8a70"), pw, ph, px, py, wz + .011, { add: true });
      S.neon.push({ key: "open", on: oT }, { key: "closed", on: cT });
      S.closedL.position.set(px, py, wz + .3); S.closedL.color.set(0xffc890); }
    if (MOD) modernSigns(); else {
    neon(neonCanvas("술 가져와!", 150, "#ff6fb0"), 0, 3.0, 1 / 640, "main");
    neon(neonCanvas("OPEN", 90, "#7dffb0", `700 90px ${SF}`), 2.42, 2.05, 1 / 900, "open");
    { const cl = neonCanvas("CLOSED", 90, "#ff5a4a", `700 90px ${SF}`), w = cl.w / 900, h = cl.h / 900, g = new THREE.PlaneGeometry(w, h), t = new THREE.CanvasTexture(cl.on); t.colorSpace = THREE.SRGBColorSpace;
    }
      const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), me = new THREE.Mesh(g, m); me.position.set(2.42, 2.05, WALLZ + .05); me.renderOrder = 3; G.add(me); S.neon.push({ key: "closed", on: m }); }
    flush(G);
    inBuild = false; ready = true; shDirty = true; applyLights(); kick(); if (MOD && !opt.noBake) applyBake(root, gen); return true;
  }
  // ── 창밖: 실제 사진(Unsplash 무료 라이선스, 블루 아워의 서울을 높은 곳에서 본 모습)을 창 밖 60m에 둥글게 세운다.
  //    가운데는 원본, 양옆은 거울로 이어 붙여(어느 각도에서도 끊기지 않게), 사진의 산 능선을 눈높이(1.8m)에 맞춘다.
  function buildCity() {
    scene.background = new THREE.Color(0x0c0e1e); scene.fog = null;
    if (!T.night) return; const t = T.night; t.anisotropy = aniso; t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(3, 1); t.offset.set(-1, 0);
    const R = 60, Lp = 1.3, Lt = Lp * 3, Hh = R * Lp / (4096 / 3757), hz = .527, th = Math.atan2(-1, -.7);
    const g = new THREE.CylinderGeometry(R, R, Hh, 160, 1, true, th - Lt / 2, Lt);
    const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, color: new THREE.Color(.9, .9, .92) });
    const me = new THREE.Mesh(g, m); me.position.set(-1, 1.8 - (1 - hz) * Hh + Hh / 2, 2); me.renderOrder = -1; S.G.add(me); }
  // ── 구운 간접광(Blender Cycles): 정적인 방을 라이트맵(두 번째 UV)이 있는 메시로 바꿔 끼운다 ──
  const BAKE = ["wallM", "ceilM", "floorM", "walnut", "woodS", "oak", "marble", "black", "solid"], LMS = .1335;
  async function applyBake(root, gen) {
    const [g, t] = await Promise.all([new Promise(r => new GLTFLoader().load(root + "img/bake/room_lm.glb", r, undefined, () => r(null))), tex(root + "img/bake/lm.webp", true)]);
    if (!g || !t || !S || gen !== GEN) return; t.channel = 1; t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
    const keyOf = n => (n || "").replace(/(_x)?(\.\d+)*$/, ""), mats = {};
    g.scene.traverse(o => { if (!o.isMesh) return; const k = keyOf(o.material.name); if (!M[k]) { o.visible = false; return; }
      const m = mats[k] || (mats[k] = M[k].clone()); m.lightMap = t; m.lightMapIntensity = 1; o.material = m; o.castShadow = !["wallM", "ceilM", "floorM"].includes(k); o.receiveShadow = true; });
    S.G.traverse(o => { if (o.isMesh && o.userData.st && BAKE.includes(o.userData.key)) o.visible = false; });
    S.G.add(g.scene); S.bakeMats = Object.values(mats); shDirty = true; applyLights(); kick(); }
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function layCurtains() { if (!S || !S.curtains) return; const f = S.cur;
    for (const c of S.curtains) { const g = c.g, p = g.attributes.position, uv = g.attributes.uv, w = .3 + (c.half - .3) * (1 - f), L = c.half * 2.1, lam = w / c.n, A0 = Math.min(.13, 1.45 * lam / Math.PI * Math.sqrt(Math.max(L / w - 1, 0)));
      const x0 = LWX + .17, H = c.Hc; if (!g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)); const col = g.attributes.color;
      for (let i = 0; i < p.count; i++) { const u = c.uv0[i * 2], v = c.uv0[i * 2 + 1], s = u * w, y = .015 + v * H, k = s / lam, fi = Math.floor(k);
        const ph = c.ph[Math.min(fi, c.ph.length - 1)], top = v > .96 ? .55 : 1, bot = 1 + (1 - v) * .18;   // 위(주름 머리)는 얕게, 아래는 조금 퍼짐
        const wave = Math.sin((k + ph * .2) * Math.PI * 2) * .82 + Math.sin((k + ph) * Math.PI * 4) * .12;
        const z = c.side ? c.zb - s : c.za + s;
        p.setXYZ(i, x0 + wave * A0 * top * bot + (1 - v) * .015, y, z); const sh = .55 + .45 * (wave * .5 + .5); col.setXYZ(i, sh, sh, sh);   // 골은 어둡게(주름 그늘)
        uv.setXY(i, u * L * 3, v * H * 3); }
      p.needsUpdate = true; uv.needsUpdate = true; col.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
    shDirty = true; }
  function blob(x, y, z, sx, sz, a, parent) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.blob.clone()); m.material.opacity = a; m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.set(sx, sz, 1); m.renderOrder = 1; (parent || S.blobG).add(m); return m; }

  // ── 바깥에서 바꾸는 것: 선반의 병, 카운터 위 잔, 의자 수, 불, 음악 ──
  const BH = .3;
  async function makeBottle(it) { const im = await loadImg(await it.src); if (!im || !S) return null;
    const prof = profile(im), ar = im.naturalWidth / im.naturalHeight, H = BH * Math.min(1, .15 / Math.max(2 * prof.rmax * BH * ar, 1e-3)), wpx = H * ar; // 넓적한 병은 지름 15cm에 맞춰 전체를 줄임
    const rows = prof.rows.map(([v, rr]) => [(1 - v) * H, Math.max(.002, rr * wpx)]).sort((p, q) => p[0] - q[0]);
    const g = lathe([[0, 0], ...rows, [rows[rows.length - 1][0], 0]], mob ? 16 : 28), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, prof.cx + p.getX(i) / wpx, p.getY(i) / H);
    const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true;
    const m = new THREE.MeshPhysicalMaterial({ map: t, alphaTest: .45, roughness: MOD ? .12 : .22, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: MOD ? 1.6 : 1.1, emissive: MOD ? new THREE.Color(1, .86, .7) : new THREE.Color(0), emissiveMap: MOD ? t : null, emissiveIntensity: 0, specularIntensity: 1, ior: 1.5 });
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true;
    return { mesh, rad: prof.rmax * wpx, h: H * prof.top }; }
  const freeBottle = b => { S && b.hiG && S.bottleG.remove(b.hiG); S && S.bottleG.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.map.dispose(); b.mesh.material.dispose(); if (b.blob) { b.blob.parent && b.blob.parent.remove(b.blob); b.blob.material.dispose(); } };
  async function setBottles(list) { if (!S) return; const gen = ++BGEN, ids = list.map(b => b.id);
    for (const id of Object.keys(S.bottles)) if (!ids.includes(id)) { freeBottle(S.bottles[id]); delete S.bottles[id]; }
    S.bottleOrder = ids.slice(0, 42); for (const it of list) if (S.bottles[it.id]) S.bottles[it.id].hi = !!it.hi; layoutBottles();
    await Promise.all(list.slice(0, 42).map(async it => { if (S.bottles[it.id]) return; const b = await makeBottle(it); if (!b || gen !== BGEN || !S) { if (b) freeBottle(b); return; }
      S.bottles[it.id] = { ...b, name: it.name, hi: !!it.hi }; S.bottleG.add(b.mesh); layoutBottles(); applyLights(); }));
    shDirty = true; kick(); }
  function layoutBottles() { const ids = S.bottleOrder.filter(id => S.bottles[id]), per = Math.max(10, Math.ceil(ids.length / 3)), rows = [[], [], []];
    ids.forEach((id, i) => rows[[1, 2, 0][Math.floor(i / per)] ?? 0].push(id));
    rows.forEach((r, ri) => { const w = 2 * BACKX - .3, n = Math.max(r.length, 1), sp = Math.min(.26, w / n);
      const xs = MOD ? (() => { const out = []; let left = n; const cnt = [0, 0, 0, 0];
        for (let i = 0; left > 0; i = (i + 1) % 4) { const c = [1, 2, 0, 3][i]; cnt[c]++; left--; }
        cnt.forEach((m, c) => { const a = [-1.62, -.81, 0, .81][c] + .1, b = a + .81 - .2; for (let j = 0; j < m; j++) out.push(m === 1 ? (a + b) / 2 : a + (b - a) * j / (m - 1)); }); return out; })() : null;
      r.forEach((id, k) => { const b = S.bottles[id], y = SHELF[ri] + .062; b.pos = [xs ? xs[k] : -(n - 1) * sp / 2 + k * sp, y, WALLZ + .2 + (k % 2 ? .035 : -.01)];
        b.mesh.position.set(...b.pos); b.mesh.rotation.y = (k % 3 - 1) * .08;
        b.box = new THREE.Box3(V3(b.pos[0] - b.rad, y, b.pos[2] - b.rad), V3(b.pos[0] + b.rad, y + b.h, b.pos[2] + b.rad));
        if (!b.blob) b.blob = blob(0, 0, 0, 1, 1, .6); b.blob.position.set(b.pos[0], y + .0015, b.pos[2]); b.blob.scale.set(b.rad * 3.2, b.rad * 3.2, 1);
        if (MOD) hiDeco(b, y); }); });
    shDirty = true; kick(); }
  // 계획에 오른 병 강조: 실제 바의 진열 조명처럼 병 앞 선반에 놋쇠 핀 조명이 병을 아래에서 비추고, 뒤판에 빛이 번진다
  function hiDeco(b, y) {
    if (b.hi && !b.hiG) { const g = new THREE.Group();
      const puck = new THREE.Mesh(new THREE.CylinderGeometry(.022, .024, .012, 24), M.brassS); puck.position.set(0, .006, 0); g.add(puck);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(.015, 20), M.hiLens || (M.hiLens = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 1.5), toneMapped: false }))); lens.rotation.x = -Math.PI / 2; lens.position.y = .0125; g.add(lens);
      const glowT = M.hiGlowT || (M.hiGlowT = canvasTex(64, 128, (x, w, h) => { const gr = x.createRadialGradient(w / 2, h * .85, 2, w / 2, h * .85, h * .8); gr.addColorStop(0, "rgba(255,200,130,.9)"); gr.addColorStop(.4, "rgba(255,170,90,.35)"); gr.addColorStop(1, "rgba(255,150,60,0)"); x.fillStyle = gr; x.fillRect(0, 0, w, h); }));
      const gm = new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), glow = new THREE.Mesh(new THREE.PlaneGeometry(.34, .46), gm); g.add(glow); b.hiGlow = gm;
      const pl = new THREE.PointLight(0xffc888, 0, .55, 2); g.add(pl); b.hiL = pl; S.bottleG.add(g); b.hiG = g; }
    if (!b.hi && b.hiG) { S.bottleG.remove(b.hiG); b.hiG.traverse(o => o.isMesh && o.geometry.dispose()); b.hiGlow.dispose(); b.hiG = null; }
    if (b.hiG) { const fz = b.pos[2] + .07; b.mesh.position.z = b.pos[2] + .05; b.box.translate(V3(0, 0, .05)); b.hiG.position.set(b.pos[0], y, 0);
      b.hiG.children[0].position.z = b.hiG.children[1].position.z = fz + .02; b.hiG.children[2].position.set(0, .2, WALLZ + .03); b.hiL.position.set(0, .05, fz + .03); } }
  function setGlasses(list) { if (!S) return; const ids = list.slice(0, 7).map(g => g.id + "|" + g.kind + "|" + g.liq.join(","));
    for (const k of Object.keys(S.glasses)) if (!ids.includes(k)) { const g = S.glasses[k]; S.glassG.remove(g.grp); g.grp.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== M.glass && o.material !== M.blob) o.material.dispose(); } }); delete S.glasses[k]; }
    list.slice(0, 7).forEach((g, i) => { const k = ids[i]; if (S.glasses[k]) return; const gg = glassGeo(g.kind), grp = new THREE.Group();
      const shell = new THREE.Mesh(gg.g, gg.opaque ? new THREE.MeshPhysicalMaterial({ color: 0xece6dc, roughness: .25, clearcoat: .8 }) : M.glass); shell.castShadow = !!gg.opaque; shell.receiveShadow = true; shell.renderOrder = 5; grp.add(shell);
      if (gg.l) { const c = new THREE.Color().setRGB(g.liq[0], g.liq[1], g.liq[2], THREE.SRGBColorSpace);
        const lm = new THREE.MeshPhysicalMaterial({ color: c, roughness: .08, clearcoat: 1, clearcoatRoughness: .03, emissive: c.clone().multiplyScalar(.12), envMapIntensity: 1.4 });
        const l = new THREE.Mesh(gg.l, lm); l.castShadow = true; grp.add(l); }
      const bl = blob(0, .001, 0, gg.rad * 3.4, gg.rad * 3.4, .55, grp); bl.position.set(0, .001, 0);
      S.glassG.add(grp); S.glasses[k] = { grp, id: g.id, h: gg.h, rad: gg.rad }; });
    S.glassOrder = ids; const n = ids.length, sp = .27, xs = -.25 - (n - 1) * sp / 2;
    ids.forEach((k, i) => { const g = S.glasses[k]; g.pos = [Math.min(xs + i * sp, .9), BAR.top, .3 - (i % 2) * .05]; g.grp.position.set(...g.pos);
      g.box = new THREE.Box3(V3(g.pos[0] - g.rad, g.pos[1], g.pos[2] - g.rad), V3(g.pos[0] + g.rad, g.pos[1] + g.h, g.pos[2] + g.rad)); });
    shDirty = true; kick(); }
  function setStools(names) { if (!S) return; const n = Math.min(names.length, 9), w = BAR.x1 - BAR.x0 - .5, sp = Math.min(.62, w / Math.max(n, 1));
    S.stoolG.clear(); S.stools.forEach(s => s.blob && s.blob.material.dispose());
    S.stools = names.slice(0, 9).map((nm, i) => { const g = new THREE.Group(), pos = [-(n - 1) * sp / 2 + i * sp, 0, BAR.zf + .55];
      const a = new THREE.Mesh(S.stoolGeo[0], S.stoolMat ? S.stoolMat[0] : M.leather), b = new THREE.Mesh(S.stoolGeo[1], M.black); [a, b].forEach(m => { m.castShadow = m.receiveShadow = true; g.add(m); });
      g.position.set(pos[0], 0, pos[2]); g.rotation.y = MOD ? rnd(-.12, .12) : rnd(-.4, .4); S.stoolG.add(g); const bl = blob(0, .002, 0, .62, .62, .65, g); bl.rotation.z = 0;
      return { name: nm, pos, blob: bl }; });
    shDirty = true; kick(); }
  // 네온 달력: 앱이 그린 캔버스를 벽에 붙인다(검은 아크릴 판 위)
  function setCalendar(cnv) { if (!S) return;
    if (!S.cal && MOD) { const t = new THREE.CanvasTexture(cnv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: .88 }), me = new THREE.Mesh(new THREE.PlaneGeometry(CAL.w, CAL.h), m); me.position.set(CAL.x, CAL.y, WALLZ + .022); me.receiveShadow = true; S.G.add(me);
      const fw = .045, d = .035, X0 = CAL.x - CAL.w / 2, X1 = CAL.x + CAL.w / 2, Y0 = CAL.y - CAL.h / 2, Y1 = CAL.y + CAL.h / 2;
      bx(X0 - fw, Y0 - fw, WALLZ, X1 + fw, Y0, WALLZ + d, "walnut"); bx(X0 - fw, Y1, WALLZ, X1 + fw, Y1 + fw, WALLZ + d, "walnut");
      bx(X0 - fw, Y0, WALLZ, X0, Y1, WALLZ + d, "walnut", { swap: true }); bx(X1, Y0, WALLZ, X1 + fw, Y1, WALLZ + d, "walnut", { swap: true });
      for (const [a0, a1, b0, b1] of [[X0, X1, Y0, Y0 + .006], [X0, X1, Y1 - .006, Y1], [X0, X0 + .006, Y0, Y1], [X1 - .006, X1, Y0, Y1]]) bx(a0, b0, WALLZ + .018, a1, b1, WALLZ + .026, "brassS", { cast: false });
      bx(X0, Y0, WALLZ, X1, Y1, WALLZ + .018, "walnut", { cast: false });
      // 그림등: 벽에서 나온 놋쇠 팔 + 가로로 긴 갓
      rod(V3(CAL.x, Y1 + .1, WALLZ), V3(CAL.x, Y1 + .1, WALLZ + .2), .008, "brassS", { seg: 10, cast: false });
      lat([[0, .03], [.012, .03], [.016, 0]], CAL.x, Y1 + .085, WALLZ + .005, "brassS", { seg: 16, cast: false });
      { const g = new THREE.CylinderGeometry(.038, .038, CAL.w * .72, 20, 1, false); g.rotateZ(Math.PI / 2); g.translate(CAL.x, Y1 + .1, WALLZ + .22); put(g, "brassS", { cast: false }); }
      const strip = new THREE.Mesh(new THREE.BoxGeometry(CAL.w * .7, .004, .01), M.led); strip.position.set(CAL.x, Y1 + .078, WALLZ + .23); S.G.add(strip);
      S.calL = new THREE.SpotLight(0xffd6a0, 0, 0, 1.1, .9, 2); S.calL.position.set(CAL.x, Y1 + .07, WALLZ + .26); S.calL.target.position.set(CAL.x, CAL.y - .15, WALLZ); S.G.add(S.calL, S.calL.target);
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(CAL.w, .05), new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, opacity: .0, depthWrite: false }));
      flush(S.G); S.cal = { mesh: me, tex: t }; applyLights(); }
    else if (!S.cal) { const t = new THREE.CanvasTexture(cnv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) });
      const me = new THREE.Mesh(new THREE.PlaneGeometry(CAL.w, CAL.h), m); me.position.set(CAL.x, CAL.y, WALLZ + .04); me.renderOrder = 3; S.G.add(me);
      bx(CAL.x - CAL.w * .47, CAL.y - CAL.h * .45, WALLZ, CAL.x + CAL.w * .47, CAL.y + CAL.h * .44, WALLZ + .014, "acrylic", { cast: false });
      for (const [ux, uy] of [[-.43, -.41], [.43, -.41], [-.43, .4], [.43, .4]]) rod(V3(CAL.x + ux * CAL.w, CAL.y + uy * CAL.h, WALLZ), V3(CAL.x + ux * CAL.w, CAL.y + uy * CAL.h, WALLZ + .034), .007, "brass", { seg: 10, cast: false });
      flush(S.G); S.cal = { mesh: me, tex: t }; }
    else { S.cal.tex.image = cnv; S.cal.tex.needsUpdate = true; } kick(); }
  function setOpen(on, instant) { if (!S) return; S.openT = on ? 1 : 0; if (instant) S.open = S.openT; if (on && !instant) S.flick = 1; kick(); }
  function setSpin(on) { if (!S) return; S.spinT = on ? 1 : 0; S.armT = on ? 1 : 0; kick(); }

  // ── 불 세기(문 열림 0~1) ──
  function applyLights() { if (!S) return; const o = S.open, fl = S.flick > 0 ? (Math.random() < .5 ? .25 : 1) : 1, oo = o * fl;
    for (const s of S.spots) s.intensity = MOD ? .3 + 3.8 * oo : 22 * oo;
    if (S.bakeMats) for (const m of S.bakeMats) m.lightMapIntensity = LMS * (opt.lmK ?? 3.2) * (.12 + .88 * oo);
    if (MOD && S.lpL) S.lpL.intensity = .25 + 2.5 * oo;
    if (MOD) S.winL.intensity = .05;
    if (MOD) { M.opal.emissiveIntensity = .03 + .5 * oo; if (S.coveL) S.coveL.intensity = .4 + 5 * oo; if (S.amb) S.amb.intensity = S.bakeMats ? .02 + .01 * oo : .04 + .02 * oo;
      if (M.signFace) M.signFace.emissiveIntensity = .55 * oo; if (S.calL) S.calL.intensity = .22 + .45 * oo; if (S.lampL) S.lampL.intensity = .25 + 1.15 * oo; if (M.shadeL) M.shadeL.emissiveIntensity = .25 + 1.15 * oo; if (M.candle) M.candle.color.setRGB(1, .62, .28).multiplyScalar(2 + Math.random() * .6); }
    S.track[0].intensity = 5 * oo; S.track[1].intensity = S.track[2].intensity = 1.2 + 7.8 * oo;
    if (MOD) { S.track[0].intensity = .6 * oo; S.track[1].intensity = S.track[2].intensity = .2 + 4.3 * oo; }
    for (const l of S.shelfL) l.intensity = MOD ? .9 + 9 * oo : 5 + 23 * oo;
    if (S.underL) S.underL.intensity = (MOD ? 7 : 38) * oo;
    S.winL.intensity = 1.2 + 3.2 * (1 - o);
    S.neonL.intensity = .9 * oo; S.closedL.intensity = !MOD && o < .5 ? .35 * (1 - o) : 0; S.fridgeL.intensity = .25 + .2 * oo; S.hemi.intensity = .05 + .25 * (1 - o);
    M.shadeIn.emissiveIntensity = .03 + .45 * oo; M.bulb.emissiveIntensity = .1 + 2.5 * oo; M.fil.color.setRGB(1, .5, .18).multiplyScalar(.25 + 26 * oo);
    M.led.color.setRGB(1, .7, .4).multiplyScalar(.4 + 4.2 * oo); M.ledU.color.setRGB(1, .66, .36).multiplyScalar(.1 + 5 * oo);
    if (M.cubby) M.cubby.emissiveIntensity = .06 + .5 * oo; if (M.dl) M.dl.color.setRGB(1, .86, .68).multiplyScalar(.15 + 3.5 * oo);
    M.fridgeIn.color.setRGB(.55, .6, .66).multiplyScalar(.35 + .4 * oo); M.ttLed.color.setRGB(1, .25, .1).multiplyScalar(.6 + 4 * S.spin);
    if (MOD) for (const b of Object.values(S.bottles)) { b.mesh.material.emissiveIntensity = b.hi ? .22 + .4 * oo : .03 + .2 * oo; if (b.hiL) { b.hiL.intensity = .25 + .55 * oo; b.hiGlow.color.setScalar(.45 + .55 * oo); } }
    for (const n of S.neon) { const lit = n.key === "main" ? (MOD ? .6 * oo : oo) : n.key === "open" ? (o > .5 ? oo : 0) : (o < .5 ? (1 - o) * (MOD ? .45 : .9) : 0);
      n.on.visible = lit > .01; n.on.color.setScalar(1.35 * lit); }
    scene.environmentIntensity = .08 + .1 * o; bloom.strength = (.18 + .2 * oo) * (mob ? .6 : 1); renderer.toneMappingExposure = .95 + .45 * (1 - o);
    if (MOD) { scene.environmentIntensity = .1 + .08 * o; S.hemi.intensity = .03; bloom.strength = (.12 + .1 * oo) * (mob ? .6 : 1); renderer.toneMappingExposure = .7 + .3 * o; if (M.cubby) M.cubby.emissiveIntensity = 0; } }

  // ── 그리기 ──
  function camPose() { const b = cam.base || DEFV;
    const yaw = b.yaw + cam.yaw, pitch = Math.max(-.05, Math.min(b.pmax || .42, b.pitch + cam.pitch)), d = b.d * Math.exp(cam.dist);
    const p = [b.t[0] + Math.sin(yaw) * Math.cos(pitch) * d, b.t[1] + Math.sin(pitch) * d, b.t[2] + Math.cos(yaw) * Math.cos(pitch) * d];
    p[0] = Math.max(-3.3, Math.min(4.0, p[0])); p[1] = Math.max(.7, Math.min(2.85, p[1])); p[2] = Math.min(6.6, p[2]);
    return { p, t: b.t }; }
  function placeCam() { const pose = camPose(); camera.position.set(...pose.p); camera.lookAt(...pose.t); camera.aspect = W / H; camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = shift; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld(); }
  function render(now) {
    raf = 0; if (!S || !ready) return;
    const dt = Math.min(.1, (now - (S.t || now)) / 1000) || .016; S.t = now; let more = false;
    const ease = (a, b, k) => { const v = a + (b - a) * (1 - Math.exp(-dt * k)); return Math.abs(b - v) < .002 ? b : v; };
    const o0 = S.open; S.open = ease(S.open, S.openT, 2.2); if (S.open !== S.openT) more = true;
    if (S.flick > 0) { S.flick = Math.max(0, S.flick - dt * .9); more = true; }
    if (S.curtains && S.cur !== S.curT) { const dc = Math.min(.25, (now - (S.tc || now)) / 1000) || .016; S.cur = S.cur + Math.sign(S.curT - S.cur) * Math.min(Math.abs(S.curT - S.cur), dc * .5); layCurtains(); more = true; } S.tc = now;
    S.arm = ease(S.arm, S.armT, 1.6); if (S.arm !== S.armT) more = true;
    const want = S.spinT && S.arm > .85 ? 1 : 0; S.spin = ease(S.spin, want, want ? 2.5 : 1.2); if (S.spin > .001) { S.ang += dt * 3.49 * S.spin; more = true; } else S.spin = 0;
    if (S.spinT && S.arm < .86) more = true;
    if (cam.btw) { const t = cam.btw, p = Math.min(1, (now - t.t0) / t.d), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, L = (x, y) => x + (y - x) * e;
      cam.base = { t: t.a.t.map((v, i) => L(v, t.b.t[i])), d: Math.exp(L(Math.log(t.a.d), Math.log(t.b.d))), yaw: L(t.a.yaw, t.b.yaw), pitch: L(t.a.pitch, t.b.pitch), pmax: L(t.a.pmax || .42, t.b.pmax || .42) };
      if (p >= 1) { cam.base = t.b; cam.btw = null; } else more = true; }
    if (cam.tw) { const t = cam.tw, p = Math.min(1, (now - t.t0) / t.d), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      cam.yaw = t.a[0] + (t.b[0] - t.a[0]) * e; cam.pitch = t.a[1] + (t.b[1] - t.a[1]) * e; cam.dist = t.a[2] + (t.b[2] - t.a[2]) * e; if (p >= 1) cam.tw = null; else more = true; }
    placeCam();
    if (onFrame) onFrame();
    S.record.rotation.y = -S.ang; S.armG.rotation.y = .2 - S.arm * .45; S.armG.position.y = BAR.top + .088 + (S.arm > .02 && S.arm < .98 ? .012 : 0);
    applyLights();
    if (shDirty || o0 === 0 && S.open > 0) { renderer.shadowMap.needsUpdate = true; shDirty = false; }
    composer.render(); perfTick(now);
    if (more) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(render); }
  // ms를 주면 지금 시점에서 부드럽게 옮겨 간다(드래그로 돌려 둔 각도도 함께 되돌림)
  function setView(v, ms) { if (ms && ready) { cam.btw = { a: { ...(cam.base || DEFV) }, b: v, t0: performance.now(), d: ms }; cam.tw = { a: [cam.yaw, cam.pitch, cam.dist], b: [0, 0, 0], t0: performance.now(), d: ms }; } else { cam.btw = null; cam.base = v; } kick(); }
  // 턴테이블을 가까이서 내려다보는 시점
  function ttView(mobile) { const c = [TT.x - .045, BAR.top + .106, TT.z]; return mobile ? { t: [c[0], c[1] - .1, c[2] + .02], d: 1.05, yaw: -.18, pitch: .72, pmax: .95 } : { t: [c[0] + .02, c[1] - .02, c[2]], d: .92, yaw: -.3, pitch: .62, pmax: .95 }; }
  // 레코드 가운데 라벨에 곡 표지
  function setCover(src) { if (!S) return; if (S.coverSrc === src) return; S.coverSrc = src;
    if (!S.label) { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, emissive: 0x2a2a2a });
      S.label = new THREE.Mesh(new THREE.CircleGeometry(.052, 64), m); S.label.rotation.x = -Math.PI / 2; S.label.position.y = .0014; S.label.visible = false; S.record.add(S.label); }
    if (!src) { S.label.visible = false; kick(); return; }
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => { if (!S || S.coverSrc !== src) return; const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
      const w = im.naturalWidth, h = im.naturalHeight, q = Math.min(w, h * .75); x.drawImage(im, (w - q) / 2, (h - q) / 2, q, q, 0, 0, 256, 256);
      x.fillStyle = "#0b0b0b"; x.beginPath(); x.arc(128, 128, 7, 0, 7); x.fill();
      try { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = S.label.material; if (m.map) m.map.dispose(); m.map = t; m.emissiveMap = t; m.needsUpdate = true; S.label.visible = true; } catch { S.label.visible = false; }
      kick(); };
    im.onerror = () => { if (S && S.coverSrc === src) { S.label.visible = false; kick(); } }; im.src = src; }
  function nudge(dyaw, dpitch, ddist) { cam.tw = null; cam.yaw = Math.max(MOD ? -.55 : -.42, Math.min(MOD ? .62 : .42, cam.yaw + dyaw)); cam.pitch = Math.max(-.1, Math.min(.16, cam.pitch + dpitch)); cam.dist = Math.max(-.5, Math.min(.12, cam.dist + (ddist || 0))); kick(); }
  function home(d) { cam.tw = { a: [cam.yaw, cam.pitch, cam.dist], b: [0, 0, 0], t0: performance.now(), d: d || 700 }; kick(); }
  const RC = new THREE.Raycaster(), tmp = new THREE.Vector3();
  function pick(cx, cy) { if (!S) return null; placeCam(); const r = canvas.getBoundingClientRect(); RC.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1)), camera);
    const ray = RC.ray; let best = null, bt = 1e9;
    const test = (box, hit) => { const p = ray.intersectBox(box, tmp); if (p) { const t = p.distanceTo(ray.origin); if (t < bt) { bt = t; best = hit; } } };
    for (const p of S.picks) test(p.box, { kind: p.kind });
    if (S.cal) { const h = RC.intersectObject(S.cal.mesh, false)[0]; if (h && h.distance < bt) { bt = h.distance; best = { kind: "cal", u: h.uv.x, v: 1 - h.uv.y }; } }
    for (const id of S.bottleOrder) { const b = S.bottles[id]; if (b && b.box) test(b.box, { kind: "bottle", id }); }
    for (const k of S.glassOrder) { const g = S.glasses[k]; if (g && g.box) test(g.box, { kind: "glass", id: g.id }); }
    const blk = ray.intersectBox(new THREE.Box3(V3(BAR.x0, 0, BAR.zb), V3(BAR.x1, BAR.top - .005, BAR.zf + .1)), tmp); if (blk && blk.distanceTo(ray.origin) < bt) return null;
    if (best && best.kind === "curtain") { S.curT = S.curT > .5 ? 0 : 1; kick(); return null; }
    return best; }
  function project(p) { const v = V3(...p); const c = v.clone().applyMatrix4(camera.matrixWorldInverse); if (c.z >= 0) return null; v.project(camera); return [(v.x * .5 + .5) * W, (-v.y * .5 + .5) * H]; }
  function stoolTags() { return S ? S.stools.map(s => ({ name: s.name, at: project([s.pos[0], .98, s.pos[2]]) })) : []; }
  // 주인장 자리: 카운터 안쪽(손님 반대편), 서 있는 눈높이
  function hostAt() { return S ? project([.35, 1.58, BAR.zb - .34]) : null; }
  // 그리는 화소 수 상한: 휴대폰은 화면이 커져도(폴드 펼침 등) 약 100만 화소, 컴퓨터는 약 300만 화소. 프레임이 느리면 q를 줄여 더 낮춘다
  const perf = { q: 1, acc: 0, n: 0, last: 0 };
  function resize() { const r = canvas.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height;
    const budget = (mob ? 1.0e6 : 3.0e6) * perf.q, dpr = Math.max(.6, Math.min(devicePixelRatio || 1, mob ? 1.5 : 1.75, Math.sqrt(budget / (W * H))));
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); composer.setPixelRatio(dpr); composer.setSize(W, H); kick(); }
  function perfTick(now) { if (perf.last && now - perf.last < 200) { perf.acc += now - perf.last; perf.n++; } perf.last = now;
    if (perf.n >= 40) { const ms = perf.acc / perf.n; perf.acc = perf.n = 0;
      if (ms > 26 && perf.q > .45) { perf.q = Math.max(.45, perf.q * .8); resize(); } else if (ms < 15 && perf.q < 1) { perf.q = Math.min(1, perf.q * 1.15); resize(); } } }
  function dispose() { if (!S) return; scene.remove(S.G); S.G.traverse(o => { if (o.isMesh) { o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (!Object.values(M).includes(m)) { m.map && m.map !== T.record && m.map.dispose(); m.dispose(); } }); } if (o.isLight && o.shadow && o.shadow.map) o.shadow.map.dispose(); });
    S = null; ready = false; }
  canvas.addEventListener("webglcontextlost", e => e.preventDefault());
  resize(); new ResizeObserver(resize).observe(canvas);
  return { _dbg: () => ({ S, scene, M, applyLights }), build, setCalendar, setBottles, setGlasses, setStools, setOpen, setSpin, setView, ttView, setCover, nudge, home, pick, project, stoolTags, hostAt, kick, resize, glassType,
    set shift(v) { shift = v; kick(); }, get ok() { return true; }, get ready() { return ready; }, set onFrame(f) { onFrame = f; }, get size() { return [W, H]; },
    _debug: { scene, camera, renderer, M, get S() { return S; } } };
}
