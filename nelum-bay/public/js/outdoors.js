import * as THREE from 'three';
import * as T from './textures.js';
import { M, V, mat, box, rbox, cyl, sph, lathe, plane, shade, plant, car, place, scatter, pbr, file, metres } from './kit.js';
import { human } from './people.js';
import { ROOMS, SLOTS, HOTEL } from './data.js';

export const MOODS = {
  day: { top: '#1668b8', hor: '#b9dcea', sun: '#fff0d4', sunI: 3, dir: [.36, .5, .7], hemi: 1.15, env: .5, lamp: .22, deep: '#0a6a80', shal: '#55d2c6', stars: 0, sky: '#d9f0f4', gnd: '#8ca17e' },
  sunset: { top: '#4a5a94', hor: '#ffb58f', sun: '#ff9a5a', sunI: 2.9, dir: [-.4, .24, .88], hemi: .75, env: .36, lamp: .85, deep: '#27506f', shal: '#a98f9c', stars: .1, sky: '#f0b9ac', gnd: '#5f5a58' },
  night: { top: '#040c1b', hor: '#173a52', sun: '#a9c4ff', sunI: .55, dir: [.35, .55, .75], hemi: .26, env: .1, lamp: 1.7, deep: '#031622', shal: '#0e4450', stars: 1, sky: '#4f7492', gnd: '#101c1c' },
};
const col = c => new THREE.Color(c);
export const U = { t: { value: 0 }, top: { value: col('#2a83c4') }, hor: { value: col('#d3eef0') }, sun: { value: col('#fff') }, dir: { value: V(0, 1, 0) }, deep: { value: col('#0a6a80') }, shal: { value: col('#55d2c6') }, stars: { value: 0 }, sa: { value: null }, sb: { value: null }, sk: { value: 1 }, oa: { value: 0 }, ob: { value: 0 }, ga: { value: 1 }, gb: { value: 1 } };
// photographed skies: file, where the sun sits across the picture, brightness
export const SKIES = { day: ['kloofendal_48d_partly_cloudy_puresky', .593, 1.12], sunset: ['belfast_sunset_puresky', .6435, 1.15], night: ['qwantani_moonrise_puresky', .599, .085] };
const skyT = {}; export const skyOf = k => skyT[k] ||= (() => { const t = file(`sky/${SKIES[k][0]}.webp`); t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; return t; })();
export const skyTurn = k => { const d = MOODS[k].dir; return SKIES[k][1] - Math.atan2(d[0], d[2]) / 6.28318; };
const skyFn = `uniform sampler2D sa,sb;uniform float sk,oa,ob,ga,gb;vec3 skyAt(vec3 v){v=normalize(v);float y=acos(clamp(v.y,0.,1.))/3.14159265*1.7066667,a=atan(v.x,v.z)/6.28318;vec2 q=vec2(0.,clamp(1.-y,.15,1.));vec3 A=textureLod(sa,vec2(a+oa,q.y),0.).rgb*ga,B=textureLod(sb,vec2(a+ob,q.y),0.).rgb*gb;return mix(A,B,sk);}`;
export const LAND = { x: 8, z: -14, rx: 82, rz: 62 };
const noise = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.14+n(p*8.7)*.08;}`;
const tail = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
export function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;${skyFn}void main(){vec3 c=skyAt(d);gl_FragColor=vec4(c,1.);${tail}}`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m); s.frustumCulled = false; s.renderOrder = -5; return s;
}
function sea() {
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 w;varying vec2 l;void main(){l=vec2(position.x,-position.y);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform vec3 top,hor,sun,dir,deep,shal;uniform float t,stars;varying vec3 w;varying vec2 l;${noise}${skyFn}void main(){vec3 v=normalize(cameraPosition-w);float ds=length(cameraPosition-w);float f=1./(1.+ds*.035);vec2 p=l*.35;float e=.12;vec2 a=vec2(t*.35,t*.22);float n0=fb(p+a)+fb(p*.37-a*.6);vec3 N=normalize(vec3((n0-fb(p+vec2(e,0)+a)-fb((p+vec2(e,0))*.37-a*.6))*(1.6*f+.045)/e*.3,1.,(n0-fb(p+vec2(0,e)+a)-fb((p+vec2(0,e))*.37-a*.6))*(1.6*f+.045)/e*.3));
float r=length((l-vec2(${LAND.x.toFixed(1)},${LAND.z.toFixed(1)}))/vec2(${LAND.rx.toFixed(1)},${LAND.rz.toFixed(1)}));float sh=smoothstep(1.75,.97,r);vec3 c=mix(deep,shal,sh*.85+n0*.08);float fr=.04+.75*pow(1.-max(dot(N,v),0.),4.);vec3 R=reflect(-v,N);c=mix(c,skyAt(vec3(R.x,max(R.y,.015),R.z)),clamp(fr,0.,.85));float s=max(dot(R,normalize(dir)),0.);c+=sun*(pow(s,220.)*1.6+pow(s,24.)*.12);
float k=(r-1.)*28.+n(l*.25)*1.6;float fo=smoothstep(.75,1.,sin(k*2.2-t*.9))*smoothstep(1.17,1.0,r)+smoothstep(1.015,.985,r+n(l*.8)*.012);c=mix(c,vec3(mix(.95,.32,stars)),clamp(fo,0.,1.)*.75);c=mix(c,skyAt(vec3(-v.x,.012,-v.z)),smoothstep(200.,850.,ds)*.85);gl_FragColor=vec4(c,1.);${tail}}`
  });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), m); s.rotation.x = -Math.PI / 2; s.position.y = -.75; return s;
}
function palmGeos() {
  const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(.25, 2.2, 0), V(.8, 4.6, 0), V(1.7, 7, 0)]), trunk = new THREE.TubeGeometry(curve, 14, .15, 10), tp = trunk.attributes.position, tu = trunk.attributes.uv; for (let i = 0; i < tp.count; i++) { tu.setXY(i, tu.getY(i) * 1, tu.getX(i) * 7); } const base = trunk.attributes.position; for (let i = 0; i < base.count; i++) { const k = Math.max(0, 1 - base.getY(i) / 1.2); base.setX(i, base.getX(i) * (1 + k * .5)); base.setZ(i, base.getZ(i) * (1 + k * .5)); } trunk.computeVertexNormals();
  const p = [], uv = [], ix = [], NF = 21, SG = 9;
  for (let i = 0; i < NF; i++) { const a = i * 2.399, L = 3.1 + (i % 3) * .3, up = 1.25 - i / NF * 1.9, ca = Math.cos(a), sa = Math.sin(a), b0 = p.length / 3; let r = 0, y = 0, g = up; for (let k = 0; k <= SG; k++) { const u = k / SG, hw = .62 * (1 - u * .25); for (let q = -1; q < 2; q++) { const o = q * hw, dy = -Math.abs(q) * (.2 + u * .16); p.push(1.7 + ca * r - sa * o, 7 + y + dy, sa * r + ca * o); uv.push(u, .5 + q * .5); } const st = L / SG; r += Math.cos(g) * st; y += Math.sin(g) * st; g -= .2 + u * .13; } for (let k = 0; k < SG; k++) for (let q = 0; q < 2; q++) { const v = b0 + k * 3 + q; ix.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); } }
  const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaves.setIndex(ix); leaves.computeVertexNormals(); return [trunk, leaves];
}
// three crossed pictures of leaves make one bush
const bushGeo = (() => { const p = [], uv = [], n = [], ix = [], card = q => { const b = p.length / 3; q.forEach(([x, y, z], i) => { p.push(x, y, z); uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); const l = Math.hypot(x, y + 1.2, z); n.push(x / l * .7, (y + 1.2) / l, z / l * .7); }); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (let i = 0; i < 3; i++) { const c = Math.cos(i * 1.047), s = Math.sin(i * 1.047); card([[-c, -.9, -s], [c, -.9, s], [c, 1, s], [-c, 1, -s]]); } for (const [y, t, a] of [[.45, .35, 0], [.1, -.4, 1.2]]) { const c = Math.cos(a), s = Math.sin(a); card([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [(u * c - v * s) * .95, y + u * t, (u * s + v * c) * .95])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; })();
export function makeOutdoors() {
  const root = new THREE.Group(), land = new THREE.Group(), hotel = new THREE.Group(), park = new THREE.Group(); root.add(land, hotel, park);
  root.add(sea());
  // headland: concentric rings with grass, sand and a sloping shore
  { const R = [0, .3, .6, .78, .86, .9, .96, 1.02, 1.1], Y = [0, 0, 0, 0, -.03, -.12, -.45, -.95, -1.8], S = 120, pos = [], c = [], ix = [], ix2 = [];
    const grass = col('#b9d890'), grass2 = col('#a4c47e'), sand = col('#fff1da'), wet = col('#d6bf9a');
    R.forEach((r, i) => { for (let s = 0; s <= S; s++) { const a = s / S * 6.2832, w = 1 + (i > 3 ? Math.sin(a * 5) * .018 + Math.sin(a * 11) * .008 : 0); pos.push(LAND.x + Math.cos(a) * r * LAND.rx * w, Y[i], LAND.z + Math.sin(a) * r * LAND.rz * w); const k = i < 4 ? (i % 2 ? grass : grass2) : i < 6 ? sand : wet; c.push(k.r, k.g, k.b); } });
    for (let i = 0; i < R.length - 1; i++) for (let s = 0; s < S; s++) { const a = i * (S + 1) + s, b = a + S + 1; (i < 4 ? ix : ix2).push(a, a + 1, b, a + 1, b + 1, b); }
    for (const [ids, tex, size] of [[ix, 'leafy_grass', 3.2], [ix2, 'coast_sand_01', 4]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ids); g.computeVertexNormals();
    const uv = pos.reduce((a, v, i) => (i % 3 === 0 ? a.push(v / size) : i % 3 === 2 && a.push(v / size), a), []); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const mt = pbr(mat('#fff', { vertexColors: true, side: 2 }), tex, size, { tint: tex[0] === 'c' ? '#fff0d6' : '#cdeaa0' }); mt.color.multiplyScalar(tex[0] === 'c' ? 2.3 : 1.7); const m = new THREE.Mesh(g, mt); m.receiveShadow = true; land.add(m); } }
  // pool terrace
  const pave = pbr(mat('#fff'), 'marble_01', 2.6, { tint: '#fff3e4' });
  plane(land, 30, 18, pave, -3, .03, 17); plane(land, 5, 34, pave, 0, .025, 36);
  const poolM = mat('#38b7bd', { map: T.tiles([90, 215, 215], 16, 5, 2), roughness: .05, metalness: .1, emissive: '#1fb0b8', emissiveIntensity: .12 });
  const pool = plane(land, 19, 7, poolM, -3, .06, 18); box(land, 19.6, .12, .3, M.white, -3, .06, 14.4); box(land, 19.6, .12, .3, M.white, -3, .06, 21.6); box(land, .3, .12, 7.4, M.white, -12.7, .06, 18); box(land, .3, .12, 7.4, M.white, 6.7, .06, 18);
  for (let i = 0; i < 7; i++) { const x = -11.4 + i * 2.8; rbox(land, .75, .12, 1.9, M.teakDark, x, .3, 24); rbox(land, .68, .1, 1.3, M.white, x, .4, 24.2); if (i % 2) { cyl(land, .035, .035, 2.4, M.teakDark, x - 1.4, 1.2, 24, 8); cyl(land, .05, 1.5, .5, i % 4 === 1 ? M.lotus : M.lagoon, x - 1.4, 2.5, 24, 10); } }
  // palms and shrubs, kept off paths and buildings
  let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const ok = (x, z) => !(Math.abs(x) < 17 && z > -28 && z < 26) && !(x > 13 && x < 54 && z > -17 && z < 21) && !(x > 13 && z > 11 && z < 21) && !(Math.abs(x) < 13 && z > 26 && z < 50);
  const spots = []; for (let i = 0; i < 400 && spots.length < 74; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * .9, x = LAND.x + Math.cos(a) * q * LAND.rx, z = LAND.z + Math.sin(a) * q * LAND.rz; if (ok(x, z)) spots.push([x, z]); }
  spots.push([-15.5, 13], [-16, 23.5], [8.7, 25.5], [10, 13], [-15.8, 5], [-9, 27.5], [10.5, 30]);
  const [tg, lg] = palmGeos(), tr = new THREE.InstancedMesh(tg, pbr(mat('#fff'), 'palm_tree_bark', 1, { n: 1.4 }), spots.length), lv = new THREE.InstancedMesh(lg, mat('#fff', { map: T.frond, alphaTest: .45, side: 2, roughness: .62 }), spots.length), o = new THREE.Object3D();
  spots.forEach(([x, z], i) => { o.position.set(x, -.1, z); o.rotation.y = r() * 6.28; o.scale.setScalar(.8 + r() * .5); o.updateMatrix(); tr.setMatrixAt(i, o.matrix); lv.setMatrixAt(i, o.matrix); });
  tr.castShadow = lv.castShadow = true; land.add(tr, lv); tr.frustumCulled = lv.frustumCulled = false;
  const N = 260, sg = bushGeo, bushM = mat('#fff', { map: T.cluster, alphaTest: .42, side: 2, roughness: .75 }), sm = new THREE.InstancedMesh(sg, bushM, N); let k = 0;
  for (let i = 0; i < 4000 && k < N; i++) { let x, z; if (k < 150) { const a = r() * 6.283, q = Math.sqrt(r()) * .84; x = LAND.x + Math.cos(a) * q * LAND.rx; z = LAND.z + Math.sin(a) * q * LAND.rz; if (!ok(x, z)) continue; } else { x = -13.5 + (k - 150) / 110 * 27; z = 2.6 + r() * 1.2; if (Math.abs(x) < 3) { x = 14.2; z = r() * 9 + 3; } } o.position.set(x, .2, z); const q = .45 + r() * .75; o.scale.set(q, q * .8, q); o.rotation.y = r() * 6; o.updateMatrix(); sm.setMatrixAt(k, o.matrix); sm.setColorAt(k, col(['#ffffff', '#e6f2c8', '#c4dcc8', '#f3ffd9'][r() * 4 | 0])); k++; }
  sm.castShadow = sm.receiveShadow = true; land.add(sm);
  // far shore with lights
  const hill = mat('#5c8579', { roughness: 1 }), lights = []; for (let i = 0; i < 16; i++) { const a = Math.PI * (1.08 + i / 15 * .84); if (i > 5 && i < 11) continue; const g = new THREE.SphereGeometry(60, 60, 34), p = g.attributes.position; for (let v = 0; v < p.count; v++) { const n = .8 + T.fbm(p.getX(v) * .045 + i * 9 + p.getZ(v) * .02, p.getY(v) * .05 + p.getZ(v) * .04, 5) * .45; p.setXYZ(v, p.getX(v) * n, p.getY(v) * n, p.getZ(v) * n); } g.computeVertexNormals(); const h = new THREE.Mesh(g, hill); h.position.set(Math.cos(a) * 480, -24, Math.sin(a) * 430); h.scale.set(1.9, .5 + (i * 7 % 5) * .1, .8); land.add(h); }
  // Colombo behind the hotel: towers with lit windows and the Lotus Tower
  { // the mainland: a long beach that the hotel point grows out of
    const rows = [[-14, -3], [-3, -.95], [3, -.5], [12, -.25], [20, -.12], [26, -.1], [60, -.1], [160, -.1], [620, -.1]], nx = 150, P = [], C2 = [], UV = [], A = [], B = [], sand = col('#fff1da'), wet = col('#d6bf9a'), g1 = col('#b9d890'), g2 = col('#8fa878');
    for (let i = 0; i <= nx; i++) { const x = (i / nx - .5) * 1700, z0 = -47 + (T.fbm(x * .012 + 40, 3.3, 3) - .5) * 26 - Math.max(0, Math.abs(x) - 120) * .1; rows.forEach(([d, y], j) => { const z = z0 - d; P.push(x, y, z); UV.push(x / 7, z / 7); const c = j < 2 ? wet : j < 5 ? sand : g1.clone().lerp(g2, T.fbm(x * .03, z * .03, 3)); C2.push(c.r, c.g, c.b); }); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < rows.length - 1; j++) { const a = i * rows.length + j, b = a + rows.length; (j < 4 ? A : B).push(a, b, a + 1, b, b + 1, a + 1); }
    for (const [ids, tex, k] of [[A, 'coast_sand_01', 2.3], [B, 'leafy_grass', 1.5]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(ids); g.computeVertexNormals(); const m = pbr(mat('#fff', { vertexColors: true, side: 2 }), tex, 1, { n: .4 }); m.color.multiplyScalar(k); const o = new THREE.Mesh(g, m); o.receiveShadow = true; land.add(o); }
    // homes with clay roofs between the trees
    const NH = 420, wl = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), mat('#efe7da'), NH), rf = new THREE.InstancedMesh(new THREE.ConeGeometry(.78, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0), mat('#fff', { roughness: .95 }), NH), q = new THREE.Object3D(); for (let i = 0; i < NH; i++) { const x = (r() - .5) * 700, z = -92 - r() * 250, w = 8 + r() * 7, d = 8 + r() * 6, h = 3.4 + (r() < .3 ? 3.2 : 0); q.rotation.y = r() < .5 ? .2 : 1.77; q.position.set(x, -.2, z); q.scale.set(w, h, d); q.updateMatrix(); wl.setMatrixAt(i, q.matrix); q.position.y = h - .2; q.scale.set(w * 1.02, 2.6, d * 1.02); q.updateMatrix(); rf.setMatrixAt(i, q.matrix); rf.setColorAt(i, col(['#a5583a', '#8f4a33', '#b46d49', '#8d8a84'][r() * 4 | 0])); } wl.frustumCulled = rf.frustumCulled = false; land.add(wl, rf);
  } const cityM = [3, 8, 21].map(q => mat('#fff', { map: T.windows(q), emissive: '#fff', emissiveMap: T.windowsLit(q), emissiveIntensity: 0, roughness: .5 }));
  const roofM = mat('#b9b6ae', { roughness: 1 }); for (let j = 0; j < 3; j++) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), [cityM[j], cityM[j], roofM, roofM, cityM[j], cityM[j]], 60), q = new THREE.Object3D(); for (let i = 0; i < 60; i++) { const far = r(), x = (r() - .5) * 760, z = -150 - far * 330, tall = r() ** 3 * (Math.abs(x) < 200 ? 88 : 40) + 9 + r() * 12; q.position.set(x, -.6, z); q.scale.set(12 + r() * 14, tall, 12 + r() * 12); q.rotation.y = r() * .5; q.updateMatrix(); im.setMatrixAt(i, q.matrix); im.setColorAt(i, col(['#ffffff', '#e8dccb', '#cfdadd', '#d9cfc6'][r() * 4 | 0])); } im.frustumCulled = false; land.add(im); }
  { const x = -128, z = -330, g = mat('#c9d4cf', { roughness: .6 }), pk = mat('#8f4a86', { roughness: .45, emissive: '#c04fae', emissiveIntensity: 0 }); cityM.push(pk); cyl(land, 4.4, 8, 118, g, x, 58, z, 20); lathe(land, [[4.4, 0], [13, 9], [17, 19], [12.5, 30], [6, 36], [3, 38], [0, 38]], pk, x, 112, z, 16); cyl(land, .3, 1.4, 34, g, x, 166, z, 8); }
  { const im = new THREE.InstancedMesh(sg, bushM, 900), q = new THREE.Object3D(); for (let i = 0; i < 900; i++) { const near = i < 420, x = (r() - .5) * (near ? 560 : 760), z = -78 - r() * (near ? 90 : 300) - Math.max(0, Math.abs(x) - 120) * .1, e = 2.6 + r() * 3.6; q.position.set(x, e * .55 - .6, z); q.rotation.y = r() * 6; q.scale.set(e, e * (.8 + r() * .4), e); q.updateMatrix(); im.setMatrixAt(i, q.matrix); im.setColorAt(i, col(['#dfeccc', '#b9cfae', '#cfe0a8'][r() * 3 | 0])); } im.frustumCulled = false; land.add(im); }
  for (let i = 0; i < 260; i++) { const a = Math.PI * (1.08 + r() * .84); lights.push(Math.cos(a) * 415, 1 + r() * r() * 16, Math.sin(a) * 370); }
  for (let i = 0; i < 16; i++) lights.push(-260 + r() * 520, 1.2, 200 + r() * 200);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3)); const city = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffd09a', size: 2.4, map: T.puff, transparent: true, depthWrite: false, blending: 2 })); land.add(city);
  // fishing boats
  const boats = [[-60, 82], [45, 110], [95, 70]].map(([x, z]) => { const b = new THREE.Group(); const hull = sph(b, 1, M.lagoon, 0, 0, 0, 4, .7, .8); hull.castShadow = false; cyl(b, .05, .05, 5, M.teakDark, 0, 2.6, 0, 6); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(2.2, 1.6, 0, 4.2); const sail = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat('#c8447c', { side: 2 })); sail.position.set(.1, 1, 0); b.add(sail); b.position.set(x, -.6, z); b.rotation.y = x; land.add(b); return b; });

  // ---- hotel: 10 floors x 6 balconies, planted slabs, teak screens
  const W = 4.6, FH = 3.1, G = 4.4, X0 = -W * 3, total = G + HOTEL.floors * FH;
  box(hotel, W * 6 + .6, total + .5, 11.5, M.plaster, 0, total / 2, -8.1); box(hotel, 3.4, 2.7, .1, M.bulb, 0, 1.35, -2.2).visible = false; for (const x of [-1.6, 0, 1.6]) box(hotel, .07, 3, .12, M.brass, x, 1.5, -2.2); box(hotel, 3.4, .1, .14, M.brass, 0, 3, -2.2);
  for (const x of [-W * 3 - .15, W * 3 + .15]) box(hotel, .35, total + 1.3, 14.2, M.plaster, x, total / 2, -7);
  for (let f = 0; f <= HOTEL.floors; f++) box(hotel, W * 6, .22, 2.6, M.white, 0, G + f * FH - .05, -1.1);
  for (const q of [-1, 1]) for (let f = 0; f < 10; f++) { const X = q * (W * 3 + .33); box(hotel, .06, 1.7, 2.2, new THREE.MeshStandardMaterial({ color: '#4f7f88', metalness: .85, roughness: .08 }), X, G + (f + .5) * FH, -4.6); for (let i = 0; i < 9; i++) box(hotel, .12, FH - .5, .08, M.teakDark, X + q * .05, G + (f + .5) * FH, -7.3 - i * .42); }
  box(hotel, W * 6 + 3, .35, 17, M.white, 0, total + 1.15, -7); box(hotel, W * 6 + 2.4, .18, 16.4, M.teak, 0, total + .9, -7);
  for (let i = 0; i <= 6; i++) cyl(hotel, .24, .24, G, M.white, X0 + i * W, G / 2, -.2, 18);
  box(hotel, W * 6, G - .4, .15, new THREE.MeshStandardMaterial({ color: '#0c3f45', roughness: .1, metalness: .3, emissive: '#ffb878', emissiveIntensity: .1 }), 0, G / 2, -2.3).userData.lobby = 1;
  const lobbyGlass = hotel.children.at(-1).material;
  const div = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, FH, 2), M.white, 50), slats = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, FH - .3, .07), M.teakDark, 60 * 7), rail = new THREE.InstancedMesh(new THREE.BoxGeometry(W - .2, .06, .06), M.teakDark, 60), gl = new THREE.InstancedMesh(new THREE.BoxGeometry(W - .25, .82, .03), M.glass, 60), pl = new THREE.InstancedMesh(sg, bushM, 60 * 7);
  const bays = new Map(); let sI = 0, pI = 0, dI = 0; const set = (m, i, x, y, z, sx = 1, sy = 1, sz = 1) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
  const gg = new THREE.BoxGeometry(W - .2, FH - .25, .08);
  ROOMS.forEach((rm, i) => {
    const x = X0 + (rm.bay - .5) * W, y = G + (rm.floor - 1) * FH; rm.x = x; rm.y = y;
    const g = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: '#1c5a62', roughness: .12, metalness: .35, emissive: '#ffb878', emissiveIntensity: 0 })); g.position.set(x, y + FH / 2, -2.1); g.userData.room = rm; hotel.add(g); bays.set(rm.id, g);
    if (rm.bay < 6) set(div, dI++, x + W / 2, y + FH / 2, -1.2);
    const side = (rm.floor + rm.bay) % 2 ? 1 : -1; for (let q = 0; q < 7; q++) set(slats, sI++, x + side * (W / 2 - .2 - q * .16), y + FH / 2, -.1);
    set(rail, i, x, y + 1.02, .1); set(gl, i, x, y + .55, .1);
    for (let q = 0; q < 7; q++) { const s2 = .27 + r() * .2; set(pl, pI, x - side * (.2 + q * .3) + r() * .1, y + .1 - r() * .25, .22 + r() * .1, s2 * 1.1, s2, s2 * .9); pl.setColorAt(pI++, col(['#ffffff', '#e2f0c4', '#c8e0c8', '#f7ffdf'][r() * 4 | 0])); }
  });
  for (const m of [div, slats, rail, pl]) { m.castShadow = m.receiveShadow = true; hotel.add(m); } hotel.add(gl);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), new THREE.MeshStandardMaterial({ map: T.label('Nelum Bay', { w: 1024, h: 128, font: '700 112px "Abhaya Libre",serif' }), transparent: true, emissive: '#fff', emissiveIntensity: .5 })); sign.material.emissiveMap = sign.material.map; sign.position.set(0, total + 2.15, 1.2); hotel.add(sign);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(W - .1, FH - .1, .2), new THREE.MeshBasicMaterial({ color: '#fff', wireframe: false, transparent: true, opacity: 0 })); 
  const frame = new THREE.Group(), fm = new THREE.MeshBasicMaterial({ color: '#ffffff' }); for (const [w, h, x, y] of [[W, .14, 0, FH / 2], [W, .14, 0, -FH / 2], [.14, FH, W / 2, 0], [.14, FH, -W / 2, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .14), fm); b.position.set(x, y, 0); frame.add(b); } frame.visible = false; hotel.add(frame);

  // ---- car park, porch and drive
  const asphalt = pbr(mat('#fff'), 'aerial_asphalt_01', 7, { tint: '#d6dcd8' });
  plane(park, 66, 6.5, asphalt, 47, .035, 15.6); plane(park, 6.5, 24, asphalt, 17.2, .04, 1); plane(park, 34, 21, asphalt, 35.6, .037, -5);
  const line = new THREE.MeshBasicMaterial({ color: '#dfe7e3' }); for (let i = 0; i <= 10; i++) for (const z of [-11.6, 1.6]) plane(park, .1, 5, line, 21.6 + i * 2.8, .05, z);
  const slots = new Map(), cars = ['#dfe3e2', '#16404e', '#6d0f1e', '#15181a', '#b79a63', '#7f8b8f', '#f1f1ee'];
  SLOTS.forEach((q, i) => {
    const p = plane(park, 2.5, 4.7, new THREE.MeshStandardMaterial({ color: '#1f9d6b', transparent: true, opacity: .5, roughness: 1 }), q.x, .055, q.z); p.userData.slot = q;
    const t = plane(park, 2, 1, new THREE.MeshBasicMaterial({ map: T.label(q.ev ? q.id + ' EV' : q.id, { font: '700 74px "Anek Sinhala",sans-serif' }), transparent: true, depthWrite: false }), q.x, .07, q.z + (q.row === 'A' ? 1.7 : -1.7)); t.renderOrder = 2;
    if (q.ev) { rbox(park, .45, 1.5, .35, M.white, q.x, .75, q.z - 2.8); box(park, .28, .3, .02, new THREE.MeshStandardMaterial({ color: '#1f9d6b', emissive: '#35e0a0', emissiveIntensity: .8 }), q.x, 1.15, q.z - 2.61); }
    if (q.taken) { const c = car(cars[i % cars.length]); c.position.set(q.x, 0, q.z); c.rotation.y = q.row === 'A' ? Math.PI : 0; park.add(c); }
    slots.set(q.id, p);
  });
  box(park, 7, .3, 7.5, M.white, 17, 3.7, -2); box(park, 6.4, .1, 7, M.teak, 17, 3.52, -2); for (const z of [-5, 1]) cyl(park, .16, .16, 3.6, M.white, 20.1, 1.8, z); 
  for (let i = 0; i < 6; i++) { const x = 24 + i * 8.5; cyl(park, .05, .07, 3.4, M.black, x, 1.7, 11.6, 8); sph(park, .2, M.bulb, x, 3.5, 11.6, 1, 1, 1, 12); }
  for (const z of [11.5, 19.7]) box(park, .8, 2.6, .8, M.white, 66, 1.3, z);
  const people = new THREE.Group(); park.add(people); people.add(human('g1', { sex: 'm', route: [[20, 13.4, 2], [9, 12.6], [-14, 12.8, 5], [9, 12.6]], pace: 1.2 }), human('g2', { route: [[34, -4.6, 3], [22, -4.4], [18.6, 4], [17, 12.4, 4], [18.6, 4], [22, -4.4]], pace: 1.1 }));
  const st = human('g3', { sex: 'm', act: 'talk' }), su = human('chef', { act: 'talk' }); st.position.set(8.2, 0, 11.6); st.rotation.y = 1.2; su.position.set(9.3, 0, 12); su.rotation.y = -1.9; people.add(st, su);
  scatter(park, 'shrub_02', [[13.4, 10.4, 1], [14, 8.6, .9], [13.3, -7, 1.1], [21.4, 6.2, .9], [27, 6.6, 1], [33, 6.4, .9], [39, 6.6, 1.1], [45, 6.4, 1], [51, 6.5, .9], [23, -16.2, 1.1], [30, -16.4, 1], [38, -16.2, 1.1], [46, -16.4, 1], [-15.3, 11, 1], [7.8, 24.8, .9], [8.4, 14, .8]]);
  scatter(park, 'fern_02', [[3.6, 1.2, 1], [-3.7, 1.2, 1], [3.4, 4.8, .9], [-3.4, 4.8, .9], [3.3, 9.5, .8], [-3.2, 9.6, .9], [-13.8, 13.2, 1], [21, 9.6, 1], [48, 9.6, 1]]); scatter(park, 'anthurium_botany_01', [[4.6, 5, 1], [-4.8, 5, 1], [6.6, 5.1, 1], [-6.8, 5.1, 1], [-9, 5, 1], [9, 5, 1]]);
  const mine = car('#a8174f'); mine.visible = false; park.add(mine); const valet = human('valet', { sex: 'm' }); valet.position.set(14.6, 0, -1); valet.rotation.y = 1.57; park.add(valet);
  return { cityM, people, root, land, hotel, park, bays, frame, slots, mine, valet, lobbyGlass, city, hill, pool: poolM, boats, sign, FH, W };
}
