// Availability and reservations.
// Signed in on claude.ai the hotel shares one live database: every visitor sees the same rooms.
// On the hotel's own server (server/index.js) every visitor can book, and the server decides prices.
// Opened anywhere else, bookings stay in this browser.
import { ROOMS, TYPES } from './data.js';
const KEY = 'nelum-bookings', me = Math.random().toString(36).slice(2), holds = new Map(), nights = new Map(); let mine = null, tell = () => { }, db = null, uid = null, book = {}, everyone = [], stop = null;
export const live = { on: false, api: false, staff: true, canBook: true, sample: true, closed: [] };
// ---- the hotel's own server
const KEYS = 'nelum-keys', visitor = (() => { try { return sessionStorage.nelumVisitor ||= crypto.randomUUID(); } catch { return crypto.randomUUID(); } })();
const keys = () => { try { return JSON.parse(localStorage.getItem(KEYS)) || []; } catch { return []; } }, keep = b => { book = { ...book, [b.ref]: b }; try { localStorage.setItem(KEYS, JSON.stringify([...keys().filter(k => k[0] !== b.ref), [b.ref, b.token]].slice(-20))); } catch { } };
async function call(path, body, extra) { const r = await fetch('api/' + path, { method: body ? 'POST' : 'GET', headers: { 'x-visitor': visitor, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), ...extra }).catch(() => null), j = r && await r.json().catch(() => null); if (!j) throw { error: 'offline', none: true }; if (!r.ok) throw j; return j; }
let ver = '', deskOn = null, lastAsk = null;
function apply(s) { if (s.same) return; ver = s.v; nights.clear(); s.taken.forEach(k => nights.set(k, 1)); holds.clear(); s.holds.forEach(([room, at], i) => holds.set(i, { room, at })); live.sample = s.sample; live.closed = s.closed; live.staff = s.staff; for (const k in s.rates) TYPES[k].rate = s.rates[k]; if (deskOn && live.staff) loadDesk(); tell(); }
const sync = async all => { try { apply(await call('state' + (ver && !all ? '?v=' + ver : ''))); live.error = false; } catch { live.error = true; } };
const loadDesk = () => call('desk').then(d => { everyone = d.list; deskOn?.(); }, e => { if (e.error === 'login') { live.staff = false; tell(); } });
async function join() {
  if (!/^https?:$/.test(location.protocol)) return; const s = await call('state').catch(e => e); if (s?.error && !s.none) { // there is a server but it cannot take bookings: never pretend to save one
    live.closedForNow = true; live.staff = false; live.sample = false; tell(); return; } if (s?.hotel !== 'nelum-bay') return; live.on = live.api = true; if (mine) { const m = mine; mine = null; hold(m); } apply(s);
  const k = keys(); if (k.length) call('mine', { list: k }).then(d => { d.list.forEach(b => { book[b.ref] = b; }); tell(); }, () => { }); let n = 0; setInterval(() => { if (document.hidden) return; if (mine && ++n % 16 === 0) call('hold', { room: mine }).catch(() => { }); sync(); }, 15000); document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
}
export async function login(password) { await call('login', { password }); await sync(true); }
export async function logout() { await call('logout', {}); everyone = []; live.staff = false; tell(); }
export async function find(ref, phone) { const b = await call('find', { ref: ref.trim(), phone }); keep(b); return b; }
export const slotTaken = (id, iso, n) => live.on && nightsOf(iso, n).some(x => nights.has(`P${id}_${x}`));
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return mem; } }; let mem = [];
const write = l => { mem = l; try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { } };
const ch = 'BroadcastChannel' in self ? new BroadcastChannel('nelum-live') : null, say = m => { try { ch?.postMessage(m); } catch { } };
if (ch) ch.onmessage = ({ data: d }) => { if (live.on) return; if (d.t === 'hold') { const o = holds.get(d.me); d.room ? holds.set(d.me, { room: d.room, at: Date.now() }) : holds.delete(d.me); if (o?.room !== d.room) tell(); } else if (d.t === 'book') tell(); };
setInterval(() => { if (live.on) { const n = [...holds.values()].filter(h => Date.now() - h.at > 6e5).length; if (n) { for (const [k, h] of holds) if (Date.now() - h.at > 6e5) holds.delete(k); tell(); } return; } if (mine) say({ t: 'hold', me, room: mine }); let n = 0; for (const [k, h] of holds) if (Date.now() - h.at > 9000) { holds.delete(k); n++; } if (n) tell(); }, 3000);
addEventListener('pagehide', () => { if (live.api) { if (mine) call('hold', { room: null }, { keepalive: true }).catch(() => { }); return; } say({ t: 'hold', me, room: null }); if (db && uid && mine) db.doc('holds/' + uid).delete().catch(() => { }); });
export const day = (iso, n = 0) => { const [y, m, d] = iso.split('-').map(Number), x = new Date(y, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const today = () => { const x = new Date(); return day(`${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`); };
const h = s => { let a = 2166136261; for (const c of s) a = Math.imul(a ^ c.charCodeAt(0), 16777619); a ^= a >>> 13; a = Math.imul(a, 1540483477); return ((a ^ a >>> 15) >>> 0) / 4294967296; };
export const nightsOf = (iso, n) => Array.from({ length: n }, (_, i) => day(iso, i)); const open = b => b.state !== 'cancelled';
export async function init() {
  try {
    if (!window.claude?.use) return await join(); const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!d || !u) return; uid = await u.id(); if (!uid) return;
    const [ed, wr] = await Promise.all([u.canEdit(), u.can('data.write')]); db = d; live.on = true; live.staff = !!ed; live.canBook = !!ed || wr !== false; holds.clear(); const bad = e => { console.warn('bookings', e.code); live.error = true; tell(); };
    db.collection('nights').where('date', '>=', day(today(), -1)).onSnapshot(s => { nights.clear(); s.docs.forEach(x => { const v = x.data(); if (v.by) nights.set(v.room + '_' + v.date, v.by); }); live.error = false; tell(); }, bad);
    db.collection('holds').onSnapshot(s => { holds.clear(); s.docs.forEach(x => { const v = x.data(); if (x.id !== uid && Date.now() - v.at < 6e5) holds.set(x.id, v); }); tell(); }, bad);
    db.doc('guests/' + uid).onSnapshot(s => { book = s.exists ? s.data().list || {} : {}; tell(); }, bad);
    db.doc('config/hotel').onSnapshot(s => { const c = s.exists ? s.data() : {}; live.sample = c.sample !== false; live.closed = c.closed || []; for (const k in TYPES) if (c.rates?.[k] > 0) TYPES[k].rate = c.rates[k]; tell(); }, bad);
    if (mine) hold(mine); tell();
  } catch (e) { console.warn('shared bookings unavailable', e?.code || e); }
}
export function status(id, iso, n) {
  const N = nightsOf(iso, n); if (live.closed.includes(id)) return 'booked';
  if (live.on ? N.some(x => nights.has(id + '_' + x)) : read().some(b => open(b) && b.room === id && nightsOf(b.checkin, b.nights).some(x => N.includes(x)))) return 'booked';
  if (live.sample && N.some(x => h(id + ':' + Math.floor(Date.UTC(...x.split('-').map((v, i) => i === 1 ? v - 1 : +v)) / 2592e5)) < .24)) return 'booked';
  if ([...holds.values()].some(x => x.room === id)) return 'held'; if (live.sample && id !== mine && h('v' + id) < .07) return 'held'; return 'free';
}
export const all = (iso, n) => Object.fromEntries(ROOMS.map(r => [r.id, status(r.id, iso, n)]));
export const hold = id => { const was = mine; mine = id; if (live.api) { if (was !== id) call('hold', { room: id }).catch(() => { }); return; } if (live.on) { if (!live.canBook || was === id && id === null) return; const d = db.doc('holds/' + uid); (id ? d.set({ room: id, at: Date.now() }) : d.delete()).catch(() => { }); } else say({ t: 'hold', me, room: id }); };
const code = () => 'NB' + Array.from(crypto.getRandomValues(new Uint8Array(5)), x => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[x % 32]).join('');
// Returns the booking, or { error: 'taken' | 'access' | 'offline' }.
export async function reserve(b) {
  if (live.closedForNow) return { error: 'setup' };
  if (live.api) {
    // A retry after a lost connection sends the same request number, so nobody is booked twice.
    const ask = JSON.stringify(b); if (lastAsk?.ask !== ask) lastAsk = { ask, request: crypto.randomUUID() };
    try { const r = await call('bookings', { ...b, request: lastAsk.request }); lastAsk = null; mine = null; keep(r); sync(); return r; } catch (e) { if (e.rates) for (const k in e.rates) TYPES[k].rate = e.rates[k]; if (e.error !== 'offline') sync(); return e; }
  }
  if (status(b.room, b.checkin, b.nights) !== 'free') return { error: 'taken' }; b = { ...b, ref: code(), state: 'booked', made: Date.now() };
  if (!live.on) { write([...read(), b]); say({ t: 'book' }); return b; }
  // every night is one record; claim each under a short lock so two guests can never get the same night
  const got = [], undo = () => Promise.allSettled(got.map(d => d.delete())); try {
    for (const x of nightsOf(b.checkin, b.nights)) { const d = db.doc(`nights/${b.room}_${x}`), l = await d.acquire({ holder: uid + me, ttlMs: 10000 }); if (!l.acquired) { await undo(); return { error: 'taken' }; } const s = await d.get(); if (s.exists && s.data().by) { await undo(); return { error: 'taken' }; } await d.set({ room: b.room, date: x, by: uid }); got.push(d); }
    const g = db.doc('guests/' + uid), s = await g.get(), list = { ...(s.exists ? s.data().list : {}), [b.ref]: b }; await g.set({ list }); book = list; hold(null); return b;
  } catch (e) { await undo(); return { error: ['unavailable', 'resource_exhausted'].includes(e?.code) ? 'offline' : 'access' }; }
}
export async function setState(ref, state, owner = uid) {
  if (live.api) { const b = book[ref]; if (deskOn) { await call('mark', { ref, state }); await loadDesk(); } else { await call('cancel', { ref, token: b.token }); } if (b) book = { ...book, [ref]: { ...b, state } }; await sync(); return; }
  if (!live.on) { write(read().map(b => b.ref === ref ? { ...b, state } : b)); say({ t: 'book' }); return; }
  const g = db.doc('guests/' + owner), s = await g.get(), b = s.data()?.list?.[ref]; if (!b) return; if (state === 'cancelled') await Promise.all(nightsOf(b.checkin, b.nights).map(x => db.doc(`nights/${b.room}_${x}`).delete())); await g.set({ list: { ...s.data().list, [ref]: { ...b, state } } });
}
export const cancel = ref => setState(ref, 'cancelled');
export const mineAll = () => (live.on ? Object.values(book) : read()).filter(open);
// hotel desk
export function watchDesk(f) { if (live.api) { deskOn = f; if (live.staff) loadDesk(); return; } if (!live.on || !live.staff) { everyone = {}; return; } stop ||= db.collection('guests').onSnapshot(s => { everyone = Object.fromEntries(s.docs.map(x => [x.id, x.data().list || {}])); f(); }, () => { stop = null; }); }
export const leaveDesk = () => { deskOn = null; };
export const desk = () => (live.api ? [...everyone] : live.on ? Object.entries(everyone).flatMap(([o, l]) => Object.values(l).map(b => ({ ...b, owner: o }))) : read()).sort((a, b) => a.checkin < b.checkin ? -1 : 1);
export async function setConfig(p) { if (live.api) { await call('config', p); await sync(); return; } if (p.sample !== undefined) live.sample = p.sample; if (p.closed) live.closed = p.closed; if (p.rates) for (const k in p.rates) TYPES[k].rate = p.rates[k]; if (live.on) { const d = db.doc('config/hotel'), s = await d.get(); await d.set({ ...(s.exists ? s.data() : {}), ...p }); } tell(); }
export const onChange = f => { tell = f; addEventListener('storage', f); };
