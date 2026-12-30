require('./harness')('pipedrive', async ({open, check, Store}) => {
  const find = async p => { await p.click('#crmwrap summary'); await p.fill('#crmq', 'example'); await p.press('#crmq', 'Enter'); await p.waitForTimeout(200); };
  const st = new Store(), p = await open({}, st); await find(p);
  check('lists people at the company', await p.locator('#crmres li').count() === 3);
  for (let i = 0; i < 3; i++) await p.locator('[data-pick]').first().click();
  await p.waitForFunction(() => [...document.querySelectorAll('#calls li')].filter(l => /: ready/.test(l.textContent)).length === 3);
  check('prepares a queue of three', true);
  await p.waitForTimeout(1500); check('saves each one privately', st.docs.size === 3 && await p.evaluate(() => __path) === 'data/users/u1', st.docs.size);
  const moved = await open({crmOrg: 'Exact Former Employer'}); await find(moved); await moved.locator('[data-pick]').first().click(); await moved.waitForFunction(() => /: ready/.test(document.querySelector('#calls')?.textContent || '')); await moved.click('[data-open]');
  check('warns when someone has moved company', /may have moved/.test(await moved.innerText('.note')));
  const off = await open({Pipedrive: 'server_not_connected'}); await find(off); check('says when Pipedrive isn’t connected', /isn’t connected/.test(await off.innerText('#crmres')));
  const cap = await open({usage: 1}); await find(cap); for (let i = 0; i < 2; i++) await cap.locator('[data-pick]').first().click(); await cap.waitForTimeout(700);
  check('stops the queue at a usage limit', await cap.evaluate(() => __calls.filter(x => x === 'draft').length) === 1);
});
