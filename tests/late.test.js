// The database connects while the page is already open. Saved people must upload without a refresh.
if (!process.env.TEST_DATABASE_URL) { console.log('ok   late: skipped, no TEST_DATABASE_URL'); process.exit(); }
const {chromium} = require('playwright'), {Client} = require('pg'), Module = require('module'), calls = require('../server/calls');
(async () => {
  let open = false; const id = require.resolve('../server/calls'), real = calls(process.env.TEST_DATABASE_URL, process.env.TEST_DATABASE_PASSWORD); await real.first;
  Module._cache[id].exports = () => ({first: Promise.resolve(), get ready() { return open; }, index: real.index, get: real.get, save: real.save, remove: real.remove, close() {}});
  const cfg = require('../server/config')({CODE_LATE: 'late-test-code', SESSION_SECRET: 's'.repeat(20), DATABASE_URL: 'x'}); cfg.port = 0; const app = await require('../server')(cfg), url = `http://127.0.0.1:${app.server.address().port}`;
  const b = await chromium.launch(), p = await b.newPage(); await p.goto(url); await p.fill('#code', 'late-test-code'); await p.click('button'); await p.waitForSelector('#s-name');
  await p.evaluate(() => { const c = {id: 'late1', src: {url: 'example.com', name: 'Jane Example', hint: '', paste: ''}, ctx: {company: 'Example', contact: 'Jane'}, t: Date.now() - 5000}; localStorage['codest-call-sheet-calls-1'] = JSON.stringify([c]); }); await p.reload(); await p.waitForSelector('#callh');
  const before = await p.innerText('.phead .sync'); open = true; await p.waitForFunction(() => /your account/.test(document.querySelector('.phead .sync').textContent), null, {timeout: 25000});
  const rows = await real.index('late'); const ok = rows.length === 1 && /browser/.test(before); console.log(`${ok ? 'ok  ' : 'FAIL'} late: uploads by itself once the database connects`, ok ? '' : JSON.stringify([rows, before])); await real.remove('late', 'late1'); await b.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.log('FAIL late: ' + e.message.split('\n')[0]); process.exit(1); });
