const db = require('../lib/db');

module.exports = async (req, res) => {
  if (!db.auth(req)) return res.status(401).json({ error: 'Wrong PIN' });
  try {
    if (req.method === 'GET') return res.json((await db.read('products.json', [])).data);
    if (req.method === 'POST') {
      const b = req.body || {};
      const name = String(b.name || '').trim().slice(0, 60);
      const price = Number(b.price), stock = Math.floor(Number(b.stock));
      if (!name || !(price >= 0) || !(stock >= 0)) return res.status(400).json({ error: 'Enter a name, a price and a stock number' });
      const p = { id: b.id || Date.now().toString(36), name, price, stock };
      await db.update('products.json', [], (list) => {
        const i = list.findIndex((x) => x.id === p.id);
        i < 0 ? list.push(p) : (list[i] = p);
        return { data: list };
      }, 'product: ' + name);
      return res.json(p);
    }
    if (req.method === 'DELETE') {
      const id = req.query.id;
      await db.update('products.json', [], (list) => ({ data: list.filter((x) => x.id !== id) }), 'delete product ' + id);
      return res.json({ ok: true });
    }
    res.status(405).end();
  } catch (e) { res.status(500).json({ error: e.message }); }
};
