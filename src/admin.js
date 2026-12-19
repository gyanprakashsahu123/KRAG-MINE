import express from 'express';
import { sb } from './db.js';
import { adminMw } from './auth.js';
import { notify } from './bot.js';

export const admin = express.Router();
admin.use(adminMw);
const h = (fn) => (req, res) => fn(req, res).catch((e) => { console.error(e); res.status(500).json({ error: e.message }); });

admin.get('/overview', h(async (req, res) => {
  const { data: s } = await sb.rpc('global_stats');
  const { count } = await sb.from('withdrawals').select('id', { count: 'exact', head: true }).eq('status', 'pending');
  res.json({ ...s, pending: count || 0 });
}));

admin.get('/withdrawals', h(async (req, res) => {
  const { data } = await sb.from('withdrawals').select('*, users(username,first_name)')
    .eq('status', req.query.status || 'pending').order('created_at', { ascending: false }).limit(200);
  res.json(data || []);
}));
admin.post('/withdrawals/:id', h(async (req, res) => {
  const { status, tx_hash, note } = req.body;
  const { data } = await sb.rpc('resolve_withdrawal', { p_id: +req.params.id, p_status: status, p_tx: tx_hash || null, p_note: note || null });
  if (!data?.ok) return res.status(400).json({ error: data?.error || 'failed' });
  notify(data.user_id, status === 'paid'
    ? `✅ Your withdrawal of ${data.amount} KRG was paid.${tx_hash ? '\nTx: ' + tx_hash : ''}`
    : `❌ Your withdrawal of ${data.amount} KRG was rejected and refunded.${note ? '\nReason: ' + note : ''}`);
  res.json(data);
}));

admin.get('/users', h(async (req, res) => {
  const q = String(req.query.q || '').trim();
  let r = sb.from('users').select('*').order('created_at', { ascending: false }).limit(50);
  if (/^\d+$/.test(q)) r = r.eq('id', +q); else if (q) r = r.or(`username.ilike.%${q.replace(/[,%()]/g, '')}%,wallet_address.eq.${q.replace(/[,()]/g, '')}`);
  const { data } = await r; res.json(data || []);
}));
admin.post('/users/:id', h(async (req, res) => {
  const id = +req.params.id, b = req.body, p = {};
  for (const k of ['fee_paid', 'banned']) if (typeof b[k] === 'boolean') p[k] = b[k];
  if (b.wallet_hold !== undefined) p.wallet_hold = Math.max(0, Number(b.wallet_hold) || 0);
  if (Object.keys(p).length) await sb.from('users').update(p).eq('id', id);
  if (Number(b.balance_delta)) await sb.rpc('adjust_balance', { p_user: id, p_amount: Number(b.balance_delta), p_note: b.note || 'admin' });
  res.json({ ok: true });
}));

admin.get('/tasks', h(async (req, res) => { const { data } = await sb.from('tasks').select('*').order('sort'); res.json(data || []); }));
admin.post('/tasks', h(async (req, res) => {
  const { id, title, reward, url, chat_id, sort, active } = req.body;
  const row = { title, reward: Number(reward), url: url || null, chat_id: chat_id || null, sort: Number(sort) || 0, active: !!active };
  const r = id ? await sb.from('tasks').update(row).eq('id', id) : await sb.from('tasks').insert(row);
  res.json({ ok: !r.error, error: r.error?.message });
}));
admin.delete('/tasks/:id', h(async (req, res) => {
  await sb.from('user_tasks').delete().eq('task_id', +req.params.id);
  await sb.from('tasks').delete().eq('id', +req.params.id); res.json({ ok: true });
}));

admin.post('/price', h(async (req, res) => {
  const price = Number(req.body.price); if (!(price > 0)) return res.status(400).json({ error: 'bad price' });
  const { data } = await sb.from('settings').select('value').eq('key', 'price_history').single();
  const hist = [...(data?.value || []), { t: Date.now(), p: price }].slice(-60);
  await sb.from('settings').upsert([{ key: 'price', value: String(price) }, { key: 'price_history', value: hist }]);
  if (req.body.dex_url) await sb.from('settings').upsert({ key: 'dex_url', value: req.body.dex_url });
  res.json({ ok: true });
}));
