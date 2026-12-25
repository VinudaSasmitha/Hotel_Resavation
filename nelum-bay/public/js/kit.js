import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as T from './textures.js';
// Phones and tablets get light copies of every model and texture.
export const lite = /[?&]lite\b/.test(location.search) || matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 1100;
const dir = lite ? '../assets/s/' : '../assets/';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });
const TL = new THREE.TextureLoader(); export const pending = [];
export const file = (f, srgb = true) => { let t; pending.push(new Promise(ok => { t = TL.load(new URL((f.startsWith('tex/') ? dir : '../assets/') + f, import.meta.url).href, ok, undefined, () => { console.warn('missing', f); ok(); }); })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = lite ? 4 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
// photographed surfaces; `size` is how many metres one tile covers
const seen = {}, tx = (f, c) => seen[f] ||= file(`tex/${f}.webp`, c);
export function pbr(m, name, size, { c = 1, n = 1, r = 1, tint, grain = 0 } = {}) { m.userData = { size, grain }; if (c) m.map = tx(name + '_c', true); if (tint) m.color.set(tint); m.normalMap = tx(name + '_n', false); m.normalScale.set(n, n); if (r) m.roughnessMap = tx(name + '_r', false); return m; }
export function metres(geo, m, w, h, d) { const { size, grain } = m.userData; if (!size) return geo; const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v, a, b; if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); a = w; b = d; } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); a = d; b = h; } else { u = p.getX(i); v = p.getY(i); a = w; b = h; } if (grain && b > a) [u, v] = [v, u]; uv.setXY(i, u / size, v / size); } return geo; }
export const M = {
  plaster: mat('#f1f3ee', { roughness: .95 }), white: mat('#fbfbf8', { roughness: .5 }),
  teak: mat('#ffffff', { map: T.wood([134, 86, 54], 4), roughness: .55 }), teakDark: mat('#7a4c31', { roughness: .55 }),
  teakFloor: mat('#ffffff', { map: T.herringbone(2.6, 4), roughness: .26 }),
  marble: mat('#fff', { map: T.marble([242, 241, 237], [128, 132, 134], [196, 158, 104]), roughness: .1 }), stone: mat('#fff', { map: T.marble([34, 52, 52], [78, 100, 97], [92, 88, 66], { s: 3 }), roughness: .12 }), linen: mat('#fbfaf6', { roughness: 1, bumpMap: T.cloth(5, 5), bumpScale: .6 }),
  brass: mat('#b9966a', { metalness: 1, roughness: .28 }), steel: mat('#c5ccce', { metalness: 1, roughness: .28 }),
  black: mat('#14191a', { roughness: .35 }), lagoon: mat('#0f5a60', { roughness: .85 }), lotus: mat('#c8447c', { roughness: .8 }),
  leaf: mat('#3f7a47', { roughness: .7, side: 2 }), leaf2: mat('#5b9650', { roughness: .7, side: 2 }), clay: mat('#a4522f', { roughness: .85 }),
  glass: new THREE.MeshStandardMaterial({ color: '#cfeeee', transparent: true, opacity: .16, roughness: .04, metalness: .1, depthWrite: false, envMapIntensity: .35 }),
  mirror: mat('#b9b4aa', { metalness: 1, roughness: .32 }), skin: mat('#a8714d', { roughness: .7 }), hair: mat('#1c1412', { roughness: .5 }),
  velvetT: new THREE.MeshPhysicalMaterial({ color: '#0e4b50', roughness: .7, sheen: 1, sheenRoughness: .4, sheenColor: '#4aa7a8' }), velvet: new THREE.MeshPhysicalMaterial({ color: '#8f3058', roughness: .75, sheen: 1, sheenRoughness: .35, sheenColor: '#d98aad' }), velvet2: new THREE.MeshPhysicalMaterial({ color: '#0f5a60', roughness: .75, sheen: 1, sheenRoughness: .35, sheenColor: '#7fd6d4' }),
  bulb: new THREE.MeshStandardMaterial({ color: '#fff3df', emissive: '#ffc98a', emissiveIntensity: 1 }),
  strip: new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffb878', emissiveIntensity: 1 }),
};
pbr(M.teak, 'black_walnut_veneer_01', 1.4, { tint: '#c9a07a', grain: 1, n: .5 }); M.teak.roughness = .8; pbr(M.teakDark, 'black_walnut_veneer_01', 1.4, { tint: '#80604a', grain: 1, n: .5 }); M.teakDark.roughness = .85;
pbr(M.teakFloor, 'herringbone_parquet', 1.9, { n: .7, r: 0, tint: '#e9d9c6' }); M.teakFloor.roughness = .34; pbr(M.plaster, 'white_stucco', 1.6, { n: .35, tint: '#fffdf8' }); pbr(M.linen, 'rough_linen', .5, { c: 0, r: 0, n: .55 }); M.linen.bumpMap = null;
for (const k of ['velvetT', 'velvet', 'velvet2']) pbr(M[k], 'velour_velvet', .6, { c: 0, r: 0, n: .6 }); pbr(M.lagoon, 'rough_linen', .4, { c: 0, r: 0, n: .5 });
const put = (g, m, x, y, z, sh = true) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = sh; g.add(m); return m; };
export const box = (g, w, h, d, m, x, y, z) => put(g, new THREE.Mesh(metres(new THREE.BoxGeometry(w, h, d), m, w, h, d), m), x, y, z);
export const rbox = (g, w, h, d, m, x, y, z, r = .05) => put(g, new THREE.Mesh(metres(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, w, h, d), m), x, y, z);
export const cyl = (g, r1, r2, h, m, x, y, z, s = 24) => put(g, new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, s), m), x, y, z);
export const sph = (g, r, m, x, y, z, sx = 1, sy = 1, sz = 1, s = 20) => { const o = put(g, new THREE.Mesh(new THREE.SphereGeometry(r, s, s * .7 | 0), m), x, y, z); o.scale.set(sx, sy, sz); return o; };
export const lathe = (g, pts, m, x = 0, y = 0, z = 0, s = 40) => put(g, new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), s), m), x, y, z);
export const plane = (g, w, d, m, x, y, z) => { const o = put(g, new THREE.Mesh(metres(new THREE.PlaneGeometry(w, d), m, w, d, 1), m), x, y, z); o.rotation.x = -Math.PI / 2; o.castShadow = false; return o; };
const blobM = new THREE.MeshBasicMaterial({ map: T.blob, transparent: true, depthWrite: false, opacity: .75 });
export const shade = (g, w, d, x, z, y = .012) => { const o = plane(g, w, d, blobM, x, y, z); o.receiveShadow = false; o.renderOrder = 1; return o; };
// Wall along one axis with openings: holes = [[from, to, top, bottom]]
export function wall(g, axis, a0, a1, at, h, m, holes = [], t = .12) {
  const seg = (a, b, y0, y1) => { if (b - a < .01 || y1 - y0 < .01) return; axis === 'x' ? box(g, b - a, y1 - y0, t, m, (a + b) / 2, (y0 + y1) / 2, at) : box(g, t, y1 - y0, b - a, m, at, (y0 + y1) / 2, (a + b) / 2); };
  let a = a0; for (const [p, q, top, bot = 0] of holes) { seg(a, p, 0, h); seg(p, q, top, h); seg(p, q, 0, bot); a = q; } seg(a, a1, 0, h);
}
export function plant(g, x, z, s = 1, y = 0) { shade(g, 1.1 * s, 1.1 * s, x, z, y + .013); return place(g, 'plant', { x, y, z, s: s * 1.75, ry: x * 3 + z }); }
// ---- cloth shapes: pillows and duvets with folds instead of plain boxes
export function pillow(g, w, h, d, m, x, y, z) {
  const geo = new THREE.SphereGeometry(1, 36, 24), p = geo.attributes.position, S = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i++) { let a = S(p.getX(i), .5), b = p.getY(i), c = S(p.getZ(i), .5); const e = Math.max(Math.abs(a), Math.abs(c)); b = S(b, .8) * (1 - e ** 5 * .75) + (T.fbm(a * 3 + 9, c * 3 + x * 9) - .45) * .16 * (1 - e); p.setXYZ(i, a * w / 2 * (1 - .05 * c * c), b * h / 2, c * d / 2 * (1 - .05 * a * a)); }
  geo.computeVertexNormals(); return put(g, new THREE.Mesh(metres(geo, m, w, h, d), m), x, y, z);
}
export function duvet(g, w, h, d, m, x, y, z, folds = 1) {
  const geo = new THREE.BoxGeometry(w, h, d, 90, 6, 90), p = geo.attributes.position, r = h * .5, c = V(0, 0, 0), q = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); c.set(THREE.MathUtils.clamp(q.x, -w / 2 + r, w / 2 - r), THREE.MathUtils.clamp(q.y, -h / 2 + r * .99, h / 2 - r * .99), THREE.MathUtils.clamp(q.z, -d / 2 + r, d / 2 - r)); q.sub(c).normalize().multiplyScalar(r).add(c); const n = T.fbm(q.x * 3 + q.z * 1.4 + 3, q.z * 2.2 - q.x + 8, 4) - .47, l = Math.abs(T.fbm(q.x * 2 + 40, q.z * 2 + q.x * 1.5, 3) - .45); q.y += (n * .085 - Math.max(0, .06 - l) * .22) * folds * (q.y > 0 ? 1 : .2); p.setXYZ(i, q.x, q.y, q.z); }
  geo.computeVertexNormals(); return put(g, new THREE.Mesh(metres(geo, m, w, h, d), m), x, y, z);
}
// ---- scanned furniture. Models arrive after the first frame and slot into place.
const cache = {};
// the island map downloads first; furniture, plants and people follow during the flight
export let openGate; const gate = new Promise(ok => { openGate = ok; });
export function model(name) {
  return cache[name] ||= gate.then(() => import(`${dir}${/^(sofa|chair|plant)$/.test(name) || name.includes('/') ? '' : 'm/'}${name}.js`)).then(async a => {
    const bin = Uint8Array.from(atob(a.default), c => c.charCodeAt(0)).buffer, cib = self.createImageBitmap;
    self.createImageBitmap = undefined; let job; try { job = new GLTFLoader().parseAsync(bin, ''); } finally { self.createImageBitmap = cib; }
    return (await job).scene;
  });
}
const dyed = new Map(), dye = (m, k, f) => { k = m.uuid + k; if (!dyed.has(k)) { const c = m.clone(); f(c); dyed.set(k, c); } return dyed.get(k); };
export function place(g, name, { x = 0, y = 0, z = 0, s = 1, ry = 0, tint, only, paint } = {}) {
  const h = new THREE.Group(); h.position.set(x, y, z); h.scale.setScalar(s); h.rotation.y = ry; g.add(h);
  pending.push(model(name).then(src => { const o = src.clone(); if (only) { let k = null; o.traverse(n => { if (n.name === only) k = n; }); if (k) { k.position.x = k.position.z = 0; k.removeFromParent(); o.clear(); o.add(k); } }
    o.traverse(n => { if (!n.isMesh) return; n.castShadow = n.receiveShadow = true; const m = n.material; if (/fabric/i.test(m.name) && tint) n.material = dye(m, 'f' + tint, c => { c.map = null; c.color.set(tint); if (c.sheenColor) c.sheenColor.set(tint).lerp(new THREE.Color('#fff'), .3); }); else if (tint && name !== 'plant') n.material = dye(m, 't' + tint, c => c.color.set(tint)); if (paint && /Paint 1/.test(m.name)) n.material = dye(m, 'p' + paint, c => c.color.set(paint)); if (name === 'plant' || /leaves|shrub|fern|calathea|anthurium/.test(m.name)) n.material.side = 2; if (/Glass/.test(m.name)) n.castShadow = false; }); h.add(o); }).catch(e => console.warn('model', name, e))); return h;
}
// many copies of one scanned plant, drawn together
export function scatter(g, name, spots, tint) {
  pending.push(model(name).then(src => { const parts = []; src.updateMatrixWorld(true); src.traverse(n => { if (n.isMesh) parts.push(n); }); parts.forEach((n, k) => { const mine = spots.filter((_, i) => i % parts.length === k); if (!mine.length) return; const m = n.material.clone(); m.side = 2; m.alphaTest = .4; m.transparent = false; if (tint) m.color.set(tint); const im = new THREE.InstancedMesh(n.geometry, m, mine.length), o = new THREE.Object3D(), base = n.matrixWorld.clone(); base.setPosition(0, 0, 0); mine.forEach(([x, z, s = 1, y = 0], i) => { o.position.set(x, y, z); o.rotation.y = x * 7 + z * 3; o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix.clone().multiply(base)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); }); }).catch(e => console.warn(name, e)));
}
export function car(paint) { const o = new THREE.Group(); place(o, 'car', { s: 1.08, paint }); shade(o, 2.7, 5.2, 0, .2, .03); return o; }
// a real mirror. Layer 1 holds the visitor's own body, which only mirrors can see.
export const eye = { cam: null, n: 0 };
export function mirror(g, w, h, x, y, z, ry = 0) {
  const m = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: lite ? 560 : 900, textureHeight: Math.round((lite ? 560 : 900) * h / w), clipBias: .002, multisample: lite ? 2 : 4, color: 0x7c7f7e }); m.camera.layers.enable(1); const draw = m.onBeforeRender, c = new THREE.Vector3(); let last = -99;
  m.onBeforeRender = (r, sc, cam) => { if (cam !== eye.cam || eye.n === last) return; const far = cam.position.distanceTo(m.getWorldPosition(c)) > 7; if (eye.n - last < (far ? 8 : lite ? 2 : 1)) return; last = eye.n; draw.call(m, r, sc, cam); };
  m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
}
