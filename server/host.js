// Runs in the browser. Gives the page the same functions Claude gives it, backed by this server.
{
  const send = async (path, body, signal, method = 'POST') => { let r; try { r = await fetch(path, {method, signal, headers: body ? {'content-type': 'application/json'} : {}, body: body && JSON.stringify(body)}); } catch { throw {code: signal?.aborted ? 'cancelled' : 'unavailable'}; } if (r.status === 401) { location.href = '/login'; throw {code: 'session_expired'}; } const j = await r.json().catch(() => ({error: 'upstream_error'})); if (j.error) throw {code: j.error}; return j; };
  const sample = () => Promise.reject({code: 'capability_removed'});
  sample.limits = async () => ({webSearch: {maxSearches: 8}});
  sample.json = async (prompt, o = {}) => (await send('/api/ask', {prompt, web: !!o.webSearch}, o.signal)).value;
  const mcp = {callTool: async (server, tool, input, o = {}) => ({payload: server === 'MONID' ? await send('/api/lookup', {endpoint: input.endpoint, input: input.input}, o.signal) : await send('/api/crm', {tool, input}, o.signal)})};
  const db = {collection: () => ({
    doc: id => ({set: v => send('/api/calls/' + encodeURIComponent(id), v, undefined, 'PUT'), delete: () => send('/api/calls/' + encodeURIComponent(id), null, undefined, 'DELETE')}),
    onSnapshot(next) { let last = ''; const pull = async () => { if (document.hidden) return; try { const rows = (await send('/api/calls', null, undefined, 'GET')).calls, now = JSON.stringify(rows.map(r => [r.id, r.t])); if (now !== last) { last = now; next({metadata: {fromCache: false}, docs: rows.map(r => ({id: r.id, data: () => r}))}); } } catch {} }; pull(); setInterval(pull, 20000); document.addEventListener('visibilitychange', pull); }
  })};
  const me = send('/api/me', null, undefined, 'GET');
  window.claude = {hosted: true, use: async name => { const m = await me; return {sample: m.ai ? sample : null, mcp, db: m.saves ? db : null, user: {id: async () => m.name}}[name] ?? null; }};
}
