// Called every minute by Supabase: finishes checks for users who closed the app.
const { db, env } = require('../lib/core');
const { finishCheck } = require('../lib/withdrawals');
module.exports = async (req, res) => {
  try {
    if (req.headers['x-cron-secret'] !== env('CRON_SECRET')) return res.status(401).end();
    const { data, error } = await db().from('withdrawals').select('id').eq('status', 'Checking').lte('check_after', new Date().toISOString()).order('check_after').limit(5);
    if (error) throw new Error(error.message);
    for (const w of data) await finishCheck(w.id).catch(e => console.error('check', w.id, e.message));
    res.status(200).json({ ok: true });
  } catch (e) { console.error(e); res.status(500).end(); }
};
