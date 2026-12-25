// Scanned people (Microsoft Rocketbox, MIT) with recorded walking, standing and talking.
import * as THREE from 'three';
import * as SK from 'three/addons/utils/SkeletonUtils.js';
import { model, pending, shade } from './kit.js';
let clips; const load = () => clips ||= import('../assets/p/clips.js').then(({ default: C }) => { const o = {}; for (const k in C) { const c = C[k], T = Array.from({ length: c.n }, (_, i) => c.d * i / (c.n - 1)); o[k] = new THREE.AnimationClip(k, c.d, Object.entries(c.t).filter(([n]) => n[0] === 'B').map(([n, v]) => { const q = /quaternion$/.test(n), w = q ? 4 : 3; return new (q ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack)(n, v.length === w ? [0] : T, v); })); } return o; });
const crowd = [], near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
export function human(name, { sex = 'f', act = 'idle', route = null, pace = 1.15, tall = 1, layer = 0 } = {}) {
  const p = new THREE.Group(); p.userData.live = true; let mix = null, acts = null, cur = null, want = act, seg = 0, rest = 0; if (!layer) shade(p, .75, .75, 0, 0, .014); p.scale.setScalar(tall);
  const j = Promise.all([model('p/' + name), load()]).then(([src, C]) => { src.traverse(n => { if (n.isMesh) for (const t of [n.material.map, n.material.normalMap]) if (t && !t.flipY) { t.flipY = true; t.needsUpdate = true; } }); const o = SK.clone(src); o.scale.multiplyScalar(.01); o.traverse(n => { n.layers.set(layer); if (n.isMesh) { n.castShadow = n.receiveShadow = true; n.frustumCulled = false; n.material.envMapIntensity = .7; } }); p.add(o); mix = new THREE.AnimationMixer(o); acts = {}; for (const k of ['walk', 'idle', 'talk', 'sit']) acts[k] = mix.clipAction(C[sex + k]); const w = want; want = null; p.act(w); mix.setTime(Math.random() * 6); }).catch(e => console.warn('person', name, e)); if (!layer) pending.push(j);
  p.act = k => { if (k === want && cur) return; want = k; if (!acts) return; const n = acts[k]; n.reset().play(); if (k === 'walk') n.timeScale = pace / 1.35; if (cur && cur !== n) n.crossFadeFrom(cur, .28); cur = n; };
  p.step = (t, on) => p.act(on ? 'walk' : act); p.pace = v => { pace = v; if (acts) acts.walk.timeScale = v / 1.35; };
  p.face = (x, z, k = 1) => { const y = Math.atan2(x - p.position.x, z - p.position.z); p.rotation.y += (near(p.rotation.y, y) - p.rotation.y) * k; };
  if (route) p.position.set(route[0][0], 0, route[0][1]);
  p.tick = dt => { if (route) { if (rest > 0) { rest -= dt; p.act(act); } else { const [x, z, wait = 0] = route[(seg + 1) % route.length], dx = x - p.position.x, dz = z - p.position.z, d = Math.hypot(dx, dz), s = pace * dt; if (d <= s) { seg = (seg + 1) % route.length; rest = wait; } else { p.position.x += dx / d * s; p.position.z += dz / d * s; p.face(x, z, Math.min(1, dt * 5)); p.act('walk'); } } } mix?.update(dt); };
  crowd.push(p); return p;
}
export function tickPeople(dt) { for (const p of crowd) { let v = true; for (let o = p; o; o = o.parent) v &&= o.visible; if (v) p.tick(dt); } }
