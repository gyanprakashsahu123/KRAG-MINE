// Live KRG/TON quote from STON.fi (read-only). Swaps are executed on STON.fi itself, never in this app.
const { env, route } = require('../lib/core');
const PTON = process.env.TON_ASSET || 'EQBnGWMCf3-FZZq1W4IWcWiGAc3PHuZ0_H-7sad2oY00o83S'; // STON.fi's address for TON, which its site now calls GRAM (override with TON_ASSET if STON.fi's docs say otherwise)
module.exports = route(async ({ body }) => {
  const from = body.from === 'KRG' ? 'KRG' : 'TON', amt = Number(body.amount); if (!(amt > 0) || amt > 1e12) throw new Error('BAD_AMOUNT');
  if (!process.env.JETTON_MASTER) throw new Error('NOT_LISTED');
  const cxy = env('JETTON_MASTER'), dec = Number(process.env.JETTON_DECIMALS || 9);
  const [o, a, od, ad] = from === 'TON' ? [PTON, cxy, 9, dec] : [cxy, PTON, dec, 9];
  const u = new URL('/v1/swap/simulate', process.env.STONFI_API || 'https://api.ston.fi');
  u.searchParams.set('offer_address', o); u.searchParams.set('ask_address', a);
  u.searchParams.set('units', BigInt(Math.round(amt * 10 ** od)).toString()); u.searchParams.set('slippage_tolerance', '0.01'); u.searchParams.set('dex_v2', 'true'); // new pools live on STON.fi DEX v2
  const r = await fetch(u, { method: 'POST' });
  if (!r.ok) { console.error('STON.fi simulate failed:', r.status, (await r.text()).slice(0, 400), '| offer', o, '| ask', a); throw new Error('MARKET_UNAVAILABLE'); }
  const j = await r.json(), out = Number(j.ask_units) / 10 ** ad; if (!(out > 0)) { console.error('STON.fi returned no amount:', JSON.stringify(j).slice(0, 400)); throw new Error('MARKET_UNAVAILABLE'); }
  return { from, amount: amt, out, min: Number(j.min_ask_units) / 10 ** ad, impact: Number(j.price_impact || 0), fee: Number(j.fee_units || 0) / 10 ** ad,
    price: from === 'TON' ? amt / out : out / amt, // TON per 1 KRG
    link: `https://app.ston.fi/swap?chartVisible=false&ft=${from === 'TON' ? 'GRAM' : cxy}&tt=${from === 'TON' ? cxy : 'GRAM'}&fa=${amt}` };
});
