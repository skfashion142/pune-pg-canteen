// Pune PG Canteen backend: customer website, kitchen, delivery, admin (with assistant).
// Staff sign-in by PIN (env STAFF_PIN). Live updates via Server-Sent Events. Data in data.json.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assistant = require('./assistant');

const PORT = process.env.PORT || 3000;
const PIN = process.env.STAFF_PIN || '1234';
const DATA = path.join(__dirname, 'data.json');
const PUB = path.join(__dirname, 'public');
const STATUS = ['new', 'cooking', 'ready', 'out', 'delivered'];
const PAGES = { '/': 'index.html', '/kitchen': 'kitchen.html', '/delivery': 'delivery.html', '/admin': 'admin.html' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4' };

const SEED_MENU = [
  { id: 1, name: 'Home-style thali', price: 90, desc: 'Dal, seasonal sabzi, roti, rice and salad', cat: 'Thali', available: true, veg: true },
  { id: 2, name: 'Paneer roll', price: 70, desc: 'Spiced paneer and green chutney in a flaky paratha', cat: 'Rolls', available: true, veg: true },
  { id: 3, name: 'Pav bhaji', price: 80, desc: 'Buttery bhaji with toasted pav', cat: 'Snacks', available: true, veg: true },
  { id: 4, name: 'Samosa (2)', price: 30, desc: 'Two potato samosas with tamarind chutney', cat: 'Snacks', available: true, veg: true },
  { id: 5, name: 'Masala chai', price: 15, desc: 'Ginger and cardamom chai in a clay cup', cat: 'Chai', available: true, veg: true }
];
const DEFAULT_SETTINGS = { shopOpen: true, upiId: '', upiName: 'Pune PG Canteen', upiEnabled: true, cashEnabled: true, deliveryFee: 0, minOrder: 0, busyMessage: '', whatsappNumber: '', androidAppUrl: '' };
const SETTING_TYPES = { shopOpen: 'bool', upiEnabled: 'bool', cashEnabled: 'bool', upiId: 'string', upiName: 'string', busyMessage: 'string', deliveryFee: 'number', minOrder: 'number', whatsappNumber: 'string', androidAppUrl: 'string' };

let state = fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, 'utf8')) : {};
state = Object.assign({ seq: 0, orders: [], menu: SEED_MENU, menuSeq: 5, points: {}, settings: { ...DEFAULT_SETTINGS }, requests: [], reqSeq: 0, support: [], supportSeq: 0 }, state);
state.settings = Object.assign({ ...DEFAULT_SETTINGS }, state.settings);
const save = () => fs.writeFileSync(DATA, JSON.stringify(state, null, 2));
const tokens = new Set();
const clients = new Map();

const sendTo = (res, data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
const push = () => clients.forEach((c, res) => {
  if (c.staff) sendTo(res, { orders: state.orders });
  else if (c.orderId) sendTo(res, { orders: state.orders.filter((o) => o.id === c.orderId) });
});
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const readBody = (req) => new Promise((ok, bad) => {
  let d = '';
  req.on('data', (c) => { d += c; if (d.length > 1e5) req.destroy(); });
  req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch (e) { bad(e); } });
});
const staffOk = (req, url) => {
  const h = req.headers.authorization || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : url.searchParams.get('token') || '';
  return tokens.has(t);
};
const publicSettings = () => {
  const s = state.settings;
  return { shopOpen: s.shopOpen, upiId: s.upiId, upiName: s.upiName, upiEnabled: s.upiEnabled && !!s.upiId, cashEnabled: s.cashEnabled, deliveryFee: s.deliveryFee, minOrder: s.minOrder, busyMessage: s.busyMessage, whatsappNumber: s.whatsappNumber, androidAppUrl: s.androidAppUrl };
};

function coerce(key, value) {
  const t = SETTING_TYPES[key];
  if (!t) return { error: 'Unknown setting: ' + key };
  if (t === 'bool') return { value: value === true || value === 'true' || value === 'on' || value === 1 };
  if (t === 'number') { const n = Number(value); return n >= 0 && !isNaN(n) ? { value: n } : { error: key + ' must be 0 or more' }; }
  return { value: String(value || '').trim().slice(0, 120) };
}

function validOrder(b) {
  const a = b.address || {};
  if (!state.settings.shopOpen) return 'We are closed right now. Please order again later.';
  if (!Array.isArray(b.items) || !b.items.length) return 'Your cart is empty';
  if (!['place', 'room', 'pin', 'city', 'state', 'phone'].every((k) => String(a[k] || '').trim())) return 'Please complete the delivery address';
  if (!/^\d{6}$/.test(a.pin)) return 'PIN code must be 6 digits';
  if (!/^\d{10}$/.test(a.phone)) return 'Phone number must be 10 digits';
  return null;
}

// Actions used by the admin assistant (and reusable by any staff tool)
function runAction(action, args) {
  const find = (name) => state.menu.find((d) => d.name.toLowerCase() === String(name || '').toLowerCase()) || state.menu.find((d) => d.name.toLowerCase().includes(String(name || '').toLowerCase()) && name);
  const done = (msg) => { save(); push(); return msg; };
  switch (action) {
    case 'set_price': {
      const d = find(args.name);
      if (!d) return `I could not find a dish called "${args.name}".`;
      if (!(args.price > 0)) return 'Price must be more than 0.';
      d.price = Number(args.price);
      return done(`${d.name} price is now ₹${d.price}.`);
    }
    case 'set_availability': {
      const d = find(args.name);
      if (!d) return `I could not find a dish called "${args.name}".`;
      d.available = !!args.available;
      return done(`${d.name} is now ${d.available ? 'visible to customers' : 'hidden from customers'}.`);
    }
    case 'add_dish': {
      if (!args.name || !(args.price > 0)) return 'I need a dish name and a price above 0.';
      state.menu.push({ id: ++state.menuSeq, name: String(args.name), price: Number(args.price), desc: '', cat: args.category || 'Menu', available: true, veg: args.veg !== false });
      return done(`Added ${args.name} at ₹${args.price}.`);
    }
    case 'set_setting': {
      const c = coerce(args.key, args.value);
      if (c.error) return c.error;
      state.settings[args.key] = c.value;
      return done(`Setting updated: ${args.key} = ${c.value === '' ? '(empty)' : c.value}.`);
    }
    case 'set_order_status': {
      const o = state.orders.find((x) => x.id === Number(args.id));
      if (!o) return `Order #${args.id} not found.`;
      if (!STATUS.includes(args.status)) return 'That status is not valid.';
      o.status = args.status; o.history.push({ status: o.status, at: Date.now() });
      return done(`Order #${o.id} is now ${args.status}.`);
    }
    case 'mark_paid': {
      const o = state.orders.find((x) => x.id === Number(args.id));
      if (!o) return `Order #${args.id} not found.`;
      o.paid = true;
      return done(`Order #${o.id} marked as paid.`);
    }
    case 'get_stats': {
      const today = new Date().toDateString();
      const t = state.orders.filter((o) => new Date(o.createdAt).toDateString() === today);
      const sales = t.filter((o) => o.status === 'delivered').reduce((s, o) => s + o.total, 0);
      return `Today: ${t.length} orders, ${t.filter((o) => o.status !== 'delivered').length} still active, sales ₹${sales}.`;
    }
    case 'log_request': {
      state.requests.unshift({ id: ++state.reqSeq, text: String(args.text || ''), at: Date.now(), done: false });
      return done('I could not do that directly, so I saved it to your Requests list for the team.');
    }
    case 'reply_support': {
      const t = state.support.find((x) => x.id === Number(args.id));
      if (!t) return `Support ticket #${args.id} not found.`;
      if (!String(args.text || '').trim()) return 'The reply text is empty.';
      t.messages.push({ from: 'team', text: String(args.text).slice(0, 500), at: Date.now() }); t.status = 'answered';
      return done(`Replied to support ticket #${t.id}.`);
    }
    case 'add_dish_bulk': return 'Send one dish at a time, for example: add dish Cold coffee price 60.';
    case 'answer': {
      if (args.text !== 'help') return String(args.text || '');
      return 'I can help you with Pune PG Canteen: change dish prices or hide and show dishes, add dishes, open or close the shop, set the UPI ID, delivery fee, minimum order and customer message, update order status, mark UPI orders paid, and show today\'s sales. Tell me in plain English. Anything I cannot do goes to Requests for the team.';
    }
    default:
      return 'I did not understand that.';
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const m = req.method;

  if (p === '/api/login' && m === 'POST') {
    const b = await readBody(req).catch(() => ({}));
    if (String(b.pin) !== PIN) return json(res, 401, { error: 'Incorrect PIN' });
    const t = crypto.randomBytes(24).toString('hex');
    tokens.add(t);
    return json(res, 200, { token: t });
  }

  if (p === '/api/settings' && m === 'GET') return json(res, 200, publicSettings());
  if (p === '/api/menu' && m === 'GET') return json(res, 200, state.menu.filter((d) => d.available));

  if (p === '/api/admin/settings' && m === 'GET') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    return json(res, 200, state.settings);
  }
  if (p === '/api/admin/settings' && m === 'PATCH') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const b = await readBody(req).catch(() => ({}));
    for (const k of Object.keys(b)) {
      const c = coerce(k, b[k]);
      if (c.error) return json(res, 400, { error: c.error });
      state.settings[k] = c.value;
    }
    save(); push();
    return json(res, 200, state.settings);
  }

  if (p === '/api/admin/menu' && m === 'GET') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    return json(res, 200, state.menu);
  }
  if (p === '/api/admin/menu' && m === 'POST') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const b = await readBody(req).catch(() => ({}));
    const price = Number(b.price);
    if (!String(b.name || '').trim() || !(price > 0)) return json(res, 400, { error: 'Enter a valid name and price' });
    const item = { id: ++state.menuSeq, name: String(b.name).trim(), price, desc: String(b.desc || ''), cat: String(b.cat || 'Menu'), available: true, veg: b.veg !== false };
    state.menu.push(item); save();
    return json(res, 201, item);
  }
  const mm = p.match(/^\/api\/admin\/menu\/(\d+)$/);
  if (mm && m === 'PATCH') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const item = state.menu.find((d) => d.id === Number(mm[1]));
    if (!item) return json(res, 404, { error: 'Dish not found' });
    const b = await readBody(req).catch(() => ({}));
    if (b.price !== undefined) { if (!(Number(b.price) > 0)) return json(res, 400, { error: 'Invalid price' }); item.price = Number(b.price); }
    if (b.available !== undefined) item.available = !!b.available;
    if (b.name !== undefined) item.name = String(b.name).trim() || item.name;
    save(); push();
    return json(res, 200, item);
  }

  if (p === '/api/admin/requests' && m === 'GET') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    return json(res, 200, state.requests);
  }
  const rq = p.match(/^\/api\/admin\/requests\/(\d+)$/);
  if (rq && m === 'PATCH') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const r = state.requests.find((x) => x.id === Number(rq[1]));
    if (!r) return json(res, 404, { error: 'Request not found' });
    r.done = true; save();
    return json(res, 200, r);
  }

  if (p === '/api/assistant' && m === 'POST') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const b = await readBody(req).catch(() => ({}));
    const msg = String(b.message || '').trim().slice(0, 500);
    if (!msg) return json(res, 400, { error: 'Type a message first' });
    try {
      const out = await assistant(msg, { run: runAction });
      return json(res, 200, out);
    } catch (e) {
      return json(res, 500, { error: 'Something went wrong. Please try again.' });
    }
  }

  if (p === '/api/events' && m === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const staff = staffOk(req, url);
    const orderId = Number(url.searchParams.get('order')) || null;
    clients.set(res, { staff, orderId });
    sendTo(res, { orders: staff ? state.orders : state.orders.filter((o) => o.id === orderId) });
    req.on('close', () => clients.delete(res));
    return;
  }

  if (p === '/api/orders' && m === 'GET') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    return json(res, 200, state.orders);
  }

  if (p === '/api/orders' && m === 'POST') {
    const b = await readBody(req).catch(() => null);
    if (!b) return json(res, 400, { error: 'Bad request' });
    const err = validOrder(b);
    if (err) return json(res, 400, { error: err });
    const pay = b.pay === 'upi' ? 'UPI' : 'Cash';
    const s = state.settings;
    if (pay === 'UPI' && !publicSettings().upiEnabled) return json(res, 400, { error: 'UPI is not available right now' });
    if (pay === 'Cash' && !s.cashEnabled) return json(res, 400, { error: 'Cash on delivery is not available right now' });
    const items = b.items
      .map((i) => { const d = state.menu.find((x) => x.id === Number(i.id) && x.available); return d && i.qty > 0 ? { name: d.name, price: d.price, qty: Math.min(Number(i.qty), 20) } : null; })
      .filter(Boolean);
    if (!items.length) return json(res, 400, { error: 'Selected dishes are not available' });
    const subtotal = items.reduce((t, i) => t + i.price * i.qty, 0);
    if (subtotal < s.minOrder) return json(res, 400, { error: `Minimum order is ₹${s.minOrder}` });
    const order = {
      id: ++state.seq, createdAt: Date.now(), items, subtotal, fee: s.deliveryFee, total: subtotal + s.deliveryFee,
      address: b.address, pay, paid: pay === 'Cash' ? false : false,
      note: String(b.note || '').slice(0, 200), phone: b.address.phone, rating: null,
      status: 'new', history: [{ status: 'new', at: Date.now() }]
    };
    state.orders.unshift(order);
    state.points[order.phone] = (state.points[order.phone] || 0) + Math.floor(order.total / 10);
    save(); push();
    return json(res, 201, order);
  }

  const om = p.match(/^\/api\/orders\/(\d+)$/);
  if (om && m === 'PATCH') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const b = await readBody(req).catch(() => ({}));
    const order = state.orders.find((o) => o.id === Number(om[1]));
    if (!order) return json(res, 404, { error: 'Order not found' });
    if (b.status !== undefined) {
      if (!STATUS.includes(b.status)) return json(res, 400, { error: 'Invalid status' });
      order.status = b.status; order.history.push({ status: b.status, at: Date.now() });
    }
    if (b.paid !== undefined) order.paid = !!b.paid;
    save(); push();
    return json(res, 200, order);
  }

  if (p === '/api/status' && m === 'GET') {
    const active = state.orders.filter((o) => o.status === 'new' || o.status === 'cooking');
    const busy = active.reduce((s, o) => s + o.items.reduce((t, i) => t + i.qty, 0), 0);
    return json(res, 200, { queue: active.length, eta: 10 + busy * 2, shopOpen: state.settings.shopOpen, busyMessage: state.settings.busyMessage });
  }
  if (p === '/api/points' && m === 'GET') return json(res, 200, { points: (state.points || {})[url.searchParams.get('phone') || ''] || 0 });

  const rm = p.match(/^\/api\/orders\/(\d+)\/rate$/);
  if (rm && m === 'POST') {
    const b = await readBody(req).catch(() => ({}));
    const order = state.orders.find((o) => o.id === Number(rm[1]));
    if (!order || order.phone !== String(b.phone)) return json(res, 404, { error: 'Order not found' });
    if (order.status !== 'delivered') return json(res, 400, { error: 'You can rate after delivery' });
    const stars = Number(b.stars);
    if (!(stars >= 1 && stars <= 5)) return json(res, 400, { error: 'Rating must be between 1 and 5' });
    order.rating = stars; save(); push();
    return json(res, 200, order);
  }

  if (p === '/api/export.csv' && m === 'GET') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const esc = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const rows = [['id', 'date', 'room', 'place', 'items', 'subtotal', 'delivery_fee', 'total', 'payment', 'paid', 'status', 'rating']].concat(
      state.orders.map((o) => [o.id, new Date(o.createdAt).toISOString(), o.address.room, o.address.place,
        o.items.map((i) => i.name + ' x' + i.qty).join('; '), o.subtotal ?? o.total, o.fee || 0, o.total, o.pay, o.paid ? 'yes' : 'no', o.status, o.rating || ''])
    );
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="orders.csv"' });
    return res.end(rows.map((r) => r.map(esc).join(',')).join('\n'));
  }

  if (p === '/api/support' && m === 'POST') {
    const b = await readBody(req).catch(() => ({}));
    const phone = String(b.phone || '').trim();
    const text = String(b.message || '').trim().slice(0, 500);
    if (!/^\d{10}$/.test(phone)) return json(res, 400, { error: 'Phone number must be 10 digits' });
    if (!text) return json(res, 400, { error: 'Please write your message' });
    const t = { id: ++state.supportSeq, phone, name: String(b.name || '').trim().slice(0, 60), createdAt: Date.now(), status: 'open',
      messages: [{ from: 'customer', text, at: Date.now() }] };
    state.support.unshift(t); save();
    return json(res, 201, t);
  }
  const sm = p.match(/^\/api\/support\/(\d+)$/);
  if (sm && m === 'GET') {
    const t = state.support.find((x) => x.id === Number(sm[1]));
    if (!t || t.phone !== url.searchParams.get('phone')) return json(res, 404, { error: 'Ticket not found' });
    return json(res, 200, t);
  }
  if (sm && m === 'POST') {
    const b = await readBody(req).catch(() => ({}));
    const t = state.support.find((x) => x.id === Number(sm[1]));
    if (!t || t.phone !== String(b.phone)) return json(res, 404, { error: 'Ticket not found' });
    const text = String(b.message || '').trim().slice(0, 500);
    if (!text) return json(res, 400, { error: 'Please write your message' });
    t.messages.push({ from: 'customer', text, at: Date.now() }); t.status = 'open'; save();
    return json(res, 200, t);
  }
  if (p === '/api/admin/support' && m === 'GET') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    return json(res, 200, state.support);
  }
  const asr = p.match(/^\/api\/admin\/support\/(\d+)\/reply$/);
  if (asr && m === 'POST') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const b = await readBody(req).catch(() => ({}));
    const t = state.support.find((x) => x.id === Number(asr[1]));
    if (!t) return json(res, 404, { error: 'Ticket not found' });
    const text = String(b.text || '').trim().slice(0, 500);
    if (!text) return json(res, 400, { error: 'Type a reply first' });
    t.messages.push({ from: 'team', text, at: Date.now() }); t.status = 'answered'; save();
    return json(res, 200, t);
  }
  const asc = p.match(/^\/api\/admin\/support\/(\d+)$/);
  if (asc && m === 'PATCH') {
    if (!staffOk(req, url)) return json(res, 401, { error: 'Please sign in' });
    const b = await readBody(req).catch(() => ({}));
    const t = state.support.find((x) => x.id === Number(asc[1]));
    if (!t) return json(res, 404, { error: 'Ticket not found' });
    t.status = b.status === 'closed' ? 'closed' : 'open'; save();
    return json(res, 200, t);
  }

  const file = PAGES[p] || p.replace(/^\/+/, '');
  const full = path.normalize(path.join(PUB, file));
  if (!full.startsWith(PUB)) return json(res, 403, { error: 'Forbidden' });
  fs.readFile(full, (e, data) => {
    if (e) return json(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`Pune PG Canteen is running at http://localhost:${PORT}`));
