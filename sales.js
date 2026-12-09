const db = require('../lib/db');

module.exports = async (req, res) => {
  if (!db.auth(req)) return res.status(401).json({ error: 'Wrong PIN' });
  try {
    if (req.method === 'GET') return res.json((await db.read('sales.json', [])).data.slice(-200).reverse());
    if (req.method === 'POST') {
      const items = (req.body && req.body.items) || [];
      if (!items.length) return res.status(400).json({ error: 'Cart is empty' });
      let sale;
      // 1) check stock and take it off (prices come from the database, not the browser)
      await db.update('products.json', [], (list) => {
        const lines = items.map((it) => {
          const p = list.find((x) => x.id === it.id), q = Math.floor(Number(it.qty));
          if (!p || !(q >= 1) || p.stock < q) throw new Error('Not enough stock: ' + (p ? p.name : it.id));
          p.stock -= q;
          return { id: p.id, name: p.name, price: p.price, qty: q };
        });
        sale = { id: Date.now().toString(36), time: new Date().toISOString(), lines, total: +lines.reduce((s, l) => s + l.price * l.qty, 0).toFixed(2) };
        return { data: list };
      }, 'stock for sale');
      // 2) record the sale
      await db.update('sales.json', [], (list) => { list.push(sale); return { data: list }; }, 'sale ' + sale.id);
      return res.json(sale);
    }
    res.status(405).end();
  } catch (e) { res.status(400).json({ error: e.message }); }
};
