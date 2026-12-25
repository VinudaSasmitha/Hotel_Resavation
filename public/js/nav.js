// Where a visitor can walk. Areas are rectangles [x0, x1, z0, z1]; blocks are taken away from them.
export function makeNav(areas, blocks, cell) {
  const ok = (x, z) => areas.some(a => x >= a[0] && x <= a[1] && z >= a[2] && z <= a[3]) && !blocks.some(b => b.length === 3 ? Math.hypot(x - b[0], z - b[1]) < b[2] : x > b[0] && x < b[1] && z > b[2] && z < b[3]);
  const X0 = Math.min(...areas.map(a => a[0])), X1 = Math.max(...areas.map(a => a[1])), Z0 = Math.min(...areas.map(a => a[2])), Z1 = Math.max(...areas.map(a => a[3])), W = Math.ceil((X1 - X0) / cell) + 1, H = Math.ceil((Z1 - Z0) / cell) + 1, G = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) G[j * W + i] = ok(X0 + i * cell, Z0 + j * cell) ? 1 : 0;
  const near = (x, z) => { let b = -1, m = 1e9; const ci = Math.round((x - X0) / cell), cj = Math.round((z - Z0) / cell), R = Math.ceil(3 / cell); for (let j = Math.max(0, cj - R); j <= Math.min(H - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(W - 1, ci + R); i++) if (G[j * W + i]) { const d = (X0 + i * cell - x) ** 2 + (Z0 + j * cell - z) ** 2; if (d < m) { m = d; b = j * W + i; } } return b; };
  const at = k => [X0 + k % W * cell, Z0 + (k / W | 0) * cell];
  const clear = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / (cell * .5)); for (let i = 1; i < n; i++) if (!ok(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  // shortest way between two points, then straightened
  function path(a, b) {
    const s = near(...a), e = near(...b); if (s < 0 || e < 0) return null; const g = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), [ex, ez] = at(e), hp = []; const h = k => { const [x, z] = at(k); return Math.hypot(x - ex, z - ez) / cell; };
    const push = (f, k) => { let i = hp.push([f, k]) - 1; while (i) { const q = i - 1 >> 1; if (hp[q][0] <= hp[i][0]) break; [hp[q], hp[i]] = [hp[i], hp[q]]; i = q; } }, pop = () => { const t = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= hp.length) break; if (c + 1 < hp.length && hp[c + 1][0] < hp[c][0]) c++; if (hp[i][0] <= hp[c][0]) break;[hp[c], hp[i]] = [hp[i], hp[c]]; i = c; } } return t; };
    g[s] = 0; push(h(s), s); while (hp.length) { const k = pop()[1]; if (k === e) break; if (done[k]) continue; done[k] = 1; const i = k % W, j = k / W | 0; for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { if (!di && !dj) continue; const x = i + di, z = j + dj; if (x < 0 || z < 0 || x >= W || z >= H) continue; const n = z * W + x; if (!G[n] || done[n] || di && dj && !(G[j * W + x] && G[z * W + i])) continue; const c = g[k] + Math.hypot(di, dj); if (c < g[n]) { g[n] = c; from[n] = k; push(c + h(n), n); } } }
    if (s !== e && from[e] < 0) return null; let P = []; for (let k = e; k >= 0; k = from[k]) { P.unshift(at(k)); if (k === s) break; } if (ok(...b)) P[P.length - 1] = b; const o = [P[0]]; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !clear(P[i], P[j])) j--; o.push(P[j]); i = j; } return o;
  }
  return { ok, path, slide: (x, z, dx, dz) => ok(x + dx, z + dz) ? [x + dx, z + dz] : ok(x + dx, z) ? [x + dx, z] : ok(x, z + dz) ? [x, z + dz] : [x, z] };
}
