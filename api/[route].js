// Vercel runs this for every /api/... address and hands it to the booking server.
import server from '../server/index.js';
import { open } from '../server/turso.js';
let db;
async function handle(req) {
  const e = process.env, at = e.TURSO_DATABASE_URL, say = (o, status) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  if (!at) return say({ error: 'nodatabase', fix: 'Connect a Turso database to this Vercel project, then redeploy.' }, 503);
  try { db ||= await open(at, e.TURSO_AUTH_TOKEN); } catch (x) { console.error(x); return say({ error: 'offline', fix: 'Check the database address and token.' }, 500); }
  const env = { DB: db, STAFF_PASSWORD: e.STAFF_PASSWORD }, h = new Headers(req.headers), u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/api/tidy') { await server.scheduled(null, env); return say({ ok: true }, 200); } // only removes what has already expired
  h.set('cf-connecting-ip', h.get('x-real-ip') || 'unknown'); if (h.get('x-forwarded-proto')) u.protocol = h.get('x-forwarded-proto').split(',')[0] + ':'; if (h.get('x-forwarded-host')) u.host = h.get('x-forwarded-host').split(',')[0];
  return server.fetch(new Request(u, { method: req.method, headers: h, body: req.method === 'POST' ? await req.text() : undefined }), env);
}
export const GET = handle, POST = handle;
