require('./harness')('failures', async ({open, prepare, check}) => {
  const status = async (o, who, co) => { const p = await open(o); await prepare(p, who, co); return [await p.locator('.sheet').count(), await p.innerText('#status')]; };
  const [credit, noMonid, noWeb, usage, name, bad] = await Promise.all([status({noCredit: 1}, 'Jane Example', 'example.com'), status({MONID: 'needs_reauth'}, undefined, 'example.com'), status({webFails: 1}), status({usage: 1}), status({}, 'Jane Example', ''), status({}, 'https://www.linkedin.com/feed/', '')]);
  check('works without MONID credit when there is a website', credit[0] === 1, credit);
  check('says when MONID needs reconnecting', noMonid[0] === 1 && /reconnect MONID/.test(noMonid[1]), noMonid);
  check('works without web search', noWeb[0] === 1 && /news and hiring/.test(noWeb[1]), noWeb);
  check('explains a usage limit', usage[0] === 0 && /usage limit/.test(usage[1]), usage);
  check('asks for more than a name', /more than a name/.test(name[1]), name);
  check('explains a wrong LinkedIn link', /isn’t a profile/.test(bad[1]), bad);
  const p = await open({slow: 1500}); await p.fill('#s-name', 'linkedin.com/in/jane-example'); await p.click('#research'); await p.waitForTimeout(200); await p.click('#stop'); await p.waitForTimeout(150);
  check('can be stopped', /Stopped/.test(await p.innerText('#status')) && await p.isEnabled('#research'));
});
