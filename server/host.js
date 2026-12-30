// Runs in the browser. Gives the page the same functions Claude gives it, backed by this server.
{
  const send = async (path, body, signal, method = 'POST') => { let r; try { r = await fetch(path, {method, signal, headers: body ? {'content-type': 'application/json'} : {}, body: body && JSON.stringify(body)}); } catch { throw {code: signal?.aborted ? 'cancelled' : 'unavailable'}; } if (r.status === 401) { location.href = '/login'; throw {code: 'session_expired'}; } const j = await r.json().catch(() => ({error: 'upstream_error'})); if (j.error) throw {code: j.error}; return j; };
  const sample = () => Promise.reject({code: 'capability_removed'});
  sample.limits = async () => ({webSearch: {maxSearches: 8}});
  sample.json = async (prompt, o = {}) => (await send('/api/ask', {prompt, web: !!o.webSearch}, o.signal)).value;
  const mcp = {callTool: async (server, tool, input, o = {}) => ({payload: server === 'MONID' ? await send('/api/lookup', {endpoint: input.endpoint, input: input.input}, o.signal) : await send('/api/crm', {tool, input}, o.signal)})};
  const db = {collection: () => ({
    doc: id => ({set: v => send('/api/calls/' + encodeURIComponent(id), v, undefined, 'PUT'), delete: () => send('/api/calls/' + encodeURIComponent(id), null, undefined, 'DELETE')}),
    onSnapshot(next) {
      let last = '', busy = false; const have = new Map();
      const pull = async () => {
        if (document.hidden || busy) return; busy = true;
        try {
          const index = (await send('/api/calls', null, undefined, 'GET')).calls, now = JSON.stringify(index);
          if (now !== last) {
            // Contents only for what's new or changed.
            const need = index.filter(r => have.get(r.id)?.t !== r.t).map(r => r.id);
            for (let i = 0; i < need.length; i += 25) for (const r of (await send('/api/calls?ids=' + need.slice(i, i + 25).join(','), null, undefined, 'GET')).calls) have.set(r.id, r);
            const ids = new Set(index.map(r => r.id)); for (const id of have.keys()) if (!ids.has(id)) have.delete(id);
            last = now; next({metadata: {fromCache: false}, docs: [...have.values()].map(r => ({id: r.id, data: () => r}))});
          }
        } catch {} busy = false;
      };
      pull(); setInterval(pull, 20000); document.addEventListener('visibilitychange', pull);
    }
  })};
  const me = send('/api/me', null, undefined, 'GET');
  // The database can connect after the page opens, so keep asking until it has.
  const ready = me.then(async m => { while (m.soon) { await new Promise(r => setTimeout(r, 15000)); m = await send('/api/me?again', null, undefined, 'GET').catch(() => m); } return m.saves ? db : null; });
  window.claude = {hosted: true, use: async name => { if (name === 'db') return ready; const m = await me; return {sample: m.ai ? sample : null, mcp, user: {id: async () => m.name}}[name] ?? null; }};
}
