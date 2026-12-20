const { rpc, getState, refreshOnchain, route } = require('../lib/core');
module.exports = route(async ({ uid }) => {
  await refreshOnchain(uid, 300); // level/speed must reflect the verified on-chain balance
  const amount = await rpc('claim_mining', { uid });
  return { amount, state: await getState(uid) };
});
