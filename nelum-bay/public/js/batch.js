// Fewer, bigger draws. Things that never move are joined by material, which is what phones need most.
import * as THREE from 'three';
const skip = o => o.isSkinnedMesh || o.isInstancedMesh || o.isBatchedMesh || !o.isMesh || Array.isArray(o.material) || o.type === 'Reflector' || o.isReflector || Object.hasOwn(o, 'onBeforeRender') || o.userData.room || o.userData.slot;
// Runs every movement the place can make and notes what it changed.
export function movers(root, moves, always = []) {
  const live = new Set(always), all = []; root.traverse(o => { if (o.userData.live) live.add(o); o.updateMatrix(); all.push([o, o.matrix.clone(), o.visible]); });
  const look = () => { for (const [o, m, v] of all) { if (live.has(o)) continue; o.updateMatrix(); if (o.visible !== v || !o.matrix.equals(m)) live.add(o); } }; for (const f of moves) { f(); look(); } return live;
}
function join(list, inv) {
  const names = Object.keys(list[0].geometry.attributes), geo = new THREE.BufferGeometry(), v = new THREE.Vector3(), M = new THREE.Matrix4(), N = new THREE.Matrix3(); let nv = 0, ni = 0;
  for (const { geometry: g } of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const out = Object.fromEntries(names.map(k => [k, new Float32Array(nv * list[0].geometry.attributes[k].itemSize)])), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
  for (const o of list) {
    const g = o.geometry, n = g.attributes.position.count; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const flip = M.determinant() < 0;
    for (const k of names) { const s = g.attributes[k], z = s.itemSize, t = out[k]; for (let i = 0; i < n; i++) { const p = (a + i) * z; if (k === 'position' || k === 'normal' || k === 'tangent') { v.fromBufferAttribute(s, i); k === 'position' ? v.applyMatrix4(M) : k === 'normal' ? v.applyMatrix3(N).normalize() : v.transformDirection(M); t[p] = v.x; t[p + 1] = v.y; t[p + 2] = v.z; if (z === 4) t[p + 3] = s.getW(i); } else for (let c = 0; c < z; c++) t[p + c] = s.getComponent(i, c); } }
    const c = g.index ? g.index.count : n; for (let i = 0; i < c; i++) { const q = flip ? i - i % 3 + (2 - i % 3) : i; idx[b + i] = a + (g.index ? g.index.getX(q) : q); } a += n; b += c;
  }
  for (const k of names) geo.setAttribute(k, new THREE.BufferAttribute(out[k], list[0].geometry.attributes[k].itemSize)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); return geo;
}
export function batch(root, live) {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), sets = new Map(), later = [];
  (function walk(o) { for (const c of o.children) { if (live.has(c) || !c.visible) { later.push(c); continue; } if (!skip(c)) { const k = [c.material.uuid, c.castShadow, c.receiveShadow, c.renderOrder, c.layers.mask, Object.entries(c.geometry.attributes).map(([n, a]) => n + a.itemSize)].join(); sets.has(k) ? sets.get(k).push(c) : sets.set(k, [c]); } walk(c); } })(root);
  for (const list of sets.values()) {
    if (list.length < 2) continue; const f = list[0], m = new THREE.Mesh(join(list, inv), f.material); m.castShadow = f.castShadow; m.receiveShadow = f.receiveShadow; m.renderOrder = f.renderOrder; m.layers.mask = f.layers.mask;
    for (const o of list) { if (o.children.length) { const h = new THREE.Group(); h.position.copy(o.position); h.quaternion.copy(o.quaternion); h.scale.copy(o.scale); h.add(...o.children); o.parent.add(h); } o.removeFromParent(); o.geometry.dispose(); } root.add(m);
  }
  for (const c of later) if (c.children.length) batch(c, live);
}
