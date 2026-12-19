import express from 'express';
import { sb } from './db.js';
import { cfg } from './config.js';
import { bot } from './bot.js';
import { levelFor, nextLevel, allLevels } from './levels.js';
import { fetchHold } from './ton.js';

export const api = express.Router();
const RW = [10, 20, 30, 40, 50, 60, 100];
const MSG = {
  nothing_to_claim: 'Nothing to claim yet', already_checked_in: 'Already checked in today', task_not_found: 'Task not found',
  already_done: 'Task already completed', wallet_required: 'Connect your wallet first',
  below_min: `Minimum withdrawal is ${cfg.minWithdraw} KRG`, insufficient: 'Not enough balance',
  hold_too_low: `Keep at least ${cfg.keepPct}% of the amount in your wallet`, user_not_found: 'User not found',
};
const err = (s, m) => Object.assign(new Error(m), { status: s });
const h = (fn) => (req, res) => fn(req, res).catch((e) => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'server_error' });
});
const ok = (d) => { if (!d?.ok) throw err(400, MSG[d?.error] || 'Request failed'); return d; };
const sum = (rows) => (rows || []).reduce((a, r) => a + Number(r.amount), 0);
const ymd = (d) => d.toISOString().slice(0, 10);

function ckState(u) {
  const today = ymd(new Date()), yest = ymd(new Date(Date.now() - 864e5));
  const done = u.last_checkin === today;
  const day = done ? u.checkin_day : u.last_checkin === yest ? (u.checkin_day % 7) + 1 : 1;
  return { day, done, rewards: RW };
}

api.get('/me', h(async (req, res) => {
  const u = req.user, lv = levelFor(u.wallet_hold);
  const secs = Math.min((Date.now() - new Date(u.last_claim_at)) / 1000, 86400);
  const { data: c } = await sb.from('operations').select('amount').eq('user_id', u.id).eq('type', 'claim')
    .gte('created_at', new Date(Date.now() - 864e5).toISOString());
  res.json({
    user: u, level: lv, next: nextLevel(lv),
    mining: { reward: lv.reward, rate: lv.reward / 86400, accrued: (lv.reward / 86400) * secs, claimed24: sum(c) },
    checkin: ckState(u),
    cfg: { minWithdraw: cfg.minWithdraw, keepPct: cfg.keepPct, refPct: cfg.refPct,
      refLink: `https://t.me/${cfg.botUsername}/${cfg.appName}?startapp=ref_${u.id}` },
  });
}));

api.post('/claim', h(async (req, res) => {
  const { data } = await sb.rpc('claim', { p_user: req.user.id, p_ref_pct: cfg.refPct });
  res.json(ok(data));
}));

api.post('/checkin', h(async (req, res) => {
  const { data } = await sb.rpc('checkin', { p_user: req.user.id });
  res.json(ok(data));
}));

api.get('/tasks', h(async (req, res) => {
  const { data: ts } = await sb.from('tasks').select('id,title,reward,url').eq('active', true).order('sort');
  const { data: dn } = await sb.from('user_tasks').select('task_id').eq('user_id', req.user.id);
  const done = new Set((dn || []).map((x) => x.task_id));
  res.json({ tasks: (ts || []).map((t) => ({ ...t, done: done.has(t.id) })), checkin: ckState(req.user) });
}));

api.post('/tasks/:id/verify', h(async (req, res) => {
  const { data: t } = await sb.from('tasks').select('*').eq('id', +req.params.id).eq('active', true).maybeSingle();
  if (!t) throw err(404, 'Task not found');
  if (t.chat_id) {
    let okMember = false;
    try { const m = await bot.api.getChatMember(t.chat_id, req.user.id); okMember = ['member', 'administrator', 'creator'].includes(m.status); } catch {}
    if (!okMember) throw err(400, 'You have not joined yet');
  }
  const { data } = await sb.rpc('complete_task', { p_user: req.user.id, p_task: t.id });
  res.json(ok(data));
}));

api.get('/friends', h(async (req, res) => {
  const u = req.user;
  const { data: list } = await sb.from('users').select('username,first_name,fee_paid,created_at')
    .eq('referrer_id', u.id).order('created_at', { ascending: false }).limit(100);
  const { count } = await sb.from('users').select('id', { count: 'exact', head: true }).eq('referrer_id', u.id);
  res.json({ invited: count || 0, verified: (list || []).filter((f) => f.fee_paid).length, earned: u.from_refs, list: list || [] });
}));

api.get('/stats', h(async (req, res) => { const { data } = await sb.rpc('global_stats'); res.json(data); }));

api.get('/ops', h(async (req, res) => {
  const map = { claim: ['claim'], task: ['task', 'checkin'], invite: ['invite'], withdraw: ['withdraw', 'refund'] };
  let q = sb.from('operations').select('type,amount,created_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(50);
  if (map[req.query.type]) q = q.in('type', map[req.query.type]);
  const { data } = await q; res.json(data || []);
}));

api.get('/levels', h(async (req, res) => res.json(allLevels().slice(0, 30))));

api.get('/market', h(async (req, res) => {
  const { data } = await sb.from('settings').select('*').in('key', ['price', 'price_history', 'dex_url']);
  const s = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  res.json({ price: Number(s.price || 0), history: s.price_history || [], dex: s.dex_url });
}));

api.post('/lang', h(async (req, res) => {
  const lang = req.body.lang === 'ru' ? 'ru' : 'en';
  await sb.from('users').update({ lang }).eq('id', req.user.id); res.json({ ok: true });
}));

const ADDR = /^([A-Za-z0-9_-]{48}|-?\d:[0-9a-fA-F]{64})$/;
async function refreshHold(u) {
  const hold = await fetchHold(u.wallet_address);
  if (hold !== null) await sb.from('users').update({ wallet_hold: hold }).eq('id', u.id);
}
api.post('/wallet', h(async (req, res) => {
  const address = String(req.body.address || '');
  if (!ADDR.test(address)) throw err(400, 'Invalid TON address');
  const { data: taken } = await sb.from('users').select('id').eq('wallet_address', address).neq('id', req.user.id).maybeSingle();
  if (taken) throw err(400, 'This wallet is linked to another account');
  await sb.from('users').update({ wallet_address: address, wallet_verified: true }).eq('id', req.user.id);
  await refreshHold({ ...req.user, wallet_address: address });
  res.json({ ok: true });
}));
api.post('/wallet/refresh', h(async (req, res) => {
  if (!req.user.wallet_address) throw err(400, MSG.wallet_required);
  await refreshHold(req.user); res.json({ ok: true });
}));
api.post('/wallet/disconnect', h(async (req, res) => {
  await sb.from('users').update({ wallet_address: null, wallet_verified: false, wallet_hold: 0 }).eq('id', req.user.id);
  res.json({ ok: true });
}));

api.post('/withdraw', h(async (req, res) => {
  const amount = Number(req.body.amount);
  if (!(amount > 0)) throw err(400, 'Enter an amount');
  if (req.user.wallet_address) await refreshHold(req.user);
  const { data } = await sb.rpc('request_withdrawal', { p_user: req.user.id, p_amount: amount, p_min: cfg.minWithdraw, p_keep_pct: cfg.keepPct });
  res.json(ok(data));
}));
