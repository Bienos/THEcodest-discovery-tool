// Saved calls. Every query is limited to the logged-in person.
module.exports = async url => {
  if (!url) return null;
  const {Pool} = require('pg'), db = new Pool({connectionString: url, max: 5});
  db.on('error', e => console.error(JSON.stringify({database: e.code || 'error'})));
  await db.query('create table if not exists calls (person text not null, id text not null, t bigint not null, label text not null, s text not null, primary key (person, id))');
  return {
    list: async who => (await db.query('select id, t, label, s from calls where person = $1 order by t desc limit 2000', [who])).rows.map(r => ({...r, t: Number(r.t)})),
    save: (who, id, c) => db.query('insert into calls (person, id, t, label, s) values ($1, $2, $3, $4, $5) on conflict (person, id) do update set t = excluded.t, label = excluded.label, s = excluded.s where calls.t <= excluded.t', [who, id, c.t, c.label, c.s]),
    remove: (who, id) => db.query('delete from calls where person = $1 and id = $2', [who, id]),
    close: () => db.end()
  };
};
