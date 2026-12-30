// Opening the site, or pressing New person, must never leave the last person in the form.
require('./harness')('new person', async ({open, prepare, check, url}) => {
  const p = await open(), form = q => q.evaluate(() => [document.querySelector('#s-name').value, document.querySelector('#s-url').value, document.querySelector('#s-paste').value].join('|'));
  check('starts empty', await form(p) === '||' && !(await p.locator('[data-new]').count()));
  await p.click('.paste summary'); await p.fill('#s-paste', 'Old notes'); await prepare(p, 'Jane Example', 'example.com'); check('says who is open', /Jane Example/.test(await p.innerText('#now')));
  await p.reload(); check('keeps the open sheet on a refresh', await p.locator('.sheet').count() === 1);
  await p.click('[data-new]'); check('New person clears every field', await form(p) === '||' && !(await p.locator('.sheet').count()), await form(p));
  check('puts the cursor in the name box', await p.evaluate(() => document.activeElement.id) === 's-name'); check('keeps the last person in the list', /Jane Example/.test(await p.innerText('#calls')));
  await p.waitForTimeout(200); await p.fill('#s-name', 'Sam Sample'); await p.fill('#s-url', 'example.com'); check('doesn’t touch the saved person', /Jane Example/.test(await p.innerText('#calls')));
  await p.locator('#calls li', {hasText: 'Jane Example'}).locator('[data-open]').click(); check('opens a saved person again', /Jane Example/.test(await p.innerText('.sheet h2')));
  await p.click('nav a[href="#call"]'); await p.waitForTimeout(1200); const c = p.context();
  const visit = async hash => { const q = await c.newPage(); await q.goto(url + hash); await q.waitForTimeout(250); return q; };
  const v = await visit('#prep'); check('a new visit starts with an empty form', await form(v) === '||' && !(await v.locator('.sheet').count()) && /Jane Example/.test(await v.innerText('#calls')), await form(v));
  await p.click('#run'); const w = await visit('#prep'); check('a new visit doesn’t lose a call that’s under way', await w.locator('.sheet').count() === 1);
});
