// LinkedIn through MONID and people through Pipedrive. Both are read-only, and only the calls the page needs are possible.
const LOOKUPS = {'/linkedin.profile': ['anyapi', .01, .005], '/linkedin.profile_posts_thin': ['anyapi', .02, .006], '/linkedin.company': ['anyapi', .01, .003], '/linkedin/company-posts': ['litescrape', .01], '/google.search': ['anyapi', .005, .003], '/google.news': ['anyapi', .005, .002]};
const json = async (url, opts, ms) => { let r; try { r = await fetch(url, {...opts, redirect: 'error', signal: AbortSignal.timeout(ms)}); } catch { throw {code: 'server_unavailable'}; } if (r.status === 401 || r.status === 403) throw {code: 'needs_reauth'}; if (r.status === 429) throw {code: 'rate_limited'}; const body = await r.json().catch(() => null); return {status: r.status, body}; };
module.exports = ({monidKey, monidUrl, crmToken, crmUrl}) => ({
  known: endpoint => Object.hasOwn(LOOKUPS, endpoint),
  async lookup(endpoint, input) {
    if (!monidKey) throw {code: 'server_not_connected'};
    const [provider, maxCost, cap] = Object.hasOwn(LOOKUPS, endpoint) ? LOOKUPS[endpoint] : []; if (!provider) throw {code: 'bad_request'};
    let send;
    if (endpoint === '/google.search') { const query = String(input?.body?.query || ''); if (!/^site:linkedin\.com\/(in|company) [^\n:]{2,150}$/.test(query)) throw {code: 'bad_request'}; send = {body: {query, requireDirectLinks: true, max_cost_usd: cap}}; }
    else if (endpoint === '/google.news') { const query = String(input?.body?.query || ''); if (!/^"[^"\n]{2,80}" [^\n]{2,160}$/.test(query)) throw {code: 'bad_request'}; send = {body: {query, timeframe: input.body.timeframe === '3y' ? '3y' : '1y', limit: 20, max_cost_usd: cap}}; }
    else if (cap) { const url = String(input?.body?.url || ''); if (!/^https:\/\/www\.linkedin\.com\/(in|company)\/[^\/?#\s]{1,200}\/?$/.test(url)) throw {code: 'bad_request'}; send = {body: {url, max_cost_usd: cap, ...(endpoint.endsWith('posts_thin') && {pages: 1})}}; }
    else { const company = String(input?.queryParams?.company || ''); if (!/^[a-z0-9][a-z0-9-]{0,99}$/i.test(company)) throw {code: 'bad_request'}; send = {queryParams: {company, limit: 8}}; }
    const headers = {authorization: `Bearer ${monidKey}`, 'content-type': 'application/json'};
    let {status, body: run} = await json(`${monidUrl}/v1/run`, {method: 'POST', headers, body: JSON.stringify({provider, endpoint, input: send, maxCost})}, 7e4);
    for (let i = 0; i < 20 && ['READY', 'RUNNING', 'STOPPING'].includes(run?.status) && /^\w+$/.test(run.runId); i++) { await new Promise(r => setTimeout(r, 2500)); ({status, body: run} = await json(`${monidUrl}/v1/runs/${run.runId}`, {headers}, 2e4)); }
    if (status === 402 || run?.status === 'BLOCKED') return {status: 'BLOCKED'};
    const good = run?.status === 'COMPLETED' && (run.outcome ? run.outcome === 'SUCCEEDED' : (run.providerResponse?.httpStatus || 200) < 300);
    return {status: run?.status || 'FAILED', outcome: good ? 'SUCCEEDED' : 'FAILED', output: good ? run.output : null};
  },
  async crm(tool, i = {}) {
    if (!crmToken) throw {code: 'server_not_connected'};
    const term = String(i.term || '').slice(0, 100), num = v => { const n = Number(v); if (!Number.isInteger(n) || n < 1) throw {code: 'bad_request'}; return n; }, q = o => '?' + new URLSearchParams(o);
    const path = {searchPersons: () => '/persons/search' + q({term, fields: 'name', limit: 20}), searchOrganization: () => '/organizations/search' + q({term, fields: 'name', limit: 3}), getPersons: () => '/persons' + q({org_id: num(i.org_id), limit: 50, custom_fields: 'de06e8d4d856a411f545e9fba3173e58b860519a'}), getOrganization: () => `/organizations/${num(i.id)}`};
    if (!Object.hasOwn(path, tool)) throw {code: 'bad_request'};
    const {status, body} = await json(crmUrl + path[tool](), {headers: {'x-api-token': crmToken}}, 2e4); if (status !== 200 || !body?.success) throw {code: 'server_unavailable'};
    return {success: true, data: body.data};
  }
});
