// The real server and libraries, with stand-ins for Anthropic, MONID and Pipedrive. Set TEST_DATABASE_URL to include saving.
const http = require('http'), fx = require('./fixtures'), config = require('../server/config'), {chromium} = require('playwright');
let bad = 0; const check = (what, pass, got) => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} server: ${what}${pass || got === undefined ? '' : ` (got ${JSON.stringify(got)})`}`); };
const PAT = 'pat-test-code-123456', SAM = 'sam-test-code-123456', KEYS = ['test-anthropic-key', 'test-monid-key', 'test-crm-key'];
(async () => {
  const seen = []; let mode = 'ok';
  const fake = http.createServer((q, s) => { let b = ''; q.on('data', d => b += d); q.on('end', () => {
    seen.push({url: q.url, auth: q.headers.authorization || q.headers['x-api-key'] || q.headers['x-api-token'], body: b && JSON.parse(b)}); const j = (x, c = 200) => { s.writeHead(c, {'content-type': 'application/json'}); s.end(JSON.stringify(x)); };
    if (q.url.startsWith('/v1/messages')) { const r = JSON.parse(b), web = r.messages[0].content.startsWith('Research a');
      if (mode === 'limit') return j({type: 'error', error: {type: 'rate_limit_error', message: 'x'}}, 429); if (mode === 'key') return j({type: 'error', error: {type: 'authentication_error', message: 'x'}}, 401);
      const paused = web && r.messages.length === 1, ev = (t, d) => s.write(`event: ${t}\ndata: ${JSON.stringify({type: t, ...d})}\n\n`), text = JSON.stringify(web ? fx.research : fx.draft);
      s.writeHead(200, {'content-type': 'text/event-stream'}); ev('message_start', {message: {id: 'm', type: 'message', role: 'assistant', model: r.model, content: [], stop_reason: null, stop_sequence: null, usage: {input_tokens: 10, output_tokens: 1}}});
      ev('content_block_start', {index: 0, content_block: {type: 'text', text: ''}}); for (const t of paused ? ['Let me look. {"not":"this"}'] : text.match(/[\s\S]{1,400}/g)) ev('content_block_delta', {index: 0, delta: {type: 'text_delta', text: t}}); ev('content_block_stop', {index: 0});
      ev('message_delta', {delta: {stop_reason: mode === 'refuse' ? 'refusal' : paused ? 'pause_turn' : 'end_turn', stop_sequence: null}, usage: {output_tokens: 5}}); ev('message_stop', {}); return s.end(); }
    if (q.url === '/v1/run') return mode === 'broke' ? j({status: 'BLOCKED', reason: 'balance'}) : j(fx.lookups[JSON.parse(b).endpoint]);
    if (q.url.startsWith('/crm/persons/search')) return j({success: true, data: {items: []}}); if (q.url.startsWith('/crm/organizations/search')) return j({success: true, data: {items: [{item: {id: 9, name: 'Example Bank'}}]}});
    if (q.url.startsWith('/crm/persons')) return j({success: true, data: fx.people.map(p => ({id: p.id, name: p.name, custom_fields: {de06e8d4d856a411f545e9fba3173e58b860519a: p.li}}))}); j({}, 404); }); });
  await new Promise(r => fake.listen(0, '127.0.0.1', r)); const up = `http://127.0.0.1:${fake.address().port}`;
  const env = {ACCESS_CODES: `pat:${PAT}, sam:${SAM}`, SESSION_SECRET: 's'.repeat(40), ANTHROPIC_API_KEY: KEYS[0], MONID_API_KEY: KEYS[1], MONID_URL: up, PIPEDRIVE_API_TOKEN: KEYS[2], PIPEDRIVE_URL: up + '/crm', DATABASE_URL: process.env.TEST_DATABASE_URL, DAILY_AI_CALLS: '12'};
  const refuses = e => { try { config({...env, ...e}); return false; } catch { return true; } };
  check('won’t start with weak or missing settings', refuses({ACCESS_CODES: 'pat:short'}) && refuses({ACCESS_CODES: ''}) && refuses({CODE_KIM: 'short'}) && refuses({SESSION_SECRET: 'x'}));
  check('takes one code setting per person', config({SESSION_SECRET: env.SESSION_SECRET, CODE_KIM_LEE: SAM}).people.get('kim_lee') === SAM);
  check('accepts 12 characters but not 11', config({SESSION_SECRET: 'x'.repeat(12), CODE_KIM: 'y'.repeat(12)}).people.has('kim') && refuses({CODE_KIM: 'y'.repeat(11)}) && refuses({SESSION_SECRET: 'x'.repeat(11)}));
  { const c = config({ACCESS_CODES: env.ACCESS_CODES, SESSION_SECRET: env.SESSION_SECRET}); c.port = 0; const a = await require('../server')(c), at = `http://127.0.0.1:${a.server.address().port}`, b = await chromium.launch(), p = await b.newPage(); await p.goto(at); await p.fill('#code', PAT); await p.click('button'); await p.waitForSelector('#crmq'); await p.waitForTimeout(200); const said = await p.innerText('#status'); await p.fill('#crmq', 'ex'); await p.press('#crmq', 'Enter'); await p.waitForTimeout(200);
    check('opens without keys and says what’s missing', /AI key/.test(said) && /isn’t set up/.test(await p.innerText('#crmres')), said); await p.goto(at + '/#call'); check('the script works without keys', /Thanks for making the time/.test(await p.innerText('#say'))); await b.close(); a.stop(); }
  process.env.ANTHROPIC_API_KEY = KEYS[0]; process.env.ANTHROPIC_BASE_URL = up; const log = console.log, err = console.error, lines = []; console.error = x => lines.push(String(x)); console.log = x => String(x).startsWith('{') ? lines.push(x) : log(x);
  const cfg = config(env); cfg.port = 0; const app = await require('../server')(cfg), url = `http://127.0.0.1:${app.server.address().port}`;
  const go = (p, o = {}) => fetch(url + p, {redirect: 'manual', ...o, headers: {origin: url, ...o.headers}}), login = async (code, h) => (await go('/login', {method: 'POST', body: new URLSearchParams({code}), headers: h})).headers.get('set-cookie')?.split(';')[0];
  const post = (p, body, cookie, method = 'POST', h) => go(p, {method, body: JSON.stringify(body), headers: {'content-type': 'application/json', cookie, ...h}});
  check('asks strangers to log in', (await go('/')).status === 303 && (await go('/data.js')).status === 303 && (await go('/api/me')).status === 401 && (await post('/api/ask', {prompt: 'x'}, '')).status === 401);
  const pat = await login(PAT), sam = await login(SAM); check('lets the right code in', !!pat && !!sam && (await (await go('/api/me', {headers: {cookie: pat}})).json()).name === 'pat');
  check('rejects a tampered session', (await go('/api/me', {headers: {cookie: pat.replace('pat', 'sam')}})).status === 401);
  let last; for (let i = 0; i < 11; i++) last = await go('/login', {method: 'POST', body: new URLSearchParams({code: 'wrong'}), headers: {'x-forwarded-for': '9.9.9.9'}}); check('slows down guessing', last.status === 429);
  { const t = Date.now(); await Promise.all([1, 2, 3, 4].map(i => go('/login', {method: 'POST', body: new URLSearchParams({code: 'guess'}), headers: {'x-forwarded-for': '8.8.8.' + i}}))); check('slows guessing from many addresses', Date.now() - t > 1200, Date.now() - t); }
  check('refuses requests from other sites', (await post('/api/crm', {tool: 'getPersons'}, pat, 'POST', {origin: 'https://evil.example'})).status === 403);
  { const h = {cookie: pat, accept: 'text/html,*/*'}, at = async p => { const r = await go(p, {headers: h}); return r.status + (r.headers.get('location') || ''); }; check('opens the call sheet from a wrong address', await at('/login/') === '303/#prep' && await at('/prep') === '303/#prep' && await at('/**') === '303/#prep' && await at('/api/nope') === '404', await at('/login/')); }
  check('serves only the page’s files', (await go('/..%2fpackage.json', {headers: {cookie: pat}})).status === 404 && (await go('/server/index.js', {headers: {cookie: pat}})).status === 404);
  const n = seen.length, e1 = await (await post('/api/lookup', {endpoint: '/anything/else', input: {}}, pat)).json(), e2 = await (await post('/api/lookup', {endpoint: '/linkedin.profile', input: {body: {url: 'https://evil.example/in/x'}}}, pat)).json(), e3 = await (await post('/api/crm', {tool: 'addPerson', input: {}}, pat)).json(), e4 = await (await post('/api/crm', {tool: 'getOrganization', input: {id: '1/../../x'}}, pat)).json();
  check('allows only the lookups the page needs', [e1, e2, e3, e4].every(e => e.error === 'bad_request') && seen.length === n, [e1, e2, e3, e4]);
  const ask = async (web = false, c = pat) => (await post('/api/ask', {prompt: web ? 'Research a company' : 'Write', web}, c)).json();
  const res = await ask(true), msgs = seen.filter(x => x.url.startsWith('/v1/messages')); check('continues a paused search and reads the final answer', res.value?.company?.name === 'Example Bank' && msgs.at(-1).body.messages.length === 2, res);
  for (const [m, code] of [['limit', 'rate_limited'], ['key', 'sampling_disabled'], ['refuse', 'refused']]) { mode = m; const r = await ask(); check(`explains AI problems: ${m}`, r.error === code, r); }
  mode = 'broke'; check('says when MONID is out of credit', (await (await post('/api/lookup', {endpoint: '/linkedin.company', input: {body: {url: 'https://www.linkedin.com/company/x'}}}, pat)).json()).status === 'BLOCKED'); mode = 'ok';
  const browser = await chromium.launch(), errors = [], ctx = await browser.newContext(), p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); const bodies = []; p.on('response', async r => { if (/javascript|json|html/.test(r.headers()['content-type'] || '')) bodies.push(await r.text().catch(() => '')); });
  await p.goto(url); await p.fill('#code', SAM); await p.click('button'); await p.waitForSelector('#crmq'); await p.waitForTimeout(200);
  await p.fill('#crmq', 'example'); await p.press('#crmq', 'Enter'); await p.locator('[data-pick]').first().click(); await p.waitForSelector('.sheet');
  check('fills in a call sheet from Pipedrive to script', /Jane Example/.test(await p.innerText('.sheet h2')));
  check('never sends keys to the browser', !bodies.some(b => KEYS.some(k => b.includes(k))) && bodies.length > 8);
  check('uses each key only where it belongs', seen.every(x => !x.auth || x.auth.includes(x.url.startsWith('/crm') ? KEYS[2] : x.url.startsWith('/v1/messages') ? KEYS[0] : KEYS[1])));
  if (env.DATABASE_URL) { await p.waitForTimeout(1600); const list = async c => (await (await go('/api/calls', {headers: {cookie: c}})).json()).calls; check('saves calls per person', (await list(sam)).length === 1 && (await list(pat)).length === 0);
    const id = (await list(sam))[0].id; await post('/api/calls/' + id, null, pat, 'DELETE'); check('one person can’t delete another’s call', (await list(sam)).length === 1);
    const two = await browser.newContext(), q = await two.newPage(); await q.goto(url); await q.fill('#code', SAM); await q.click('button'); await q.waitForSelector('#calls li'); check('shows saved calls on another device', /Jane Example/.test(await q.innerText('#calls'))); await post('/api/calls/' + id, null, sam, 'DELETE'); check('deletes for good', (await list(sam)).length === 0); }
  let capped; for (let i = 0; i < 13; i++) capped = await ask(); check('stops at the daily AI limit', capped.error === 'rate_limited');
  check('keeps people’s details out of the logs', lines.length > 3 && !lines.some(l => /Jane|Example|linkedin/i.test(l)), lines.find(l => /Jane|Example|linkedin/i.test(l)));
  check('no script errors', !errors.length, errors); await browser.close(); app.stop(); fake.close(); fake.closeAllConnections(); setTimeout(() => process.exit(bad ? 1 : 0), 200);
})().catch(e => { process.stdout.write('FAIL server: ' + e.stack + '\n'); process.exit(1); });
