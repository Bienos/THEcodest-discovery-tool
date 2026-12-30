// The opening script, and what to say about us when they ask.
require('./harness')('opening', async ({open, prepare, check}) => {
  const p = await open(); await prepare(p, 'Jane Example', 'example.com'); const box = () => p.innerText('.says'), prompt = await p.evaluate(() => __prompts.at(-1));
  check('writes an opening for them', /I read your article on team models/.test(await p.inputValue('[data-opening]')) && /We have 30 minutes/.test(await p.inputValue('[data-opening]')));
  check('has a one-line answer for this person', /systems like yours, inside your rules/.test(await box()) && await p.inputValue('#pitch') !== '');
  check('lists what they may ask about us', /big integrator/.test(await box()) && /ISO 27001/.test(await box())); await p.click('.says summary:has-text("big integrator")');
  check('links our answer to them', /one team you know by name/.test(await box())); await p.click('.says summary:has-text("ISO 27001")'); check('never lets a false claim through', /Not today/.test(await box()) && !/We are ISO certified/.test(await box()));
  check('gives the AI only approved facts', prompt.includes('as if they were our own') && !/Allegro|MUFG|AdTaily/i.test(prompt));
  await p.fill('[data-opening]', 'My own opening.\n\nWhat’s new?'); await p.click('#tocall'); check('uses my wording in the call', /My own opening/.test(await p.innerText('#say')));
  await p.selectOption('#len', '15'); await p.click('nav a[href="#prep"]'); await p.click('[data-reset="opening"]'); check('follows the length of the call', /We have 15 minutes/.test(await p.inputValue('[data-opening]')));
  await p.click('nav a[href="#call"]'); await p.click('#pitchb'); check('is one tap away during the call', /In one line/i.test(await p.innerText('#objs')) && /big integrator/.test(await p.innerText('#objs')));
  const old = await open({draft: {opening: null, about: null, asks: null}}); await prepare(old, 'Jane Example', 'example.com'); check('falls back to the standard opening', /isn’t a fit/.test(await old.inputValue('[data-opening]')) && /important banking system/.test(await old.innerText('.says')));
  check('doesn’t nag about sheets that are up to date', !(await p.locator('[data-renew]').count()));
  const past = await open(); await prepare(past, 'Jane Example', 'example.com'); await past.waitForTimeout(1300); await past.evaluate(() => { const K = 'codest-call-sheet-1', S = JSON.parse(localStorage[K]); for (const k of ['opening', 'about', 'asks', 'plan', 'news', 'listen']) delete S.brief.draft[k]; S.t += 1e6; localStorage[K] = JSON.stringify(S); localStorage['codest-call-sheet-calls-1'] = '[]'; __calls.length = 0; }); await past.reload(); await past.waitForSelector('[data-renew]');
  await past.click('[data-renew]'); await past.waitForFunction(() => document.querySelector('.win')); check('updates an older sheet in one click, without a new web search', /team models/.test(await past.inputValue('[data-opening]')) && !(await past.evaluate(() => __calls)).includes('web'));
  const m = await open({}, undefined, 360); await prepare(m, 'Jane Example', 'example.com'); check('fits a phone', await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.SHOT) { const q = await open({}, undefined, 1280); await prepare(q, 'Jane Example', 'example.com'); await q.evaluate(() => scrollTo(0, 0)); await q.click('.says summary:has-text("big integrator")'); await q.screenshot({path: process.env.SHOT + '/opening.png', fullPage: true}); }
});
