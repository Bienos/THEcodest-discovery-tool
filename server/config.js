// Settings come from the environment. The server won't start with missing or weak ones.
module.exports = (env = process.env) => {
  const problems = [], people = new Map();
  for (const part of (env.ACCESS_CODES || '').split(',').map(x => x.trim()).filter(Boolean)) {
    const i = part.indexOf(':'), name = part.slice(0, i).trim().toLowerCase(), code = part.slice(i + 1).trim();
    if (i < 1 || !/^[a-z0-9_-]{2,30}$/.test(name)) problems.push('ACCESS_CODES: write each person as name:code, with a short name in plain letters.');
    else if (code.length < 12) problems.push(`ACCESS_CODES: the code for ${name} needs at least 12 characters.`);
    else people.set(name, code);
  }
  // Or one setting per person, such as CODE_PAT, so Render can make up the code itself.
  for (const [key, value] of Object.entries(env)) { const m = /^CODE_([A-Z0-9_]{2,30})$/.exec(key), code = (value || '').trim(); if (!m) continue; if (code.length < 12) problems.push(`${key} needs at least 12 characters.`); else people.set(m[1].toLowerCase(), code); }
  if (!people.size && !problems.length) problems.push('There are no access codes, so nobody could log in. Add CODE_YOURNAME or ACCESS_CODES.');
  if ((env.SESSION_SECRET || '').length < 12) problems.push('SESSION_SECRET needs at least 12 characters.');
  const limit = env.DAILY_AI_CALLS === undefined ? 100 : Number(env.DAILY_AI_CALLS);
  if (!Number.isInteger(limit) || limit < 0) problems.push('DAILY_AI_CALLS must be a whole number. Use 0 for no limit.');
  if (problems.length) throw new Error('Can’t start:\n- ' + problems.join('\n- '));
  return {ai: !!env.ANTHROPIC_API_KEY, people, limit, secret: [env.SESSION_SECRET, env.ANTHROPIC_API_KEY, env.MONID_API_KEY].join('|'), port: Number(env.PORT) || 3000, secure: env.NODE_ENV === 'production', model: env.MODEL || 'claude-opus-5-6',
    monidKey: env.MONID_API_KEY || '', monidUrl: env.MONID_URL || 'https://api.monid.ai', crmToken: env.PIPEDRIVE_API_TOKEN || '', crmUrl: env.PIPEDRIVE_URL || 'https://api.pipedrive.com/api/v2', database: env.DATABASE_URL || '', databasePassword: env.DATABASE_PASSWORD || ''};
};
