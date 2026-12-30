require('./harness')('layout', async ({open, prepare, check, Store, url}) => {
  const st = new Store(), one = await open({}, st); await prepare(one); await one.waitForTimeout(1500);
  const base = [...st.docs.values()][0]; for (let i = 0; i < 500; i++) { const c = JSON.parse(base.s); c.id = 'c' + i; c.t = c.up = 1e12 + i; st.docs.set(c.id, {label: 'x', t: c.t, s: JSON.stringify(c)}); }
  const p = await open({}, st); await p.waitForTimeout(500); check('lists 500 calls', /501/.test(await p.innerText('#callh')));
  await p.goto(url + '#call'); await p.click('#steps [data-step="2"]');
  const ms = await p.evaluate(() => { const e = document.getElementById('n-problem'), t = performance.now(); for (let i = 0; i < 50; i++) { e.value += 'a'; e.dispatchEvent(new Event('input', {bubbles: true})); } return (performance.now() - t) / 50; });
  check('typing stays under 5 ms a key with 500 calls', ms < 5, ms);
  for (const v of ['prep', 'call', 'wrapup', 'why']) for (const w of [360, 720]) { await p.setViewportSize({width: w, height: 800}); await p.goto(url + '#' + v); await p.waitForTimeout(50); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(`${v} fits at ${w}px`, x <= 0, x); }
});
