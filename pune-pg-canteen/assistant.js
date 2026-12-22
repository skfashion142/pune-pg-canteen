// Admin assistant. Uses Claude when ANTHROPIC_API_KEY is set; otherwise a built-in command parser.
// Every action is executed by server.js (runAction), so the same rules and checks always apply.
const MODEL = process.env.ASSISTANT_MODEL || 'claude-haiku-5-5';
const KEY = process.env.ANTHROPIC_API_KEY || '';
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
// Keyless fallback (third-party free service). Off by default; set AI_KEYLESS=1 to turn on.
const KEYLESS = process.env.AI_KEYLESS === '1';
const TIMEOUT = 8000;

const SYSTEM = `You are the built-in admin assistant for Pune PG Canteen.
Business: Pune PG Canteen delivers fresh food to residents' rooms in PG and hostel buildings in Pune.
The system has four screens:
- Customer website (/): menu with veg filter, cart, delivery details (GPS or manual), order notes, UPI or cash payment, live order tracking, reorder, ratings and canteen points.
- Kitchen (/kitchen, staff PIN): open orders oldest first, production list per dish, age timer, Start cooking and Mark ready.
- Delivery (/delivery, staff PIN): runs grouped by hostel block, cash to collect, Picked up, Delivered, mark UPI paid, tap to call.
- Admin (/admin, staff PIN): stats, top dishes, payments, all orders with status, CSV export, store settings (shop open or closed, payment methods, UPI ID, delivery fee, minimum order, customer message), menu management, and this assistant with Requests.
If the manager asks how something works, or asks what the app can do, use the action "answer" with a short, clear reply in English.
Convert the manager's request into ONE JSON object and nothing else.
Allowed actions:
- set_price {name, price}
- set_availability {name, available}   (available false hides a dish from customers)
- add_dish {name, price, category, veg}
- set_setting {key, value}   keys: shopOpen (bool), upiId (string), upiName (string), upiEnabled (bool), cashEnabled (bool), deliveryFee (number), minOrder (number), busyMessage (string)
- set_order_status {id, status}   status: new, cooking, ready, out, delivered
- mark_paid {id}
- get_stats {}
- log_request {text}   use this when the request is not one of the actions above, so it is saved for the team.
- reply_support {id, text}   reply to a customer support ticket by its number.
- answer {text}   a short helpful reply in English about the app or the business (no data change).
Reply format: {"action":"<name>","args":{...}}`;

function parse(msg) {
  const m = msg.trim();
  let x;
  if ((x = m.match(/(?:reply|answer)\s+(?:to\s+)?(?:support\s+)?ticket\s*#?(\d+)\s*(?:saying|with|that|:)?\s*(.+)/i))) return { action: 'reply_support', args: { id: Number(x[1]), text: x[2].trim() } };
  if (/^(help|commands|what can you do|features|kya kar sakte|kya kar sakte ho)/i.test(m)) return { action: 'answer', args: { text: 'help' } };
  if ((x = m.match(/(?:sales|revenue|stats|report|kitne orders|how many orders|today)/i))) return { action: 'get_stats', args: {} };
  if ((x = m.match(/(?:set|change|update)?\s*(?:the\s+)?(?:price|daam)\s+(?:of|for|ka|ki)?\s*(.+?)\s+(?:to|=|ko|kar do|karo)?\s*₹?\s*(\d+)/i)))
    return { action: 'set_price', args: { name: x[1].trim(), price: Number(x[2]) } };
  if ((x = m.match(/(?:add|naya)\s+dish\s+(.+?)\s+(?:price|daam)\s*₹?(\d+)(?:\s+(?:category|cat)\s+(\w+))?/i)))
    return { action: 'add_dish', args: { name: x[1].trim(), price: Number(x[2]), category: x[3] || 'Menu', veg: !/non.?veg/i.test(m) } };
  if ((x = m.match(/(?:order)\s*#?(\d+)\s*(?:is\s*)?(?:to|ko|as)?\s*(new|cooking|ready|out|delivered)\b/i)))
    return { action: 'set_order_status', args: { id: Number(x[1]), status: x[2].toLowerCase() } };
  if ((x = m.match(/(?:order)\s*#?(\d+).*paid/i))) return { action: 'mark_paid', args: { id: Number(x[1]) } };
  if ((x = m.match(/upi\s*(?:id)?\s*(?:set|is|=|:|to)?\s*([\w.\-]+@[\w.\-]+)/i))) return { action: 'set_setting', args: { key: 'upiId', value: x[1] } };
  if (/upi/i.test(m) && /(off|disable|band)/i.test(m)) return { action: 'set_setting', args: { key: 'upiEnabled', value: false } };
  if (/upi/i.test(m) && /(on|enable|chalu|start)/i.test(m)) return { action: 'set_setting', args: { key: 'upiEnabled', value: true } };
  if ((x = m.match(/(?:delivery)\s*(?:fee|charge)\s*(?:to|=|is|set)?\s*₹?(\d+)/i))) return { action: 'set_setting', args: { key: 'deliveryFee', value: Number(x[1]) } };
  if ((x = m.match(/(?:minimum|min)\s*order\s*(?:to|=|is|set)?\s*₹?(\d+)/i))) return { action: 'set_setting', args: { key: 'minOrder', value: Number(x[1]) } };
  if ((x = m.match(/(?:busy message|banner)\s*(?:to|=|:)?\s*(.+)/i))) return { action: 'set_setting', args: { key: 'busyMessage', value: x[1].trim() } };
  if (/(shop|dukaan|canteen|ordering)/i.test(m) && /(open|khol|start)/i.test(m)) return { action: 'set_setting', args: { key: 'shopOpen', value: true } };
  if (/(shop|dukaan|canteen|ordering)/i.test(m) && /(close|band|stop)/i.test(m)) return { action: 'set_setting', args: { key: 'shopOpen', value: false } };
  if ((x = m.match(/^(?:hide|band|disable|sold out|remove)\s+(?:the\s+)?(.+)$/i))) return { action: 'set_availability', args: { name: x[1].trim(), available: false } };
  if ((x = m.match(/^(?:show|enable|available|wapas|unhide|restore)\s+(?:the\s+)?(.+)$/i))) return { action: 'set_availability', args: { name: x[1].trim(), available: true } };
  return { action: 'log_request', args: { text: m } };
}

const signal = () => AbortSignal.timeout(TIMEOUT);
function asPlan(text) {
  const obj = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  if (!obj.action) throw new Error('No action');
  return obj;
}

async function claude(msg) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal: signal(),
    headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 300, system: SYSTEM, messages: [{ role: 'user', content: msg }] })
  });
  if (!r.ok) throw new Error('claude ' + r.status);
  const j = await r.json();
  return asPlan((j.content || []).map((c) => c.text || '').join(''));
}

// Google Gemini free tier: free API key from Google AI Studio, no card needed
async function gemini(msg) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
  const r = await fetch(url, {
    method: 'POST', signal: signal(), headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ system_instruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: msg }] }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 300 } })
  });
  if (!r.ok) throw new Error('gemini ' + r.status);
  const j = await r.json();
  return asPlan((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join(''));
}

// Keyless: free public text service (no account). Third-party, may be slow or unavailable.
async function keyless(msg) {
  const r = await fetch('https://text.pollinations.ai/', {
    method: 'POST', signal: signal(), headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: msg }], jsonMode: true })
  });
  if (!r.ok) throw new Error('keyless ' + r.status);
  return asPlan(await r.text());
}

// api.run(action, args) -> reply text (server.js does the actual change)
module.exports = async function assistant(message, api) {
  let plan;
  let source = 'rules';
  const providers = [];
  if (KEY) providers.push(['claude', () => claude(message)]);
  if (GEMINI_KEY) providers.push(['gemini', () => gemini(message)]);
  if (KEYLESS) providers.push(['keyless', () => keyless(message)]);
  for (const [name, run] of providers) {
    try { plan = await run(); source = name; break; } catch (e) { plan = null; }
  }
  if (!plan) plan = parse(message);
  const reply = await api.run(plan.action, plan.args || {});
  return { reply, action: plan.action, source };
};
