// Nelum Bay booking server. Runs on Cloudflare Workers with a D1 (SQLite) database.
// The server decides every price and every booking. The page only asks.
import { ROOMS, TYPES, DECOR, PACKS, MENU, SLOTS, EV_FEE, VALET_FEE, money } from '../public/js/data.js';

const BASE = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v.rate])), HOLD_MS = 6e5, SESSION_S = 43200, STATES = { booked: ['in', 'cancelled'], in: ['out'] };
const enc = new TextEncoder(), hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const rand = (n, set = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ') => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => set[x % set.length]).join('');
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
class Bad extends Error { constructor(error, status = 400, more = {}) { super(error); Object.assign(this, { error, status, more }); } }

// ---- dates, always counted in Sri Lanka
export const today = () => new Date(Date.now() + 198e5).toISOString().slice(0, 10);
export const day = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const isDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) && day(s, 0) === s;
const span = (iso, n) => Array.from({ length: n }, (_, i) => day(iso, i));

// ---- database
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS bookings (ref TEXT PRIMARY KEY, request TEXT NOT NULL UNIQUE, token TEXT NOT NULL, room INTEGER NOT NULL, checkin TEXT NOT NULL, nights INTEGER NOT NULL, state TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, total INTEGER NOT NULL, data TEXT NOT NULL, made INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS bookings_checkin ON bookings (checkin)`,
  // One row for each night of a room or parking slot. The key makes a double booking impossible.
  `CREATE TABLE IF NOT EXISTS taken (thing TEXT NOT NULL, date TEXT NOT NULL, ref TEXT NOT NULL, PRIMARY KEY (thing, date)) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS taken_ref ON taken (ref)`, `CREATE INDEX IF NOT EXISTS taken_date ON taken (date)`,
  `CREATE TABLE IF NOT EXISTS holds (visitor TEXT PRIMARY KEY, room INTEGER NOT NULL, at INTEGER NOT NULL, ip TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS hits (id TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS settings (id TEXT PRIMARY KEY, value TEXT NOT NULL)`,
];
let made; const setup = db => made ||= db.batch([...SCHEMA.map(q => db.prepare(q)), db.prepare(`INSERT OR IGNORE INTO settings VALUES ('version', '1'), ('config', '{}'), ('key', ?)`).bind(rand(40))]).catch(e => { made = null; throw e; });
const get = (db, id) => db.prepare('SELECT value FROM settings WHERE id = ?').bind(id).first('value');
const bump = db => db.prepare(`UPDATE settings SET value = value + 1 WHERE id = 'version'`);
const config = async db => { const c = JSON.parse(await get(db, 'config')); return { rates: { ...BASE, ...c.rates }, sample: !!c.sample, closed: c.closed || [] }; };

// Counts tries from one address. Addresses are stored only as a hash and removed daily.
async function limit(c, what, max, ms) {
  const id = what + ':' + c.ip, now = Date.now();
  const n = await c.db.prepare(`INSERT INTO hits VALUES (?1, 1, ?2) ON CONFLICT (id) DO UPDATE SET n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END RETURNING n`).bind(id, now + ms, now).first('n');
  if (n > max) throw new Bad('slow', 429);
}

// ---- prices
export function price(b, rates) {
  const r = ROOMS.find(x => x.id === b.room), t = TYPES[r.type], n = b.nights, g = b.guests, l = [[`Room ${r.id}, ${t.name}`, `${n} ${n > 1 ? 'nights' : 'night'} at ${money(rates[r.type])}`, rates[r.type] * n]];
  const d = DECOR[b.decor]; if (d.price) l.push([d.name + ' decoration', d.note, d.price]);
  if (b.packs.breakfast) l.push(['Breakfast', `${g} × ${n} mornings`, PACKS.breakfast.price * n * g]); if (b.packs.candle) l.push(['Candlelight dinner', 'For two', PACKS.candle.price]); if (b.packs.welcome) l.push(['Welcome drinks', `${g} guests`, PACKS.welcome.price * g]);
  for (const m of MENU) if (b.cart[m.id]) l.push([m.name, `${b.cart[m.id]} × ${money(m.price)}`, m.price * b.cart[m.id]]);
  if (b.slot) { l.push([`Parking ${b.slot}`, b.valet ? 'With valet' : 'Self park', b.valet ? VALET_FEE : 0]); if (SLOTS.find(s => s.id === b.slot).ev) l.push(['EV charging', 'Full charge', EV_FEE]); }
  return { lines: l, total: l.reduce((a, x) => a + x[2], 0) };
}
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export function check(b) {
  const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '', bad = f => { throw new Bad('invalid', 400, { field: f }); };
  const o = { room: b.room, checkin: b.checkin, nights: b.nights, guests: b.guests, name: text(b.name, 80), phone: text(b.phone, 30), email: text(b.email, 120), eta: text(b.eta, 5), decor: b.custom?.decor ?? 'none', light: text(b.custom?.light, 12), linen: text(b.custom?.linen, 12), slot: b.slot || null, valet: b.valet === true, packs: {}, cart: {} };
  const r = ROOMS.find(x => x.id === o.room) || bad('room'); if (!isDay(o.checkin) || o.checkin < today() || o.checkin > day(today(), 365)) bad('checkin'); if (!whole(o.nights, 1, 30)) bad('nights'); if (!whole(o.guests, 1, TYPES[r.type].sleeps)) bad('guests');
  if (o.name.length < 2) bad('name'); if (!/^[+\d][\d\s()-]{6,}$/.test(o.phone)) bad('phone'); if (o.email && !/^\S+@\S+\.\S+$/.test(o.email)) bad('email'); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.eta)) o.eta = '';
  if (typeof o.decor !== 'string' || !own(DECOR, o.decor)) bad('decor'); for (const k in PACKS) if (b.packs?.[k] === true) o.packs[k] = true; for (const m of MENU) { const q = b.cart?.[m.id]; if (q) whole(q, 1, 20) ? o.cart[m.id] = q : bad('cart'); }
  if (o.slot) { const s = SLOTS.find(x => x.id === o.slot) || bad('slot'); if (s.taken) throw new Bad('slot', 409); } else o.valet = false; return o;
}

// ---- staff sign-in: one password, kept as a Cloudflare secret, and a signed cookie
const sign = async (c, s) => { const k = await crypto.subtle.importKey('raw', enc.encode(await get(c.db, 'key') + c.env.STAFF_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s))); };
const same = async (a, b) => { const [x, y] = await Promise.all([sha(a), sha(b)]); let d = 0; for (let i = 0; i < 64; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return !d; };
const isStaff = async c => { const m = /(?:^|;\s*)staff=(\d+)\.([0-9a-f]{64})/.exec(c.req.headers.get('cookie') || ''); return !!(m && c.env.STAFF_PASSWORD && +m[1] > Date.now() && await same(m[2], await sign(c, m[1]))); };
const staff = async c => { if (!await isStaff(c)) throw new Bad('login', 401); };
const cookie = (c, v, age) => ({ 'set-cookie': `staff=${v}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${age}${c.url.protocol === 'https:' ? '; Secure' : ''}` });

const show = (b, extra = {}) => { const { lines, slot, guests, eta, valet, decor, cart, packs } = JSON.parse(b.data); return { ref: b.ref, room: b.room, checkin: b.checkin, nights: b.nights, state: b.state, name: b.name, total: b.total, made: b.made, lines, slot, guests, eta, valet, decor, cart, packs, ...extra }; };
const byRef = (c, ref) => c.db.prepare('SELECT * FROM bookings WHERE ref = ?').bind(String(ref).toUpperCase()).first();
const digits = s => String(s).replace(/\D/g, '').slice(-9);
async function move(c, b, state) {
  if (!STATES[b.state]?.includes(state)) throw new Bad('state', 409);
  // The state is checked again inside the change, so two people pressing at once cannot both win.
  const q = [c.db.prepare('UPDATE bookings SET state = ? WHERE ref = ? AND state = ?').bind(state, b.ref, b.state)]; if (state !== 'in') q.push(c.db.prepare('DELETE FROM taken WHERE ref = ?1 AND date >= ?2 AND EXISTS (SELECT 1 FROM bookings WHERE ref = ?1 AND state = ?3)').bind(b.ref, state === 'out' ? today() : '', state));
  const [r] = await c.db.batch([...q, bump(c.db)]); if (!r.meta.changes) throw new Bad('state', 409); return json({ ok: true, state });
}

const routes = {
  // What every visitor may see: which nights are gone and which rooms are being looked at. Never names.
  'GET state': async c => {
    const v = await get(c.db, 'version'), have = c.url.searchParams.get('v'); if (have === v) return json({ v, same: true });
    const [t, h] = await c.db.batch([c.db.prepare('SELECT thing, date FROM taken WHERE date >= ?').bind(day(today(), -1)), c.db.prepare('SELECT visitor, room, at FROM holds WHERE at > ?').bind(Date.now() - HOLD_MS)]), me = c.req.headers.get('x-visitor');
    return json({ hotel: 'nelum-bay', v, ...await config(c.db), staff: await isStaff(c), taken: t.results.map(x => x.thing + '_' + x.date), holds: h.results.filter(x => x.visitor !== me).map(x => [x.room, x.at]) });
  },
  'POST hold': async (c, b) => {
    const who = c.req.headers.get('x-visitor') || ''; if (!/^[\w-]{12,40}$/.test(who)) throw new Bad('invalid'); await limit(c, 'hold', 120, 6e5);
    if (b.room === null) { const r = await c.db.prepare('DELETE FROM holds WHERE visitor = ?').bind(who).run(); if (r.meta.changes) await bump(c.db).run(); return json({ ok: true }); }
    if (!ROOMS.some(r => r.id === b.room)) throw new Bad('invalid'); const now = Date.now(), n = await c.db.prepare('SELECT COUNT(*) AS n FROM holds WHERE ip = ? AND visitor != ? AND at > ?').bind(c.ip, who, now - HOLD_MS).first('n'); if (n >= 4) return json({ ok: false });
    await c.db.batch([c.db.prepare('INSERT INTO holds VALUES (?1, ?2, ?3, ?4) ON CONFLICT (visitor) DO UPDATE SET room = ?2, at = ?3').bind(who, b.room, now, c.ip), bump(c.db)]); return json({ ok: true });
  },
  'POST bookings': async (c, b) => {
    if (!/^[\w-]{16,40}$/.test(b.request || '')) throw new Bad('invalid', 400, { field: 'request' }); const o = check(b);
    // The same request sent twice, after a lost connection, gives back the same booking.
    const again = () => c.db.prepare('SELECT * FROM bookings WHERE request = ?').bind(b.request).first(), old = await again(); if (old) return json(show(old, { token: old.token }));
    await limit(c, 'book', 12, 36e5); const conf = await config(c.db); if (conf.closed.includes(o.room)) throw new Bad('taken', 409); const p = price(o, conf.rates); if (b.total !== p.total) throw new Bad('price', 409, { total: p.total, rates: conf.rates });
    const row = { ref: 'NB' + rand(6), token: rand(32), room: o.room, checkin: o.checkin, nights: o.nights, state: 'booked', name: o.name, phone: o.phone, email: o.email, total: p.total, made: Date.now(), data: JSON.stringify({ lines: p.lines, slot: o.slot, guests: o.guests, eta: o.eta, valet: o.valet, decor: o.decor, light: o.light, linen: o.linen, cart: o.cart, packs: o.packs }) };
    const things = [String(o.room), ...o.slot ? ['P' + o.slot] : []], dates = JSON.stringify(span(o.checkin, o.nights));
    // All or nothing: if one night is gone, the whole booking is refused and nothing is kept.
    try { await c.db.batch([c.db.prepare('INSERT INTO bookings (ref, request, token, room, checkin, nights, state, name, phone, email, total, data, made) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(row.ref, b.request, row.token, row.room, row.checkin, row.nights, row.state, row.name, row.phone, row.email, row.total, row.data, row.made), ...things.map(t => c.db.prepare('INSERT INTO taken SELECT ?1, value, ?2 FROM json_each(?3)').bind(t, row.ref, dates)), c.db.prepare('DELETE FROM holds WHERE visitor = ?').bind(c.req.headers.get('x-visitor') || ''), bump(c.db)]); }
    catch (e) {
      if (!/UNIQUE|constraint/i.test(e.message)) throw e; const twin = await again(); if (twin) return json(show(twin, { token: twin.token }));
      const gone = await c.db.prepare('SELECT 1 AS x FROM taken WHERE thing = ? AND date >= ? AND date < ?').bind(String(o.room), o.checkin, day(o.checkin, o.nights)).first(); throw new Bad(gone ? 'taken' : o.slot ? 'slot' : 'busy', gone || o.slot ? 409 : 503);
    }
    return json(show(row, { token: row.token }), 201);
  },
  'POST find': async (c, b) => { await limit(c, 'find', 10, 9e5); const r = await byRef(c, b.ref); if (!r || digits(b.phone).length < 7 || digits(r.phone) !== digits(b.phone)) throw new Bad('missing', 404); return json(show(r, { token: r.token })); },
  'POST mine': async (c, b) => { const l = (Array.isArray(b.list) ? b.list : []).slice(0, 20), o = []; for (const [ref, token] of l) { const r = await byRef(c, ref); if (r && typeof token === 'string' && await same(r.token, token)) o.push(show(r, { token })); } return json({ list: o }); },
  'POST cancel': async (c, b) => { await limit(c, 'cancel', 20, 36e5); const r = await byRef(c, b.ref); if (!r || typeof b.token !== 'string' || !await same(r.token, b.token)) throw new Bad('missing', 404); if (r.checkin < today()) throw new Bad('late', 409); return move(c, r, 'cancelled'); },
  // ---- hotel desk
  'POST login': async (c, b) => { if (!c.env.STAFF_PASSWORD || c.env.STAFF_PASSWORD.length < 10) throw new Bad('nopassword', 503); await limit(c, 'login', 8, 9e5); if (typeof b.password !== 'string' || !await same(b.password, c.env.STAFF_PASSWORD)) throw new Bad('password', 401); const t = String(Date.now() + SESSION_S * 1000); return json({ ok: true }, 200, cookie(c, `${t}.${await sign(c, t)}`, SESSION_S)); },
  'POST logout': async c => json({ ok: true }, 200, cookie(c, '', 0)),
  'GET desk': async c => { await staff(c); const r = await c.db.prepare('SELECT * FROM bookings WHERE checkin >= ? ORDER BY checkin, room LIMIT 2000').bind(day(today(), -60)).all(); return json({ list: r.results.map(b => show(b, { phone: b.phone, email: b.email })) }); },
  'POST mark': async (c, b) => { await staff(c); const r = await byRef(c, b.ref); if (!r) throw new Bad('missing', 404); return move(c, r, b.state); },
  'POST config': async (c, b) => {
    await staff(c); const o = JSON.parse(await get(c.db, 'config')); if (b.rates) { o.rates = { ...o.rates }; for (const k in BASE) if (b.rates[k] !== undefined) { if (!whole(b.rates[k], 1, 1e8)) throw new Bad('invalid', 400, { field: 'rate-' + k }); o.rates[k] = b.rates[k]; } }
    if (typeof b.sample === 'boolean') o.sample = b.sample; if (Array.isArray(b.closed)) o.closed = [...new Set(b.closed)].filter(x => ROOMS.some(r => r.id === x)); await c.db.batch([c.db.prepare(`UPDATE settings SET value = ? WHERE id = 'config'`).bind(JSON.stringify(o)), bump(c.db)]); return json(await config(c.db));
  },
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url); if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      const run = routes[req.method + ' ' + url.pathname.slice(5)]; if (!run) return json({ error: 'missing' }, 404); let body = {};
      if (req.method === 'POST') { const o = req.headers.get('origin'); if (o && o !== url.origin) return json({ error: 'origin' }, 403); if (!/^application\/json/.test(req.headers.get('content-type') || '')) return json({ error: 'invalid' }, 415); const t = await req.text(); if (t.length > 16000) return json({ error: 'invalid' }, 413); try { body = JSON.parse(t); } catch { } if (!body || typeof body !== 'object') return json({ error: 'invalid' }, 400); }
      await setup(env.DB); const c = { req, env, url, db: env.DB }; c.ip = (await sha((req.headers.get('cf-connecting-ip') || 'local') + await get(env.DB, 'key'))).slice(0, 24); return await run(c, body);
    } catch (e) { if (e instanceof Bad) return json({ error: e.error, ...e.more }, e.status); console.error(e.stack || e); return json({ error: 'offline' }, 500); }
  },
  // Daily tidy-up. Contact details go 90 days after the stay; the figures stay for the accounts.
  async scheduled(_, env) { await setup(env.DB); const now = Date.now(); await env.DB.batch([env.DB.prepare('DELETE FROM hits WHERE until < ?').bind(now), env.DB.prepare('DELETE FROM holds WHERE at < ?').bind(now - HOLD_MS), env.DB.prepare(`UPDATE bookings SET name = 'Removed', phone = '', email = '' WHERE date(checkin, '+' || nights || ' days') < ? AND phone != ''`).bind(day(today(), -90))]); },
};
