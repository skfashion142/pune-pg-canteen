// Shared helpers for all pages
const TOKEN_KEY = 'canteen_token';
const token = () => localStorage.getItem(TOKEN_KEY) || '';

const api = (path, opts = {}) => {
  // Staff pages wait on the sign-in screen until a token exists, so no staff calls go out before that
  if (document.body && document.body.dataset.staff && !token() && path !== '/api/login') return new Promise(() => {});
  const headers = { 'Content-Type': 'application/json' };
  if (token()) headers.Authorization = 'Bearer ' + token();
  return fetch(path, { headers, ...opts }).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && token()) { localStorage.removeItem(TOKEN_KEY); location.reload(); }
    if (!r.ok) throw new Error(j.error || 'Something went wrong');
    return j;
  });
};
// extra: '?order=ID' for a customer (only that order), otherwise staff token gives all orders
const live = (cb, extra) => {
  const q = extra || (token() ? '?token=' + token() : '');
  const es = new EventSource('/api/events' + q);
  es.onmessage = (e) => cb(JSON.parse(e.data).orders);
  return es;
};
const money = (n) => '₹' + n;
const clock = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
const LABEL = { new: 'New', cooking: 'Cooking', ready: 'Ready', out: 'Out for delivery', delivered: 'Delivered' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Staff pages: show a PIN screen until logged in
if (document.body && document.body.dataset.staff && !token()) {
  document.addEventListener('DOMContentLoaded', () => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;background:#0a0a0a;display:flex;align-items:center;justify-content:center;z-index:99;padding:20px';
    wrap.innerHTML = `<div class="card" style="width:min(340px,100%)">
      <h2 style="margin-top:0">Staff sign in</h2>
      <label>Staff PIN<input id="pin" type="password" inputmode="numeric" maxlength="8" autofocus></label>
      <button id="go" style="width:100%;margin-top:12px">Sign in</button>
      <p class="mute" id="pinErr" style="color:#e4572e"></p></div>`;
    document.body.appendChild(wrap);
    const submit = async () => {
      try {
        const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: document.getElementById('pin').value }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        localStorage.setItem(TOKEN_KEY, j.token);
        location.reload();
      } catch (e) { document.getElementById('pinErr').textContent = e.message || 'Sign in failed'; }
    };
    document.getElementById('go').onclick = submit;
    document.getElementById('pin').onkeydown = (e) => { if (e.key === 'Enter') submit(); };
  });
}

// WhatsApp link (numbers need a country code, e.g. 91 for India)
const waUrl = (num, text) => 'https://wa.me/' + String(num).replace(/\D/g, '') + '?text=' + encodeURIComponent(text);

// AI assistant on every staff screen: type or speak
function injectAssistant() {
  if (document.getElementById('aiFab')) return;
  const q = (id) => document.getElementById(id);
  const fab = document.createElement('button');
  fab.id = 'aiFab'; fab.textContent = 'AI'; fab.setAttribute('aria-label', 'Open assistant');
  fab.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:60;width:56px;height:56px;border-radius:999px;padding:0;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.45)';
  const panel = document.createElement('div');
  panel.id = 'aiPanel';
  panel.style.cssText = 'position:fixed;right:18px;bottom:86px;width:min(370px,calc(100vw - 36px));height:min(460px,60vh);display:none;flex-direction:column;background:#141311;border:1px solid #2b2723;border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.5);z-index:60;overflow:hidden';
  panel.innerHTML = '<div style="padding:12px 14px;border-bottom:1px solid #2b2723;display:flex;justify-content:space-between;align-items:center"><b>Assistant</b><span class="mute" style="font-size:12px">Type or speak</span></div>' +
    '<div id="aiLog" style="flex:1;overflow:auto;padding:12px;display:grid;gap:8px;font-size:14px"><div class="mute">Try: "hide samosa", "sales today", "add product cold coffee price 60", "reply to ticket 3 saying on the way".</div></div>' +
    '<div style="display:flex;gap:6px;padding:10px;border-top:1px solid #2b2723"><input id="aiIn" placeholder="Type a request" style="flex:1"><button id="aiMic" class="ghost" title="Speak" style="min-width:44px">Mic</button><button id="aiGo">Send</button></div>';
  document.body.append(fab, panel);
  const bubble = (who, text) => {
    q('aiLog').insertAdjacentHTML('beforeend', `<div style="padding:8px 10px;border-radius:10px;background:${who === 'you' ? '#1b1917' : 'transparent'};border:1px solid ${who === 'you' ? '#e5a93c55' : '#2b2723'}"><div class="mute" style="font-size:11px;text-transform:uppercase;letter-spacing:.06em">${who === 'you' ? 'You' : 'Assistant'}</div>${esc(text)}</div>`);
    q('aiLog').scrollTop = 1e6;
  };
  const send = async () => {
    const msg = q('aiIn').value.trim(); if (!msg) return;
    bubble('you', msg); q('aiIn').value = '';
    try { const r = await api('/api/assistant', { method: 'POST', body: JSON.stringify({ message: msg }) }); bubble('bot', r.reply); }
    catch (e) { bubble('bot', e.message); }
  };
  fab.onclick = () => { panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex'; if (panel.style.display === 'flex') q('aiIn').focus(); };
  q('aiGo').onclick = send;
  q('aiIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  q('aiMic').onclick = () => {
    if (!SR) { bubble('bot', 'Voice input is not supported on this browser. Please type your request.'); return; }
    const rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = false;
    rec.onresult = (e) => { q('aiIn').value = e.results[0][0].transcript; send(); };
    rec.onerror = () => bubble('bot', 'I could not hear you. Please try again.');
    rec.start();
  };
}
document.addEventListener('DOMContentLoaded', () => { if (document.body && document.body.dataset.staff && token()) injectAssistant(); });

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
