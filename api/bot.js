// Telegram webhook for the admin bot. Only handles the Success / Reject buttons, only from ADMIN_TELEGRAM_ID.
const { env, rpc, tg } = require('../lib/core');
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return res.status(405).end();
    if (req.headers['x-telegram-bot-api-secret-token'] !== env('TG_WEBHOOK_SECRET')) return res.status(401).end();
    const q = (req.body || {}).callback_query, admin = Number(env('ADMIN_TELEGRAM_ID'));
    const m = q && q.from.id === admin && q.message && q.message.chat.id === admin && /^wd:(ok|no):(\d+)$/.exec(q.data || '');
    if (m) {
      const ok = m[1] === 'ok', wid = Number(m[2]); let note;
      try { await rpc(ok ? 'complete_withdrawal' : 'fail_withdrawal', ok ? { wid, hash: null } : { wid }); note = ok ? '✅ SUCCESS — marked as paid' : '❌ REJECTED — balance refunded'; }
      catch (e) { note = e.message === 'NOT_PENDING' ? 'ℹ️ Already processed' : null; if (!note) throw e; }
      await tg('answerCallbackQuery', { callback_query_id: q.id, text: note });
      if (!note.startsWith('ℹ️')) await tg('editMessageText', { chat_id: admin, message_id: q.message.message_id, text: q.message.text + '\n\n' + note, reply_markup: { inline_keyboard: [] } });
    }
  } catch (e) { console.error(e); }
  res.status(200).json({ ok: true }); // always 200 once authenticated, so Telegram doesn't retry-storm
};
