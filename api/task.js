const { db, rpc, getState, isMember, route } = require('../lib/core');
module.exports = route(async ({ uid, body }) => {
  const id = String(body.id || ''), { data: t } = await db().from('tasks').select('*').eq('id', id).eq('active', true).maybeSingle();
  if (!t) throw new Error('NO_TASK');
  if (t.kind === 'telegram') { // verified through the Bot API (bot must be an admin of the channel/group)
    const { data: p } = await db().from('profiles').select('telegram_id').eq('id', uid).single();
    if (!(await isMember(t.target, p.telegram_id))) throw new Error('NOT_VERIFIED');
  } // kind 'link' is honor-based: there is no way to verify an external click
  return { reward: await rpc('claim_task', { uid, tid: id }), state: await getState(uid) };
});
