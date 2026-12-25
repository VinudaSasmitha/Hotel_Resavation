// Runs the Vercel version on this computer, with a database file in place of Turso.
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { GET } from '../api/[route].js';
const type = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png' };
http.createServer(async (q, s) => {
  const h = { ...q.headers, 'x-real-ip': q.headers['cf-connecting-ip'] || 'local' }, chunks = []; for await (const c of q) chunks.push(c);
  if (q.url.startsWith('/api/')) { const r = await GET(new Request('http://' + q.headers.host + q.url, { method: q.method, headers: h, body: q.method === 'POST' ? Buffer.concat(chunks) : undefined })); s.writeHead(r.status, Object.fromEntries(r.headers)); return s.end(await r.text()); }
  const p = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'); try { if (p.includes('..')) throw 0; const d = await readFile(new URL('../public' + p, import.meta.url)); s.writeHead(200, { 'content-type': type[p.split('.').pop()] || 'text/plain' }); s.end(d); } catch { s.writeHead(404); s.end(); }
}).listen(+process.env.PORT || 3000);
