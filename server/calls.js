// Saved calls. Every query is limited to the logged-in person. If the database can't be reached, the site still runs and keeps trying.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
// What Postgres stores instead of a password. It can check the password, but nobody can get the password back from it.
const fingerprint = password => {
  const salt = crypto.randomBytes(16), salted = crypto.pbkdf2Sync(password, salt, 4096, 32, 'sha256'), mac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
  return `SCRAM-SHA-256$4096:${salt.toString('base64')}$${crypto.createHash('sha256').update(mac(salted, 'Client Key')).digest('base64')}:${mac(salted, 'Server Key').toString('base64')}`;
};
const options = (url, password) => { const u = new URL(url), supabase = /\.supabase\.(com|co)$/.test(u.hostname);
  return {host: u.hostname, port: Number(u.port) || 5432, user: decodeURIComponent(u.username), password: password || decodeURIComponent(u.password), database: u.pathname.slice(1) || 'postgres', max: 4, connectionTimeoutMillis: 10000, query_timeout: 15000,
    ...(supabase ? {ssl: {ca: fs.readFileSync(path.join(__dirname, 'supabase-ca.crt'))}} : /sslmode=(require|verify)/.test(u.search) && {ssl: true})}; };
module.exports = (url, password, retry = 60000) => {
  if (!url) return null;
  const {Pool} = require('pg'); let db = null, timer = null, closed = false, told = false;
  // Supabase runs two sets of connection servers, and a project lives on one of them.
  const urls = [url, url.replace(/@aws-([01])-/, (_, n) => `@aws-${1 - n}-`)].filter((x, i, a) => a.indexOf(x) === i);
  const connect = async () => {
    for (const x of urls) {
      const pool = new Pool(options(x, password)); pool.on('error', e => console.error(JSON.stringify({database: e.code || 'error'})));
      try {
        if (!(await pool.query("select to_regclass('calls') as t")).rows[0].t) await pool.query('create table calls (person text not null, id text not null, t bigint not null, label text not null, s text not null, primary key (person, id))');
        if (closed) return pool.end(); db = pool; return console.log(JSON.stringify({database: 'connected'}));
      } catch (e) { pool.end().catch(() => {}); console.error(JSON.stringify({database: 'not connected', code: e.code, reason: String(e.message).slice(0, 120)})); }
    }
    if (password && !told) { told = true; console.log(JSON.stringify({database: 'fingerprint for the login', value: fingerprint(password)})); }
    if (!closed) { timer = setTimeout(connect, retry); timer.unref(); }
  };
  const first = connect();
  return {
    first, get ready() { return !!db; },
    // Which calls exist, without their contents, so the page fetches only what changed.
    index: async who => (await db.query('select id, t from calls where person = $1 order by t desc limit 5000', [who])).rows.map(r => ({id: r.id, t: Number(r.t)})),
    get: async (who, ids) => (await db.query('select id, t, label, s from calls where person = $1 and id = any($2)', [who, ids])).rows.map(r => ({...r, t: Number(r.t)})),
    save: (who, id, c) => db.query('insert into calls (person, id, t, label, s) values ($1, $2, $3, $4, $5) on conflict (person, id) do update set t = excluded.t, label = excluded.label, s = excluded.s where calls.t <= excluded.t', [who, id, c.t, c.label, c.s]),
    remove: (who, id) => db.query('delete from calls where person = $1 and id = $2', [who, id]),
    close: () => { closed = true; clearTimeout(timer); return db?.end(); }
  };
};
module.exports.fingerprint = fingerprint;
