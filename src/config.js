import 'dotenv/config';
const e = process.env;
export const cfg = {
  botToken: e.BOT_TOKEN, botUsername: e.BOT_USERNAME || 'krag_bot', appName: e.BOT_APP_NAME || 'miner',
  webappUrl: (e.WEBAPP_URL || '').replace(/\/$/, ''), webhook: e.WEBHOOK === 'true',
  supabaseUrl: e.SUPABASE_URL, supabaseKey: e.SUPABASE_SERVICE_KEY,
  adminToken: e.ADMIN_TOKEN, port: +e.PORT || 3000, devMode: e.DEV_MODE === 'true',
  minWithdraw: +e.MIN_WITHDRAW || 10000, keepPct: +e.KEEP_PCT || 25, refPct: +e.REF_PCT || 5,
  jettonMaster: e.JETTON_MASTER || '', tonapiKey: e.TONAPI_KEY || '',
};
for (const k of ['botToken', 'supabaseUrl', 'supabaseKey', 'adminToken'])
  if (!cfg[k]) { console.error(`Missing env var for ${k}. Copy .env.example to .env`); process.exit(1); }
