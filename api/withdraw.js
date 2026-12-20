const { db, rpc, getState, refreshOnchain, tg, env, route } = require('../lib/core');
const { friendly } = require('../lib/ton');
const fmt = n => Math.round(Number(n)).toLocaleString('en-US');
module.exports = route(async ({ uid, body }) => {
  if (!process.env.JETTON_MASTER) throw new Error('WITHDRAW_DISABLED'); // nothing to pay out before the token exists
  const amt = Number(body.amount); if (!(amt > 0) || !isFinite(amt)) throw new Error('BAD_AMOUNT');
  await refreshOnchain(uid, 0, true); // always judge the 25% rule on a FRESH on-chain balance
  const id = await rpc('request_withdrawal', { uid, amt }); // rules + deduction happen atomically in SQL
  const state = await getState(uid), { data: p } = await db().from('profiles').select('telegram_id,username,first_name,wallet_address').eq('id', uid).single();
  const text = `💸 Withdrawal request #${id}\n\nUser: ${p.username ? '@' + p.username : p.first_name} (ID ${p.telegram_id})\nAmount: ${fmt(amt)} KRG (no fee)\nWallet: ${friendly(p.wallet_address)}\nOn-chain holding: ${fmt(state.profile.onchain_balance)} KRG\nLevel: ${state.profile.level}\n\nSend the KRG manually, then tap Success.`;
  try {
    await tg('sendMessage', { chat_id: Number(env('ADMIN_TELEGRAM_ID')), text, reply_markup: { inline_keyboard: [[{ text: '✅ Success', callback_data: `wd:ok:${id}` }, { text: '❌ Reject', callback_data: `wd:no:${id}` }]] } });
  } catch (e) { await rpc('fail_withdrawal', { wid: id }); throw new Error('ADMIN_UNAVAILABLE'); } // never leave an un-notified request locking the user's funds
  return { id, state: await getState(uid) };
});
