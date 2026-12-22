// Web Push (bina payload, bina library). App band ho tab bhi browser/PWA notification.
const crypto = require('crypto');
const HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
const b64 = (x) => Buffer.from(x).toString('base64url');
module.exports = (state, save) => {
  if (!state.vapid) { const k = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({ format: 'jwk' }); state.vapid = k; save(); }
  const k = state.vapid;
  const publicKey = b64(Buffer.concat([Buffer.from([4]), Buffer.from(k.x, 'base64url'), Buffer.from(k.y, 'base64url')]));
  const key = crypto.createPrivateKey({ key: k, format: 'jwk' });
  state.subs = state.subs || [];
  const add = (endpoint, who) => {
    let u; try { u = new URL(endpoint); } catch (e) { return false; }
    if (u.protocol !== 'https:' || !HOSTS.test(u.hostname)) return false;
    state.subs = state.subs.filter((s) => !(s.endpoint === u.href && s.who === who)).concat({ endpoint: u.href, who }).slice(-500); save(); return true;
  };
  const send = (who) => state.subs.filter((s) => s.who === who).forEach(async (s) => {
    const data = b64('{"typ":"JWT","alg":"ES256"}') + '.' + b64(JSON.stringify({ aud: new URL(s.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'mailto:owner@example.com' }));
    const jwt = data + '.' + b64(crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' }));
    try {
      const r = await fetch(s.endpoint, { method: 'POST', headers: { Authorization: `vapid t=${jwt}, k=${publicKey}`, TTL: '3600', Urgency: 'high' } });
      if (r.status === 404 || r.status === 410) { state.subs = state.subs.filter((x) => x !== s); save(); }
    } catch (e) { console.log('push fail', e.message); }
  });
  return { publicKey, add, send };
};
