const { rpc, getState, route } = require('../lib/core');
const { accrue } = require('../lib/mining');
module.exports = route(async ({ uid }) => {
  const { amt, bal } = await accrue(uid); // reads the wallet's real balance history from the chain
  const amount = await rpc('claim_amt', { uid, amt, bal });
  return { amount, state: await getState(uid) };
});
