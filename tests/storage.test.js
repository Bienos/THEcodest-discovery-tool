require('./harness')('storage', async ({open, prepare, check, Store, url}) => {
  const st = new Store(), a = await open({}, st); await prepare(a); await a.waitForTimeout(1500);
  const b = await open({}, st); await b.click('[data-open]'); await b.goto(url + '#call'); await b.click('#steps [data-step="2"]');
  const w = st.writes; await b.click('#mynotes summary'); await b.locator('#n-problem').pressSequentially('typed on another device', {delay: 5}); await b.waitForTimeout(1500);
  check('groups typing into one save', st.writes - w === 1, st.writes - w);
  await a.goto(url + '#call'); await a.click('#steps [data-step="2"]'); check('syncs notes between devices', await a.inputValue('#n-problem') === 'typed on another device');
  await a.waitForTimeout(1500);
  await b.click('nav a[href="#people"]'); await b.click('[data-del]'); await b.waitForTimeout(200); check('removes a call everywhere', st.docs.size === 0); await b.click('#undo'); await b.waitForTimeout(1500); check('undo brings it back', st.docs.size === 1);
  const full = new Store(), f = await open({}, full); await prepare(f); await f.waitForTimeout(1500); full.fail = 'quota_exceeded'; await f.click('#tocall'); await f.click('#steps [data-step="2"]'); await f.click('#mynotes summary'); await f.fill('#n-problem', 'x'); await f.waitForTimeout(1500);
  check('says when storage is full', /full/.test(await f.locator('.sync').first().innerText()));
  const none = await open({noDb: 1}); await prepare(none); await none.waitForTimeout(1300); await none.reload(); await none.waitForTimeout(200);
  check('still saves in the browser without a database', await none.locator('.sheet').count() === 1);
});
