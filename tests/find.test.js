// A typed name and website must lead to the right person, or to nobody.
const fx = require('./fixtures'), copy = x => JSON.parse(JSON.stringify(x));
const person = (company, id, first = 'Jane') => { const p = copy(fx.lookups['/linkedin.profile']); const r = {...p.output.data.experience[0], companyName: company, companyLinkedinUrl: `https://www.linkedin.com/company/${id}/`}; Object.assign(p.output.data, {firstName: first, headline: 'Head of Things', currentPosition: [r], experience: [r]}); return p; };
const firm = (name, website) => { const c = copy(fx.lookups['/linkedin.company']); Object.assign(c.output.data, {name, website}); return c; };
const results = (...r) => ({runId: 'r', status: 'COMPLETED', outcome: 'SUCCEEDED', output: {data: {results: r.map(([link, title]) => ({link, title, snippet: ''}))}}});
const state = p => p.evaluate(() => JSON.parse(localStorage['codest-call-sheet-1']));
require('./harness')('find', async ({open, prepare, check}) => {
  await Promise.all([
    (async () => {
      const p = await open(); await prepare(p, 'Jane Example', 'www.examplebank.com'); const S = await state(p), seen = await p.evaluate(() => ({calls: __calls, prompts: __prompts, inputs: __inputs}));
      check('finds and reads the right person from a name and website', S.brief.li?.person?.url.endsWith('/jane-example') && S.ctx.contact === 'Jane', S.brief.li?.person?.url);
      check('opens the profile at that company first', seen.inputs.filter(i => i.endpoint === '/linkedin.profile').length === 1);
      check('reads their posts, the company and the news', ['/linkedin.profile_posts_thin', '/linkedin.company', '/linkedin/company-posts', 'web'].every(x => seen.calls.includes(x)), seen.calls);
      check('starts the web search without waiting for LinkedIn', seen.calls.indexOf('web') < seen.calls.indexOf('/linkedin.profile'));
      const t = await p.textContent('.sheet'); check('writes a plan from the playbook', /Find who owns the rollout/.test(t) && /is there a panel/.test(t) && /already have technology partners/.test(t) && /Kotlin/.test(t) && /Pat Placeholder/.test(t));
      check('drops plan items that don’t exist', S.brief.draft.plan.gaps.length === 1 && S.brief.draft.plan.objections.length === 1 && S.brief.research.others.length === 1);
      check('flags a website that doesn’t match', /typed examplebank\.com/.test(t));
      await p.click('#tocall'); await p.click('#they'); check('puts likely objections first', /technology partners/.test(await p.locator('#objs summary').first().innerText()));
    })().catch(e => check('main flow: ' + e.message.split('\n')[0], false)),
    (async () => {
      const p = await open({lookups: {'/linkedin.profile': person('Elsewhere Ltd', 7), '/linkedin.company': firm('Elsewhere Ltd', 'https://elsewhere.example')}}); await prepare(p, 'Jane Example', 'example.com'); const S = await state(p), prompts = await p.evaluate(() => __prompts);
      check('never uses a namesake at another company', !S.brief.li?.person && !prompts.at(-1).includes('Elsewhere'), S.brief.li);
      check('shows the possible matches instead', S.brief.maybe.length > 0 && /Is one of these Jane Example/.test(await p.textContent('.sheet')));
      await p.locator('[data-maybe]').first().click(); await p.waitForFunction(() => document.querySelector('#stop').hidden && !document.querySelector('[data-maybe]')); check('lets me pick one', !!(await state(p)).brief.li?.person);
    })().catch(e => check('namesake: ' + e.message.split('\n')[0], false)),
    (async () => {
      const p = await open({lookups: {'/linkedin.profile': person('Trading Name', 8), '/linkedin.company': firm('Trading Name', 'https://www.example.com/')}}); await prepare(p, 'Jane Example', 'example.com');
      check('matches by website when the names differ', (await state(p)).brief.li?.person?.now[0].company === 'Trading Name');
      const q = await open({lookups: {'/linkedin.profile': person('Global Consulting', 9), '/linkedin.company': firm('Global Consulting', 'https://gc.example')}}); await prepare(q, 'Jane Example', 'ing.com');
      check('“ing” doesn’t match “Consulting”', !(await state(q)).brief.li?.person);
    })().catch(e => check('names: ' + e.message.split('\n')[0], false)),
    (async () => {
      const q = await open({lookups: {'/google.search': results(['https://www.linkedin.com/in/jane-example', 'Jane Example – Example Bank'], ['https://www.linkedin.com/in/jane-example-9', 'Jane Example – Example Bank'])}}); await prepare(q, 'Jane Example', 'Example Bank');
      check('accepts a company name too, and warns about two people with one name', /more than one Jane Example/.test(await q.textContent('.sheet')));
      const r = await open(); await prepare(r, 'example.com', 'Jane Example'); check('works with the boxes the other way round', (await state(r)).ctx.contact === 'Jane');
      const none = await open({lookups: {'/google.search': results()}}); await prepare(none, 'Zoë Nobody', 'example.com'); check('still prepares the call when nobody is found', await none.locator('.sheet').count() === 1 && !(await state(none)).brief.li?.person);
      const lone = await open(); await lone.fill('#s-name', 'Jane Example'); await lone.click('#research'); check('asks for the website when it’s missing', /website too/.test(await lone.innerText('#status')));
    })().catch(e => check('edge cases: ' + e.message.split('\n')[0], false))
  ]);
});
