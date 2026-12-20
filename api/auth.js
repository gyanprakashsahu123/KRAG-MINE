const { env, rpc, signJwt, checkInitData, getState, refreshOnchain, route } = require('../lib/core');
module.exports = route(async ({ body }) => {
  const d = checkInitData(String(body.initData || ''), env('BOT_TOKEN'));
  if (!d) throw new Error('INVALID_TELEGRAM_AUTH');
  const m = /^ref_(\d+)$/.exec(d.start_param || '');
  const uid = await rpc('upsert_user', { tid: d.user.id, uname: d.user.username || '', fname: d.user.first_name || '', ref_tid: m ? Number(m[1]) : null });
  await refreshOnchain(uid, 5); // holding is re-read from the chain every time the app opens
  return { token: signJwt(uid), state: await getState(uid) };
}, { auth: false });
