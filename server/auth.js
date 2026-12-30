const {createHash, createHmac, timingSafeEqual} = require('crypto');
const DAYS = 14, hash = x => createHash('sha256').update(x).digest(), same = (a, b) => timingSafeEqual(hash(a), hash(b));
module.exports = ({people, secret, secure}) => {
  // The person's code is part of the signature, so changing or removing a code logs them out everywhere.
  const sign = (name, until) => createHmac('sha256', secret).update(`${name}|${until}|${people.get(name)}`).digest('base64url');
  const tries = new Map(); let line = Promise.resolve();
  return {
    login(code) { let who = ''; for (const [name, c] of people) if (same(code, c)) who = name; return who; },
    cookie(name) { const until = Date.now() + DAYS * 864e5; return `session=${name}.${until}.${sign(name, until)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${DAYS * 86400}${secure ? '; Secure' : ''}`; },
    clear: `session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`,
    who(req) { const m = /(?:^|;\s*)session=([a-z0-9_-]+)\.(\d+)\.([\w-]+)/.exec(req.headers.cookie || ''); return m && people.has(m[1]) && Number(m[2]) > Date.now() && same(m[3], sign(m[1], m[2])) ? m[1] : ''; },
    // Everyone's tries share one line, at most three a second, so guessing from many addresses is slow too.
    turn() { line = line.then(() => new Promise(r => setTimeout(r, 330))); return line; },
    // Slows guessing: 10 wrong codes per address every 15 minutes.
    blocked(ip) { const t = tries.get(ip); if (t && t.until < Date.now()) tries.delete(ip); return (tries.get(ip)?.n || 0) >= 10; },
    wrong(ip) { if (tries.size > 5000) tries.clear(); const t = tries.get(ip) || {n: 0, until: Date.now() + 9e5}; t.n++; tries.set(ip, t); }
  };
};
