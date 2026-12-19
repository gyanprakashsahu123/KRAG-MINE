import { sb } from './db.js';
export async function ensureUser(tu, start) {
  const { data: ex } = await sb.from('users').select('*').eq('id', tu.id).maybeSingle();
  if (ex) {
    const p = {}, un = tu.username || null;
    if (ex.username !== un) p.username = un;
    if (tu.first_name && ex.first_name !== tu.first_name) p.first_name = tu.first_name;
    if (tu.photo_url && ex.photo_url !== tu.photo_url) p.photo_url = tu.photo_url;
    if (Object.keys(p).length) { await sb.from('users').update(p).eq('id', tu.id); Object.assign(ex, p); }
    return ex;
  }
  let ref = null;
  const m = /^ref_(\d+)$/.exec(start || '');
  if (m && +m[1] !== tu.id) {
    const { data: r } = await sb.from('users').select('id').eq('id', +m[1]).maybeSingle();
    if (r) ref = r.id;
  }
  const { data, error } = await sb.from('users').insert({
    id: tu.id, username: tu.username || null, first_name: tu.first_name || null,
    photo_url: tu.photo_url || null, referrer_id: ref, lang: tu.language_code === 'ru' ? 'ru' : 'en',
  }).select().single();
  if (error) { const { data: again } = await sb.from('users').select('*').eq('id', tu.id).single(); return again; }
  return data;
}
