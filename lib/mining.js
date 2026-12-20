/* Transfer-time mining: each slice of the mining window is paid at the level the wallet really held at that time. */
const { db } = require('./core'); const { jettonBalance } = require('./ton');
const DEC = () => 10 ** Number(process.env.JETTON_DECIMALS || 9);
async function transfers(owner, fromSec) {
  if (!process.env.JETTON_MASTER) return [];
  const u = new URL('/api/v3/jetton/transfers', process.env.TON_API_BASE || 'https://toncenter.com');
  Object.entries({ owner_address: owner, jetton_master: process.env.JETTON_MASTER, start_utime: Math.floor(fromSec), limit: 200, sort: 'asc' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: process.env.TONCENTER_API_KEY ? { 'X-API-Key': process.env.TONCENTER_API_KEY } : {} });
  if (!r.ok) throw new Error('CHAIN_UNAVAILABLE');
  return ((await r.json()).jetton_transfers || []).filter(t => !t.transaction_aborted);
}
function calc({ pend, from, now, bal, tr, rate, own, dec, floor }) {
  const delta = t => (String(t.destination).toUpperCase() === own ? 1 : 0) * Number(t.amount) / dec - (String(t.source).toUpperCase() === own ? 1 : 0) * Number(t.amount) / dec;
  if (tr.length >= 200) return pend + rate(Math.min(bal, floor)) * (now - from) / 36e5; // too many transfers to replay: pay at the lower balance
  let b = Math.max(0, bal - tr.reduce((a, t) => a + delta(t), 0)), prev = from, total = 0;
  for (const t of tr) { const at = Math.min(now, Math.max(from, t.transaction_now * 1e3)); total += rate(b) * (at - prev) / 36e5; b = Math.max(0, b + delta(t)); prev = at; }
  return pend + total + rate(b) * (now - prev) / 36e5;
}
async function accrue(uid) {
  const { data: p, error } = await db().from('profiles').select('wallet_address,mining_pending,mining_since,mining_paid_at,onchain_balance').eq('id', uid).single();
  if (error) throw new Error(error.message);
  const pend = Number(p.mining_pending);
  if (!p.mining_paid_at || !p.wallet_address) return { amt: p.mining_paid_at ? pend : 0, bal: 0 };
  const [{ data: lv }, { data: cf }] = await Promise.all([db().from('levels').select('hold,daily').order('hold'), db().from('config').select('value').eq('key', 'max_mining_hours').single()]);
  const rate = b => { let d = lv[0].daily; for (const l of lv) if (Number(l.hold) <= b) d = l.daily; return Number(d) / 24; };
  const now = Date.now(), from = Math.max(Date.parse(p.mining_since), now - Number(cf.value) * 36e5), bal = await jettonBalance(p.wallet_address);
  const tr = await transfers(p.wallet_address, from / 1e3);
  return { amt: calc({ pend, from, now, bal, tr, rate, own: String(p.wallet_address).toUpperCase(), dec: DEC(), floor: Number(p.onchain_balance) }), bal };
}
module.exports = { accrue, calc };
