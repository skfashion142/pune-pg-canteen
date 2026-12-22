// Offer suggestion: Gemini -> Claude -> Groq -> offline rule. Discount server par clamp hota hai.
const E = process.env;
const post = async (url, headers, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};
const PROVIDERS = [
  ['Gemini', E.GEMINI_API_KEY, async (q) => (await post(`https://generativelanguage.googleapis.com/v1beta/models/${E.GEMINI_MODEL || 'gemini-flash-latest'}:generateContent`, { 'x-goog-api-key': E.GEMINI_API_KEY }, { contents: [{ parts: [{ text: q }] }] })).candidates[0].content.parts[0].text],
  ['Claude', E.ANTHROPIC_API_KEY, async (q) => (await post('https://api.anthropic.com/v1/messages', { 'x-api-key': E.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, { model: E.ASSISTANT_MODEL || 'claude-haiku-5-5', max_tokens: 1000, messages: [{ role: 'user', content: q }] })).content.find((c) => c.type === 'text').text],
  ['Groq', E.GROQ_API_KEY, async (q) => (await post('https://api.groq.com/openai/v1/chat/completions', { Authorization: 'Bearer ' + E.GROQ_API_KEY }, { model: E.GROQ_MODEL || 'openai/gpt-oss-120b', messages: [{ role: 'user', content: q }] })).choices[0].message.content]
];
const clean = (o, max) => ({
  title: String(o.title || 'Aaj ka offer').slice(0, 60),
  pct: Math.max(0, Math.min(Math.floor(Number(o.pct) || 0), max)),
  min: Math.max(0, Math.floor(Number(o.min) || 0)),
  days: Math.max(1, Math.min(Math.floor(Number(o.days) || 1), 30))
});
async function suggest(menu, sales, max) {
  const q = `Indian PG canteen. Menu (rupees): ${JSON.stringify(menu.map((d) => [d.name, d.price]))}. Last 7 days sold: ${JSON.stringify(sales)}. Suggest one offer, discount at most ${max}%. Reply only JSON: {"title":"Hinglish, max 8 words","pct":number,"min":minimum order rupees,"days":number}`;
  for (const [name, key, call] of PROVIDERS) {
    if (!key) continue;
    try { return { ...clean(JSON.parse((await call(q)).match(/\{[\s\S]*\}/)[0]), max), by: name }; }
    catch (e) { console.log('AI fail:', name, e.message); }
  }
  return { ...clean({ title: 'Bade order par bachat', pct: Math.min(5, max), min: 150, days: 3 }, max), by: 'Offline rule' };
}
async function ask(q) {
  for (const [name, key, call] of PROVIDERS) {
    if (!key) continue;
    try { const text = String(await call(q)).trim(); if (text) return { text, by: name }; }
    catch (e) { console.log('AI fail:', name, e.message); }
  }
  return null;
}
module.exports = { suggest, clean, ask };
