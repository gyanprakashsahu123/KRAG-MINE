# KRAG Miner – Telegram mini app + bot + backend

Stack: Node.js 18+ · Express · grammY (bot) · Supabase (Postgres) · vanilla JS mini app · TON Connect.

## What it does
Mining accrual and 24h claim with wallet-hold levels · daily 7-day check-in · join-channel tasks (verified by the bot) ·
referrals (5% of friends' claims, paid once the friend's `fee_paid` is true) · TON wallet connect ·
withdrawal requests (min 10,000 KRG, keep 25% in wallet) approved/paid manually in `/admin` · stats · RU/EN.
All balance changes are atomic Postgres functions in `supabase/schema.sql`.

## Setup
1. **Supabase**: create a project → SQL Editor → run `supabase/schema.sql`. Copy *Project URL* and the **service_role** key.
2. **BotFather**: `/newbot` → token. Then `/newapp` → pick the bot, set the **short name** (e.g. `miner`) and your HTTPS URL.
3. `cp .env.example .env` and fill it in. `npm install && npm start`.
4. Deploy on any host with HTTPS (Render, Railway, Fly, VPS + Caddy/nginx). Set `WEBAPP_URL` to the public URL.
   Polling mode (`WEBHOOK=false`) needs one always-on instance; use `WEBHOOK=true` for serverless-style hosts.
5. Open `https://YOUR_URL/admin`, log in with `ADMIN_TOKEN`.

## Admin
- **Withdrawals**: pay the user manually from your wallet, then press *Paid* (add the tx hash) — the user gets a bot message. *Reject* refunds the balance.
- **Users**: toggle `fee paid` (this is what unlocks the referrer's 5%), ban, adjust balance, set wallet hold.
- **Tasks**: seeded tasks are inactive. Set URL + chat ID (bot must be admin in that chat), tick Active.
- **Price**: updates the market card and chart.

## Local testing without Telegram
Set `DEV_MODE=true`, open `http://localhost:3000/?dev=12345` (any numeric id). Never enable this in production.

## Things to know
- **Levels 11–300** in the SQL are a placeholder curve; replace rows in the `levels` table with your real values.
- **Wallet hold**: set `JETTON_MASTER` (and optionally `TONAPI_KEY`) to read the KRG jetton balance via tonapi.io. Without it, hold stays 0 unless you set it in the admin panel, so everyone stays at level 1.
- **Wallet verification** trusts the address from TON Connect (no `ton_proof` signature check). Add ton_proof before real payouts if you want cryptographic ownership proof.
- Mining fee payment is not automatic: you mark `fee paid` per user in the admin panel.
- Tasks without a chat ID complete on click.
