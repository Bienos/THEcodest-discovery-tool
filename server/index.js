const http = require('http'), fs = require('fs'), path = require('path');
const PAGE = path.join(__dirname, '../page'), TYPE = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'};
const HEAD = {'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'", 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-robots-tag': 'noindex, nofollow', 'strict-transport-security': 'max-age=31536000'};
const LOGIN = note => `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Log in</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px/1.5 system-ui,sans-serif;color:#0d124c;background:#fff}form{width:min(340px,88vw)}h1{font-size:26px;margin:0 0 14px}input,button{width:100%;box-sizing:border-box;font:inherit;padding:11px;margin-top:8px;border:1px solid #0d124c80;border-radius:0}button{background:#cc085d;color:#fff;border-color:#cc085d;font-weight:700;cursor:pointer}p{color:#cc085d}</style><form method="post" action="/login"><h1>Discovery call sheet</h1><label for="code">Your access code</label><input id="code" name="code" type="password" autocomplete="current-password" required autofocus>${note ? `<p role="alert">${note}</p>` : ''}<button>Log in</button></form></html>`;
const read = (req, max) => new Promise((ok, no) => { let n = 0; const parts = []; req.on('data', d => { n += d.length; if (n > max) { no({code: 'prompt_too_large', status: 413}); req.destroy(); } else parts.push(d); }); req.on('end', () => ok(Buffer.concat(parts).toString())); req.on('error', no); });

async function start(cfg) {
  const auth = require('./auth')(cfg), ask = cfg.ai ? require('./ai')(cfg) : null, src = require('./sources')(cfg), store = require('./calls')(cfg.database, cfg.databasePassword), used = new Map();
  // Give the database a moment, but never hold the site up for it.
  if (store) await Promise.race([store.first, new Promise(r => setTimeout(r, 12000))]);
  const files = new Map(); for (const f of fs.readdirSync(PAGE, {recursive: true})) { const full = path.join(PAGE, f), type = TYPE[path.extname(f)]; if (type) files.set('/' + f.split(path.sep).join('/'), {type, body: fs.readFileSync(full)}); }
  files.set('/host.js', {type: TYPE['.js'], body: fs.readFileSync(path.join(__dirname, 'host.js'))});
  const index = files.get('/index.html'); index.body = Buffer.from(index.body.toString().replace('<script src="data.js">', '<script src="/host.js"></script>\n<script src="data.js">'));
  const server = http.createServer(async (req, res) => {
    const calls = store?.ready ? store : null, url = new URL(req.url, 'http://x'), at = url.pathname, m = req.method, reply = (status, body, headers = {}) => { res.writeHead(status, {...HEAD, 'cache-control': 'no-store', ...headers}); res.end(body); }, out = (body, status = 200) => reply(status, JSON.stringify(body), {'content-type': 'application/json'});
    try {
      if (at === '/healthz') return out({ok: true});
      // Changes must come from this site's own pages.
      if (m !== 'GET' && m !== 'HEAD') { let from = ''; try { from = new URL(req.headers.origin).host; } catch {} if (from !== req.headers.host) return out({error: 'bad_request'}, 403); }
      const html = {'content-type': TYPE['.html']}, who = auth.who(req);
      if (at === '/login') {
        if (m !== 'POST') return who ? reply(303, '', {location: '/'}) : reply(200, LOGIN(''), html);
        const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
        if (auth.blocked(ip)) return reply(429, LOGIN('Too many tries. Wait 15 minutes.'), html);
        await auth.turn();
        const name = auth.login(new URLSearchParams(await read(req, 2000)).get('code') || ''); if (name) return reply(303, '', {location: '/#prep', 'set-cookie': auth.cookie(name)});
        auth.wrong(ip); return reply(401, LOGIN('That code isn’t right.'), html);
      }
      if (at === '/logout' && m === 'POST') return reply(303, '', {location: '/login', 'set-cookie': auth.clear});
      if (!who) return at.startsWith('/api/') ? out({error: 'session_expired'}, 401) : reply(303, '', {location: '/login'});
      if (at === '/api/me' && m === 'GET') { if (!url.searchParams.has('again')) console.log(JSON.stringify({opened: who, saving: calls ? 'database' : store ? 'waiting for the database' : 'browser'})); return out({name: who, saves: !!calls, soon: !!store && !calls, ai: !!ask}); }
      if (at === '/api/ask' && m === 'POST') {
        if (!ask) return out({error: 'sampling_disabled'});
        const b = JSON.parse(await read(req, 2e5)); if (typeof b.prompt !== 'string' || !b.prompt.trim()) return out({error: 'bad_request'}, 400);
        const day = who + new Date().toISOString().slice(0, 10), n = used.get(day) || 0; if (cfg.limit && n >= cfg.limit) return out({error: 'rate_limited'}); if (used.size > 1000) used.clear(); used.set(day, n + 1);
        // Answers take minutes. Spaces keep the connection open and JSON ignores them.
        const stop = new AbortController(); res.on('close', () => stop.abort()); res.writeHead(200, {...HEAD, 'cache-control': 'no-store', 'content-type': 'application/json', 'x-accel-buffering': 'no'}); res.write(' '); const beat = setInterval(() => res.write(' '), 10000);
        let done; try { done = {value: await ask({prompt: b.prompt, web: b.web === true, signal: stop.signal, who})}; } catch (e) { done = {error: e?.code || 'upstream_error'}; } clearInterval(beat); return res.end(JSON.stringify(done));
      }
      if (at === '/api/lookup' && m === 'POST') { const b = JSON.parse(await read(req, 5000)), t = Date.now();
        // Which lookup and how it went, never who it was about.
        const note = result => console.log(JSON.stringify({lookup: src.known(b.endpoint) ? b.endpoint : 'other', who, result, seconds: Math.round((Date.now() - t) / 1000)}));
        try { const r = await src.lookup(b.endpoint, b.input); note(r.outcome || r.status); return out(r); } catch (e) { note(e?.code || 'error'); throw e; } }
      if (at === '/api/crm' && m === 'POST') { const b = JSON.parse(await read(req, 5000)); return out(await src.crm(b.tool, b.input)); }
      if (calls && at === '/api/calls' && m === 'GET') { const ids = url.searchParams.get('ids'); return out({calls: ids ? await calls.get(who, ids.split(',').slice(0, 25)) : await calls.index(who)}); }
      const id = calls && /^\/api\/calls\/([a-z0-9_-]{1,60})$/i.exec(at)?.[1];
      if (id && m === 'DELETE') { await calls.remove(who, id); return out({ok: true}); }
      if (id && m === 'PUT') { const b = JSON.parse(await read(req, 3e5)); if (typeof b.s !== 'string' || !Number.isSafeInteger(b.t)) return out({error: 'bad_request'}, 400); await calls.save(who, id, {t: b.t, label: String(b.label || '').slice(0, 200), s: b.s}); return out({ok: true}); }
      const file = files.get(at === '/' ? '/index.html' : at);
      // A mistyped or old address opens the call sheet instead of an error.
      if (!file && m === 'GET' && !at.startsWith('/api/') && /text\/html/.test(req.headers.accept || '')) return reply(303, '', {location: '/#prep'});
      if (!file || (m !== 'GET' && m !== 'HEAD')) return out({error: 'not_found'}, 404);
      reply(200, m === 'HEAD' ? '' : file.body, {'content-type': file.type, 'cache-control': at.startsWith('/fonts/') ? 'private, max-age=604800' : 'no-cache'});
    } catch (e) { const known = e?.code && !(e instanceof Error); if (!known) console.error(JSON.stringify({failed: at.replace(/calls\/.*/, 'calls'), error: e?.name, code: e?.code})); if (!res.headersSent) out({error: known ? e.code : e instanceof SyntaxError ? 'bad_request' : 'unavailable'}, known ? e.status || 200 : e instanceof SyntaxError ? 400 : 500); else res.end(); }
  });
  server.requestTimeout = 60000; await new Promise(r => server.listen(cfg.port, r));
  const stop = () => { server.close(() => store?.close()); server.closeIdleConnections(); }; process.once('SIGTERM', stop); return {server, stop};
}
module.exports = start;
if (require.main === module) { let cfg; try { cfg = require('./config')(); } catch (e) { console.error(e.message); process.exit(1); } start(cfg).then(() => console.log(`Listening on ${cfg.port}. AI ${cfg.ai ? 'on' : 'off, add ANTHROPIC_API_KEY'}. LinkedIn ${cfg.monidKey ? 'on' : 'off'}. Pipedrive ${cfg.crmToken ? 'on' : 'off'}. Saving ${cfg.database ? 'in the database, when connected' : 'in the browser'}.`), e => { console.error('Can’t start:', e.code || e.message); process.exit(1); }); }
