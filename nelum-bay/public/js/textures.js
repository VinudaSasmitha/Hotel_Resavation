import * as THREE from 'three';
// All surfaces are drawn on canvas, so the site ships without image files.
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const canvasTex = tex;
export const wood = (base = [138, 90, 59], planks = 6, rx = 1, ry = 1) => tex(512, 512, (g, w, h) => {
  const pw = w / planks;
  for (let i = 0; i < planks; i++) {
    const k = .86 + rnd() * .26; g.fillStyle = `rgb(${base.map(v => v * k | 0)})`; g.fillRect(i * pw, 0, pw, h);
    for (let j = 0; j < 26; j++) { g.strokeStyle = `rgba(${rnd() > .5 ? '40,20,8' : '255,220,180'},${.03 + rnd() * .09})`; g.lineWidth = .5 + rnd() * 2; const x = i * pw + rnd() * pw; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd() * 10 - 5, h * .3, x + rnd() * 10 - 5, h * .7, x, h); g.stroke(); }
    g.fillStyle = 'rgba(20,8,0,.45)'; g.fillRect(i * pw, 0, 1.6, h); g.fillRect(i * pw, rnd() * h, pw, 1.6);
  }
}, rx, ry);
export const terrazzo = (rx, ry) => tex(512, 512, (g, w, h) => {
  g.fillStyle = '#e3e6e0'; g.fillRect(0, 0, w, h);
  const cs = ['#9fb8b2', '#c9b39d', '#f6f6f1', '#5f8a8a', '#d9b9c2', '#8f8a80'];
  for (let i = 0; i < 900; i++) { g.fillStyle = cs[rnd() * cs.length | 0]; const x = rnd() * w, y = rnd() * h, s = 1.5 + rnd() * 5; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + rnd(); g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s * (.5 + rnd() * .5)); } g.fill(); }
  g.strokeStyle = 'rgba(150,120,80,.6)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
}, rx, ry);
export function lotus(g, x, y, s, fill, line) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = .05; g.fillStyle = fill; g.strokeStyle = line;
  for (const a of [-1.25, 1.25, -.8, .8, -.4, .4, 0]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-.42, -.4, -.25, -.85, 0, -1.1); g.bezierCurveTo(.25, -.85, .42, -.4, 0, 0); g.fill(); g.stroke(); g.restore(); }
  g.restore();
}
export const batik = (bg = '#0b4a50', a = '#e27aa6', b = '#f3e6ea', rx = 1, ry = 1) => tex(512, 512, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 3;
  for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) for (let r = 14; r < 74; r += 14) { g.beginPath(); g.arc(x * 128 + (y % 2) * 64, y * 128 + 40, r, Math.PI, 0); g.stroke(); }
  for (let y = 0; y < 2; y++) for (let x = 0; x <= 2; x++) lotus(g, x * 256 + (y % 2) * 128, y * 256 + 190, 78, a, b);
}, rx, ry);
export const tiles = (base = [30, 110, 112], n = 8, rx = 1, ry = 1) => tex(512, 512, (g, w, h) => {
  const s = w / n; g.fillStyle = '#d7dfda'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = .8 + rnd() * .45; g.fillStyle = `rgb(${base.map(v => Math.min(255, v * k) | 0)})`; g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3); }
}, rx, ry);
export const speckle = (base, amp = 18, rx = 1, ry = 1, n = 9000) => tex(512, 512, (g, w, h) => {
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const d = (rnd() - .5) * amp * 2; g.fillStyle = `rgba(${base.map(v => v + d | 0)},.6)`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
}, rx, ry);
export const weave = (c1, c2, rx, ry) => tex(128, 128, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? c1 : c2; g.fillRect(x * 8, y * 8, 8, 8); } }, rx, ry);
export const blob = tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.55, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export const puff = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
export function label(text, { w = 256, h = 128, bg = null, fg = '#fff', font = '700 64px "Anek Sinhala",sans-serif', drawing } = {}) {
  return tex(w, h, g => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } if (drawing) drawing(g, w, h); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); });
}
// value noise used by marble and cloth
const G = new Float32Array(65536).map(() => rnd()); const vn = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = (p, q) => G[((q & 255) << 8) | (p & 255)]; return (a(X, Y) * (1 - u) + a(X + 1, Y) * u) * (1 - v) + (a(X, Y + 1) * (1 - u) + a(X + 1, Y + 1) * u) * v; };
export const fbm = (x, y, o = 5) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
export const marble = (base, vein, gold, { slabs = 1, rx = 1, ry = 1, s = 4 } = {}) => tex(1024, 1024, (g, w, h) => {
  const d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = Math.floor(x / w * slabs), sy = Math.floor(y / h * slabs), u = x / w * s + sx * 31, v = y / h * s + sy * 47, q = fbm(u + 5, v, 4), r = fbm(u + q * 3, v + q * 2.4 + 9, 5);
    let k = Math.pow(1 - Math.min(1, Math.abs(r - .5) * 11), 3) * .75 + Math.pow(1 - Math.min(1, Math.abs(fbm(u * .7 + q * 2, v * .7, 5) - .47) * 26), 2) * .5; const c = (q - .45) * 22, gd = Math.pow(1 - Math.min(1, Math.abs(r - .56) * 30), 2) * .5, i = (y * w + x) * 4;
    for (let n = 0; n < 3; n++) d.data[i + n] = (base[n] + c) * (1 - k) * (1 - gd) + vein[n] * k * (1 - gd) + gold[n] * gd; d.data[i + 3] = 255;
  } g.putImageData(d, 0, 0); if (slabs > 1) { g.strokeStyle = 'rgba(90,90,84,.5)'; g.lineWidth = 1.5; for (let i = 0; i <= slabs; i++) { g.beginPath(); g.moveTo(i * w / slabs, 0); g.lineTo(i * w / slabs, h); g.moveTo(0, i * h / slabs); g.lineTo(w, i * h / slabs); g.stroke(); } }
}, rx, ry);
export const herringbone = (rx, ry) => tex(1024, 1024, (g, w) => {
  const L = 256, W = 64; g.fillStyle = '#5a3d28'; g.fillRect(0, 0, w, w);
  const plank = (x, y, a) => { g.save(); g.translate(x, y); if (a) { g.translate(W, 0); g.rotate(Math.PI / 2); } const k = .9 + rnd() * .18; g.beginPath(); g.rect(.8, .8, L - 1.6, W - 1.6); g.clip(); g.fillStyle = `rgb(${[128, 88, 58].map(v => v * k | 0)})`; g.fillRect(0, 0, L, W); for (let i = 0; i < 34; i++) { g.strokeStyle = `rgba(${rnd() > .45 ? '62,34,16' : '255,226,186'},${.04 + rnd() * .12})`; g.lineWidth = .4 + rnd() * 1.6; const q = rnd() * W, b = rnd() * 9 - 4; g.beginPath(); g.moveTo(0, q); g.bezierCurveTo(L * .3, q + b, L * .6, q - b, L, q + b * .5); g.stroke(); } g.restore(); };
  // each row shifts by one plank width, which tiles every 8 widths
  for (let r = -20; r < 40; r++) for (let c = -6; c < 8; c++) { const x = c * 2 * L + r * W, y = r * W; plank(x, y, 0); plank(x + L, y, 1); } 
}, rx, ry);
export const cloth = (rx, ry) => tex(256, 256, (g, w) => { const d = g.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const v = 128 + ((x + y) % 4 < 2 ? 26 : -26) * ((x >> 1) + (y >> 1) & 1 ? 1 : .4) + (rnd() - .5) * 60, i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }, rx, ry, false);

export const artwork = () => tex(1024, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#12383c'); l.addColorStop(1, '#0a2327'); g.fillStyle = l; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .035})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  const lt = (x, y, s) => { for (let r = 0; r < 3; r++) for (let i = -4; i <= 4; i++) { g.save(); g.translate(x, y); g.rotate(i * .33 + r * .1); g.scale(s * (1 - r * .2), s * (1 - r * .2)); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-.34, -.35, -.2, -.85, 0, -1.1); g.bezierCurveTo(.2, -.85, .34, -.35, 0, 0); g.fillStyle = 'rgba(205,165,98,.07)'; g.fill(); g.strokeStyle = '#cfa762'; g.lineWidth = .013; g.stroke(); g.restore(); } };
  g.strokeStyle = 'rgba(207,167,98,.7)'; g.lineWidth = 3; for (const [x, y, s] of [[330, 330, 190], [650, 250, 150], [835, 380, 110]]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, h * .85, x - 14, h); g.stroke(); lt(x, y, s); } });

// leaf pictures with see-through gaps
export const cluster = canvasTex(1024, 1024, (q, w, h) => { let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; q.clearRect(0, 0, w, h); const B = []; for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 330; B.push([512 + Math.cos(a) * d, 540 + Math.sin(a) * d * .92, 90 + r() * 80]); } B.sort((a, b) => b[1] - a[1]); for (const [bx, by, R] of B) for (let i = 0; i < 330; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R * (r() < .1 ? 1.25 : 1), x = bx + Math.cos(a) * d, y = by + Math.sin(a) * d, lit = .5 - (y - by) / R * .5, l = 8 + r() * 11; q.save(); q.translate(x, y); q.rotate(r() * 6.283); q.fillStyle = `hsl(${76 + r() * 30},${30 + r() * 20}%,${13 + lit * 25 + r() * 9}%)`; q.beginPath(); q.moveTo(-l, 0); q.quadraticCurveTo(0, -l * .55, l, 0); q.quadraticCurveTo(0, l * .55, -l, 0); q.fill(); q.restore(); } });
export const frond = canvasTex(1024, 256, (q, w, h) => { let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647; q.clearRect(0, 0, w, h); for (let i = 0; i < 118; i++) { const x = 30 + i * 8.2, k = i / 118, L = 118 * Math.sin(Math.PI * Math.min(1, k * .82 + .16)) ** .7; for (const d of [-1, 1]) { const e = L * (.86 + r() * .16), sw = 34 + r() * 26, W = 3.6 + r() * 1.6; q.fillStyle = `hsl(${78 + r() * 20},${34 + r() * 16}%,${20 + r() * 17}%)`; q.beginPath(); q.moveTo(x - W, 128); q.quadraticCurveTo(x + sw * .5, 128 + d * e * .6, x + sw, 128 + d * e); q.quadraticCurveTo(x + sw * .5 + W, 128 + d * e * .5, x + W, 128); q.fill(); } } q.strokeStyle = '#8f9a55'; q.lineWidth = 6; q.beginPath(); q.moveTo(0, 128); q.lineTo(w - 26, 128); q.stroke(); });
export const windows = (s0) => canvasTex(128, 256, (q, w, h) => { let s = s0; const r = () => (s = s * 16807 % 2147483647) / 2147483647; q.fillStyle = '#c9ccc8'; q.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 12) for (let x = 3; x < w; x += 13) { const v = 60 + r() * 50; q.fillStyle = `rgb(${v * .8},${v},${v * 1.1})`; q.fillRect(x, y, 10, 7.5); } });
export const windowsLit = (s0) => canvasTex(128, 256, (q, w, h) => { let s = s0; const r = () => (s = s * 16807 % 2147483647) / 2147483647; q.fillStyle = '#000'; q.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 12) for (let x = 3; x < w; x += 13) if (r() < .42) { q.fillStyle = ['#ffd08a', '#ffe2b8', '#cfe4ff'][r() * 3 | 0]; q.globalAlpha = .4 + r() * .6; q.fillRect(x, y, 10, 7.5); q.globalAlpha = 1; } });
export const hopper = canvasTex(1024, 256, (q, w, h) => { const d = q.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 1 - y / h, a = x / w * 6.28318, n = fbm(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + v * 6 + 9, 4), f = fbm(Math.cos(a) * 26 + 40, Math.sin(a) * 26 + v * 34 + 40, 3), k = Math.min(1, Math.max(0, (v - .42 + (n - .5) * .5) * 1.9)), p = f > .62 ? .86 : 1, i = (y * w + x) * 4; d.data[i] = (247 - 78 * k * k) * p; d.data[i + 1] = (232 - 128 * k ** 1.4) * p; d.data[i + 2] = (200 - 152 * k ** 1.1) * p; d.data[i + 3] = v > .9 + (n - .5) * .24 ? 0 : 255; } q.putImageData(d, 0, 0); });
hopper.wrapT = THREE.ClampToEdgeWrapping;
