// Settings come from the environment. The server won't start with missing or weak ones.
module.exports = (env = process.env) => {
  const problems = [], people = new Map();
  for (const part of (env.ACCESS_CODES || '').split(',').map(x => x.trim()).filter(Boolean)) {
    const i = part.indexOf(':'), name = part.slice(0, i).trim().toLowerCase(), code = part.slice(i + 1).trim();
    if (i < 1 || !/^[a-z0-9_-]{2,30}$/.test(name)) problems.push('ACCESS_CODES: write each person as name:code, with a short name in plain letters.');
    else if (code.length < 16) problems.push(`ACCESS_CODES: the code for ${name} needs at least 16 characters.`);
    else people.set(name, code);
  }
  if (!people.size && !problems.length) problems.push('ACCESS_CODES is empty, so nobody could log in.');
  if ((env.SESSION_SECRET || '').length < 32) problems.push('SESSION_SECRET needs at least 32 characters.');
  if (!env.ANTHROPIC_API_KEY) problems.push('ANTHROPIC_API_KEY is missing.');
  const limit = env.DAILY_AI_CALLS === undefined ? 100 : Number(env.DAILY_AI_CALLS);
  if (!Number.isInteger(limit) || limit < 0) problems.push('DAILY_AI_CALLS must be a whole number. Use 0 for no limit.');
  if (problems.length) throw new Error('Can’t start:\n- ' + problems.join('\n- '));
  return {people, limit, secret: env.SESSION_SECRET, port: Number(env.PORT) || 3000, secure: env.NODE_ENV === 'production', model: env.MODEL || 'claude-opus-5-6',
    monidKey: env.MONID_API_KEY || '', monidUrl: env.MONID_URL || 'https://api.monid.ai', crmToken: env.PIPEDRIVE_API_TOKEN || '', crmUrl: env.PIPEDRIVE_URL || 'https://api.pipedrive.com/api/v2', database: env.DATABASE_URL || ''};
};
