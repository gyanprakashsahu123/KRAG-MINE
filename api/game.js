// Plinko and Mines. All randomness and payouts are decided here, never in the browser.
const crypto = require('crypto');
const { db, rpc, getState, route } = require('../lib/core');
const MIN = 10, MAX = 1000, MAXWIN = 10000, RTP = 0.97; // 3% house edge
const HM = { low: 1.8, mid: 3, high: 1.8 }; // High/Low payouts (edit here)
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const fl = (seed, i) => parseInt(sha(seed + ':' + i).slice(0, 8), 16) / 2 ** 32;
const bit = (seed, i) => parseInt(sha(seed + ':' + i).slice(0, 2), 16) & 1;
const bet = b => { b = Math.floor(Number(b)); if (!(b >= MIN && b <= MAX)) throw new Error('BAD_BET'); return b; };
const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };

function plinkoMults(n, risk) {
  const [s, p] = { low: [3, 2], med: [30, 3], high: [300, 4] }[risk] || (() => { throw new Error('BAD_BET'); })();
  const raw = Array.from({ length: n + 1 }, (_, k) => 0.3 + s * Math.pow(Math.abs(k - n / 2) / (n / 2), p));
  const ev = raw.reduce((a, r, k) => a + r * C(n, k) / 2 ** n, 0);
  return raw.map(r => Math.round(r * RTP / ev * 100) / 100);
}
const minesMult = (m, k) => { let x = RTP; for (let i = 0; i < k; i++) x *= (25 - i) / (25 - m - i); return Math.round(x * 100) / 100; };
const view = (r, extra) => ({ open: r.status === 'open', bet: r.bet, m: r.state.m, picked: r.state.picked, mult: minesMult(r.state.m, r.state.picked.length), next: minesMult(r.state.m, r.state.picked.length + 1), ...extra });
async function open(uid) { const { data } = await db().from('game_rounds').select('*').eq('user_id', uid).eq('game', 'mines').eq('status', 'open').maybeSingle(); return data; }
const pay = (b, mult) => Math.min(Math.floor(b * mult * 100) / 100, MAXWIN);

module.exports = route(async ({ uid, body }) => {
  const a = body.action, rows = Number(body.rows);
  if (!['plinko_table', 'mines_state'].includes(a)) { // one game request per 0.4 s per user
    const { data: ok } = await db().from('profiles').update({ last_game_at: new Date().toISOString() }).eq('id', uid).or(`last_game_at.is.null,last_game_at.lt.${new Date(Date.now() - 400).toISOString()}`).select('id');
    if (!ok || !ok.length) throw new Error('TOO_FAST');
  }
  if (a === 'plinko_table') return { mults: plinkoMults([8, 12, 16].includes(rows) ? rows : 12, body.risk) };
  if (a === 'plinko') {
    if (![8, 12, 16].includes(rows)) throw new Error('BAD_BET');
    const b = bet(body.bet), seed = crypto.randomBytes(16).toString('hex'), path = Array.from({ length: rows }, (_, i) => bit(seed, i));
    const k = path.reduce((x, y) => x + y, 0), mult = plinkoMults(rows, body.risk)[k], payout = pay(b, mult);
    await rpc('game_instant', { uid, g: 'plinko', amt: b, pay: payout, sd: seed, st: { rows, risk: body.risk, path, k } });
    return { path, bucket: k, mult, payout, seed, state: await getState(uid) };
  }
  if (a === 'hilo') {
    const b = bet(body.bet), pick = body.pick; if (!HM[pick]) throw new Error('BAD_BET');
    const seed = crypto.randomBytes(16).toString('hex'), result = Math.floor(fl(seed, 0) * 101), side = result < 50 ? 'low' : result === 50 ? 'mid' : 'high';
    const mult = side === pick ? HM[pick] : 0, payout = pay(b, mult);
    await rpc('game_instant', { uid, g: 'hilo', amt: b, pay: payout, sd: seed, st: { pick, result } });
    return { result, mult, payout, win: payout > 0, seed, state: await getState(uid) };
  }
  if (a === 'mines_state') { const r = await open(uid); return { rd: r ? view(r) : null }; }
  if (a === 'mines_start') {
    const b = bet(body.bet), m = Math.floor(Number(body.mines)); if (!(m >= 1 && m <= 24)) throw new Error('BAD_BET');
    const seed = crypto.randomBytes(16).toString('hex'), mines = [...Array(25).keys()].sort((x, y) => sha(seed + ':' + x).localeCompare(sha(seed + ':' + y))).slice(0, m);
    await rpc('game_start', { uid, g: 'mines', amt: b, sd: seed, st: { m, mines, picked: [] } });
    return { rd: view(await open(uid)), state: await getState(uid) };
  }
  const r = await open(uid); if (!r) throw new Error('NO_ROUND');
  if (a === 'mines_pick') {
    const t = Math.floor(Number(body.tile)); if (!(t >= 0 && t < 25) || r.state.picked.includes(t)) throw new Error('BAD_BET');
    if (r.state.mines.includes(t)) {
      await rpc('game_settle', { rid: r.id, uid, pay: 0, stat: 'lost', st: r.state });
      return { rd: { open: false, won: false, bet: r.bet, m: r.state.m, picked: [...r.state.picked, t], mines: r.state.mines, seed: r.seed, payout: 0 }, state: await getState(uid) };
    }
    const st = { ...r.state, picked: [...r.state.picked, t] };
    if (st.picked.length === 25 - st.m) { const p = pay(r.bet, minesMult(st.m, st.picked.length)); await rpc('game_settle', { rid: r.id, uid, pay: p, stat: 'won', st }); return { rd: { open: false, won: true, bet: r.bet, m: st.m, picked: st.picked, mines: st.mines, seed: r.seed, payout: p }, state: await getState(uid) }; }
    await db().from('game_rounds').update({ state: st }).eq('id', r.id).eq('status', 'open');
    return { rd: view({ ...r, state: st }), state: await getState(uid) };
  }
  if (a === 'mines_cash') {
    if (!r.state.picked.length) throw new Error('BAD_BET');
    const p = pay(r.bet, minesMult(r.state.m, r.state.picked.length));
    await rpc('game_settle', { rid: r.id, uid, pay: p, stat: 'won', st: r.state });
    return { rd: { open: false, won: true, bet: r.bet, m: r.state.m, picked: r.state.picked, mines: r.state.mines, seed: r.seed, payout: p }, state: await getState(uid) };
  }
  throw new Error('BAD_BET');
});
module.exports.plinkoMults = plinkoMults;
