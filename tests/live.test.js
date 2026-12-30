// During a call the page leads with the next question. Notes are optional.
require('./harness')('live', async ({open, prepare, check}) => {
  const p = await open(), now = () => p.innerText('#nowq'), S = () => p.evaluate(() => JSON.parse(localStorage['codest-call-sheet-1']));
  await prepare(p, 'Jane Example', 'example.com'); const sheet = await p.textContent('.sheet'), prompt = await p.evaluate(() => __prompts.at(-1));
  check('shows news with a way to bring it up', /joins a payments scheme/.test(sheet) && /What does that change for your teams/.test(sheet));
  check('keeps sensitive news as background only', /don’t raise it/.test(sheet) && !/I read about the fine/.test(sheet));
  check('drops unrelated headlines and unsafe links', !/Unrelated|bad link/.test(prompt) && (await S()).brief.draft.news.length === 2);
  check('shows the company page', /The company/.test(sheet));
  await p.click('#tocall'); await p.click('#steps [data-step="1"]'); check('puts usable news in the script', /What does that change/.test(await p.innerText('.first')) && !/fine/.test(await p.innerText('.first')));
  await p.click('#steps [data-step="2"]'); check('has no note boxes in the way', !(await p.isVisible('#n-problem')));
  const one = await now(); check('starts with a question written for them', /stretched thinnest/.test(one), one);
  await p.click('[data-asked]'); const two = await now(); check('moves to the next question', two !== one && await p.isChecked('#q-blocked-x2'));
  await p.click('[data-heard]:has-text("The scheme eats our capacity")'); check('follows up on what this person said', /hand over first/.test(await now()));
  check('drops follow-ups with claims we can’t make', !(await p.locator('[data-heard]:has-text("Trust us")').count()));
  await p.click('[data-asked]'); check('returns to the main questions afterwards', await now() === two);
  await p.click('[data-heard]:has-text("Not enough people")'); check('follows up with the playbook question', /double the people/.test(await now()));
  await p.click('[data-asked]'); check('then asks the second follow-up', /What are those people for/.test(await now()));
  check('keeps a note of what they said', (await S()).notes.cause === 'not enough people');
  await p.click('[data-heard]:has-text("Not enough people")'); check('a second tap undoes it', !(await S()).notes.cause && await now() === two);
  await p.click('#mynotes summary'); await p.fill('#n-cause', 'My own words'); await p.click('[data-heard]:has-text("It’s an old system")'); check('never overwrites typed notes', (await S()).notes.cause === 'My own words');
  await p.click('#steps [data-step="7"]'); check('uses it in the recap', /My own words/.test(await p.innerText('#say')));
  await p.goto(p.url().replace(/#.*/, '#wrapup')); await p.fill('#w-success', 'Fewer delays'); check('lets me fill gaps after the call', /Fewer delays/.test(await p.innerText('#mail')) && /Fewer delays/.test(await p.innerText('#pipe')));
  await p.reload(); await p.click('nav a[href="#call"]'); await p.click('#steps [data-step="2"]'); check('remembers what they said', await p.getAttribute('[data-heard]:has-text("It’s an old system")', 'aria-pressed') === 'true');
  const wide = []; for (const w of [360, 720]) { const q = await open({}, undefined, w); await q.click('nav a[href="#call"]'); for (let i = 0; i < 8; i++) { await q.click(`#steps [data-step="${i}"]`); if (!(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth))) wide.push([w, i]); } } check('fits a phone and a tablet', !wide.length, wide);
});
