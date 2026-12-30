// Serves page/ and stands in for Claude: web search, drafting, MONID, Pipedrive and the page database.
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), fx = require('./fixtures');
const ROOT = path.join(__dirname, '../page'), TYPE = {'.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2'};
class Store {
  constructor() { this.docs = new Map(); this.pages = new Set(); this.writes = 0; this.fail = null; }
  tell(p) { if (!p.isClosed()) p.evaluate(x => window.__snap?.(x), [...this.docs]).catch(() => {}); }
  bind(ctx) { return ctx.exposeBinding('__db', async ({page}, op, id, v) => {
    if (op === 'sub') { this.pages.add(page); setTimeout(() => this.tell(page), 30); return; }
    if (this.fail) return {err: this.fail};
    if (op === 'set') { this.writes++; this.docs.set(id, v); } else this.docs.delete(id);
    for (const p of this.pages) this.tell(p); }); }
}
const fake = ([fx, o]) => {
  window.__calls = []; window.__prompts = [];
  const later = (v, ms = o.slow || 30) => new Promise(r => setTimeout(() => r(v), ms)), fail = code => { throw {code}; };
  const sample = () => {}; sample.limits = async () => o.noSearch ? {} : {webSearch: {}};
  sample.json = async (p, x = {}) => { const web = p.startsWith('Research a'); __calls.push(web ? 'web' : 'draft'); __prompts.push(p); await later(); if (x.signal?.aborted) fail('cancelled'); if (o.usage && !web) fail('rate_limited'); if (o.webFails && web) fail('upstream_error'); const kind = /THIS CALL: (Delivery|Follow-up|Closing)/.exec(p)?.[1]; return web ? fx.research : {...fx.draft, ...o.draft, ...(kind && {questions: fx.later[kind], pitch: ''})}; };
  const crm = {searchPersons: () => ({items: []}), searchOrganization: i => ({items: /exa/i.test(i.term) ? [{item: {id: 9, name: o.crmOrg || 'Example Bank'}}] : []}), getPersons: () => fx.people.map(p => ({id: p.id, name: p.name, job_title: '<b>Title</b>', custom_fields: {de06e8d4d856a411f545e9fba3173e58b860519a: p.li}})), getOrganization: () => ({linkedin: 'https://www.linkedin.com/company/example-bank'})};
  const mcp = {callTool: async (server, tool, input) => { if (o[server]) fail(o[server]); if (server === 'Pipedrive') return later({payload: {success: true, data: crm[tool](input)}}, 10); __calls.push(input.endpoint); (window.__inputs ||= []).push(input); if (o.noCredit) return {payload: {status: 'BLOCKED'}}; return later({payload: null, content: [{text: JSON.stringify(({...fx.lookups, ...o.lookups})[input.endpoint + '|' + (input.input.body?.url || '').split('/').pop()] || ({...fx.lookups, ...o.lookups})[input.endpoint])}]}); }};
  const db = {collection: p => { window.__path = p; return {doc: id => ({set: async v => { const r = await __db('set', id, v); if (r?.err) fail(r.err); }, delete: () => __db('del', id)}), onSnapshot: f => { window.__snap = l => f({metadata: {fromCache: false}, docs: l.map(([id, v]) => ({id, data: () => v}))}); __db('sub'); }}; }};
  window.claude = {use: async n => ({sample, mcp, db: o.noDb ? null : db, user: {id: async () => 'u1'}})[n] ?? null};
};
module.exports = async (name, fn) => {
  const server = http.createServer((q, s) => { const f = path.join(ROOT, path.normalize(new URL(q.url, 'http://x').pathname)); fs.readFile(f.startsWith(ROOT) ? f : '', (e, b) => { s.writeHead(e ? 404 : 200, {'content-type': TYPE[path.extname(f)] || 'text/plain'}); s.end(b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), url = `http://127.0.0.1:${server.address().port}/index.html`, errors = []; let bad = 0;
  const check = (what, pass, got) => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${what}${pass || got === undefined ? '' : ` (got ${JSON.stringify(got)})`}`); };
  const open = async (o = {}, store = new Store(), width = 1100) => { const c = await browser.newContext({viewport: {width, height: 800}}); await store.bind(c); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); await p.addInitScript(fake, [fx, o]); await p.goto(url + '#prep'); await p.waitForTimeout(150); return p; };
  const prepare = async (p, who = 'https://www.linkedin.com/in/jane-example', co = '') => { await p.fill('#s-name', who); await p.fill('#s-url', co); await p.click('#research'); await p.waitForFunction(() => document.querySelector('#stop').hidden); };
  try { await fn({open, prepare, check, Store, url, fx}); } catch (e) { check(e.message.split('\n')[0], false); }
  check('no script errors', !errors.length, errors); await browser.close(); server.close(); process.exitCode = bad ? 1 : 0;
};
