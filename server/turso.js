// Lets the booking server use a Turso (SQLite) database through the same calls as Cloudflare D1.
const shape = r => ({ results: r.rows.map(x => Object.fromEntries(r.columns.map((c, i) => [c, x[i]]))), meta: { changes: r.rowsAffected } });
export async function open(url, authToken) {
  const { createClient } = url.startsWith('file:') ? await import('@libsql/client') : await import('@libsql/client/web'), db = createClient({ url, authToken });
  const go = async f => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 7 || !/BUSY|locked/i.test(e.code + e.message)) throw e; await new Promise(ok => setTimeout(ok, 20 + Math.random() * 60 * (i + 1))); } }; // another booking is being written: wait a moment
  const prepare = (sql, args = []) => { const all = async () => shape(await go(() => db.execute({ sql, args }))); return { sql, args, bind: (...a) => prepare(sql, a), all, run: all, first: async k => { const r = (await all()).results[0]; return r ? k ? r[k] : r : null; } }; };
  return { prepare, batch: async l => (await go(() => db.batch(l.map(({ sql, args }) => ({ sql, args })), 'write'))).map(shape) };
}
