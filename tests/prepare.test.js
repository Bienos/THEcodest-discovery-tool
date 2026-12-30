require('./harness')('prepare', async ({open, prepare, check}) => {
  const p = await open(); await p.click('.paste summary'); await p.fill('#s-paste', 'PRIVATE'); await prepare(p);
  const S = await p.evaluate(() => JSON.parse(localStorage['codest-call-sheet-1'])), [web, draft] = await p.evaluate(() => __prompts);
  check('fills in the person and company', S.ctx.contact === 'Jane' && S.ctx.company === 'Example Bank', S.ctx);
  check('picks the ICP group from headcount', S.ctx.group === 'bank', S.ctx.group);
  check('pasted text stays out of the web search', !web.includes('PRIVATE') && draft.includes('PRIVATE'));
  check('ignores posts by other people, and old ones', !draft.includes('NOT THEIR WORDS') && !draft.includes('Very old post') && draft.includes('team models'));
  check('drops mentions of posts that do not exist', S.brief.draft.mentions.length === 1);
  check('text from the web is never run', !(await p.evaluate(() => window.__x)) && !(await p.locator('a[href^="javascript"]').count()));
  await p.click('#tocall'); await p.click('#steps [data-step="2"]'); check('puts tailored questions in the script', (await p.innerText('#v-call')).includes('stretched thinnest'));
  const risky = await open({draft: {pitch: 'We’re ISO certified and guarantee 50% faster delivery.'}}); await prepare(risky);
  check('replaces a pitch with claims we can’t make', !/ISO|guarantee/.test(await risky.inputValue('#pitch')));
  const moved = await open(); await prepare(moved, undefined, 'linkedin.com/company/other');
  check('accepts a company link too', await moved.locator('.sheet').count() === 1);
});
