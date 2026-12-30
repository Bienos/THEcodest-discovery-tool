// Discovery, delivery, follow-up and closing are one deal: each call has its own script and starts from what's known.
require('./harness')('deal', async ({open, prepare, check}) => {
  const p = await open(), S = () => p.evaluate(() => JSON.parse(localStorage['codest-call-sheet-1'])), idle = () => p.waitForFunction(() => document.querySelector('#stop')?.hidden && document.querySelector('.sheet'));
  const nav = v => p.click(`nav a[href="#${v}"]`), tabs = () => p.locator('#steps button').allInnerTexts();
  await prepare(p, 'Jane Example', 'example.com');
  check('leads with three moves', /How you win this call/.test(await p.innerText('.win')) && await p.locator('.win li').count() === 3);
  check('shows what each question rests on', await p.locator('.ql .from a').count() >= 2 && /From the news: Example News/.test(await p.innerText('.ql')) && /From their job as Head/.test(await p.innerText('.ql')), await p.innerText('.ql'));
  check('shows one part at a time', !(await p.isVisible('#pan-person'))); await p.click('[data-tab="person"]'); check('switches parts', await p.isVisible('#pan-person') && !(await p.isVisible('#pan-ask')));
  await nav('call'); await p.click('[data-step="2"]'); await p.click('[data-heard]:has-text("Not enough people")'); await nav('wrapup'); await p.fill('#w-next', 'Workshop on Tuesday');
  await p.evaluate(() => { __calls.length = 0; __prompts.length = 0; }); await p.click('#v-wrapup [data-type="delivery"]'); await idle();
  let s = await S(), prompt = await p.evaluate(() => __prompts.at(-1)), calls = await p.evaluate(() => __calls);
  check('plans the delivery call from the discovery notes', s.type === 'delivery' && s.notes.cause === 'not enough people' && prompt.includes('EARLIER CALLS') && prompt.includes('Workshop on Tuesday'), s.type);
  check('doesn’t pay for the web search twice', !calls.includes('web') && s.brief.research.facts.length > 0, calls);
  check('asks questions for that kind of call', /Which services does the rollout touch/.test(await p.inputValue('#bq-0')) && /From your notes/.test(await p.innerText('.ql')));
  check('keeps the plain-words pitch', /software engineering company/.test(await p.inputValue('#pitch')));
  await nav('call'); const t = (await tabs()).join(); check('uses the delivery script', /System/.test(t) && /Scope/.test(t) && !/Money/.test(t), t);
  await p.click('[data-step="1"]'); check('offers answers for that step', /one big application/.test(await p.innerText('#ask')));
  for (const [type, step, word] of [['followup', 'Worries', 'hesitate'], ['closing', 'Open points', 'say yes']]) {
    await nav('prep'); await p.click(`.journey [data-type="${type}"]`); await idle(); await nav('call'); const all = await tabs(), i = all.findIndex(x => x.startsWith(step)); check(`has a ${type} script`, i > 0, all);
    await p.click(`[data-step="${i}"]`); check(`${type}: the right question leads`, (await p.innerText('#say')).includes(word)); await p.click(`[data-step="${all.length - 1}"]`); check(`${type}: ends with a recap and a next step`, /bring your architect in/.test(await p.innerText('.rest')) && /\?/.test(await p.innerText('#say')));
    await nav('wrapup'); check(`${type}: writes its own recap email`, /Subject: (Where we are|What we agreed)/.test(await p.innerText('#mail')) && /CALL/.test(await p.innerText('#pipe'))); }
  s = await S(); check('carries every earlier call forward', s.prev.length >= 1 && s.prev[0].call === 'Discovery', s.prev);
  await nav('prep'); await p.click('.journey [data-type="discovery"]'); s = await S(); check('goes back to an earlier call', s.type === 'discovery' && s.notes.cause === 'not enough people'); const n = await p.evaluate(() => JSON.parse(localStorage['codest-call-sheet-calls-1']).length); check('keeps one call of each kind', n === 4, n);
  await p.click('#redo summary'); await p.evaluate(() => { __calls.length = 0; }); await p.click('#anew'); await idle(); await p.waitForTimeout(300); check('can search the web again when asked', (await p.evaluate(() => __calls)).includes('web'));
  const q = await open(); await q.click('.journey [data-type="closing"]'); await prepare(q, 'Jane Example', 'example.com'); check('starts straight at any call, and asks what was said before', /don’t know what was said/.test(await q.innerText('.sheet')) && /Who starts the security review/.test(await q.inputValue('#bq-1')));
  check('shows the call steps only during the call', !(await p.isVisible('#steps')));
  const bad = []; for (const w of [360, 720]) { const m = await open({}, undefined, w); for (const type of ['delivery', 'followup', 'closing']) { await m.click('nav a[href="#prep"]'); await m.click(`.journey [data-type="${type}"]`); await m.click('nav a[href="#call"]'); const c = await m.locator('#steps button').count(); for (let i = 0; i < c; i++) { await m.click(`[data-step="${i}"]`); if (!(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth))) bad.push([w, type, i]); } } } check('fits a phone and a tablet', !bad.length, bad);
});
