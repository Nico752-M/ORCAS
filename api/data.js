const { neon } = require('@neondatabase/serverless');
const { valido } = require('./_auth');

const sql = neon(process.env.DATABASE_URL);
const COLS = ['bolsas', 'movs', 'nads', 'asis', 'config'];
let listo;
// crea la tabla sola la primera vez
const init = () => listo || (listo = sql`create table if not exists docs(
  col text not null, id text not null, data jsonb not null, primary key (col, id))`);

module.exports = async (req, res) => {
  if (!valido(req)) return res.status(401).json({ error: 'sesion' });
  try {
    await init();
    if (req.method === 'GET') {
      const o = {}; COLS.forEach(c => o[c] = {});
      (await sql`select col, id, data from docs`).forEach(r => { if (o[r.col]) o[r.col][r.id] = r.data; });
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(o);
    }
    if (req.method === 'PUT') {
      const { col, id, data } = req.body || {};
      if (!COLS.includes(col) || typeof id !== 'string' || !id || id.length > 100) return res.status(400).json({ error: 'datos' });
      if (data === null) { await sql`delete from docs where col = ${col} and id = ${id}`; return res.status(200).json({ ok: true }); }
      if (typeof data !== 'object') return res.status(400).json({ error: 'datos' });
      await sql`insert into docs (col, id, data) values (${col}, ${id}, ${JSON.stringify(data)}::jsonb)
                on conflict (col, id) do update set data = excluded.data`;
      return res.status(200).json({ ok: true });
    }
    res.status(405).end();
  } catch (e) { listo = null; res.status(500).json({ error: 'bd' }); }
};