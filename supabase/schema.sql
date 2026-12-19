-- KRAG mining bot: run this whole file in Supabase > SQL Editor

create table if not exists users (
  id bigint primary key,                       -- Telegram user id
  username text, first_name text, photo_url text,
  lang text not null default 'en',
  balance numeric(20,4) not null default 0,
  total_mined numeric(20,4) not null default 0,
  from_tasks numeric(20,4) not null default 0,
  from_refs numeric(20,4) not null default 0,
  withdrawn numeric(20,4) not null default 0,
  claims_count int not null default 0,
  wallet_address text, wallet_verified boolean not null default false,
  wallet_hold numeric(20,4) not null default 0,
  fee_paid boolean not null default false,     -- mining fee paid (admin toggles); referral bonus needs it
  referrer_id bigint references users(id),
  last_claim_at timestamptz not null default now(),
  checkin_day int not null default 0, last_checkin date,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists users_wallet_uq on users(wallet_address) where wallet_address is not null;
create index if not exists users_ref_idx on users(referrer_id);
create index if not exists users_mined_idx on users(total_mined desc);

create table if not exists levels (level int primary key, hold numeric not null, reward numeric not null);

create table if not exists tasks (
  id serial primary key, title text not null, reward numeric not null,
  url text, chat_id text,                      -- chat_id (@channel or -100...) = membership is verified by the bot
  sort int not null default 0, active boolean not null default true
);
create table if not exists user_tasks (
  user_id bigint references users(id), task_id int references tasks(id),
  created_at timestamptz not null default now(), primary key (user_id, task_id)
);

create table if not exists operations (
  id bigserial primary key, user_id bigint not null references users(id),
  type text not null,                          -- claim | task | checkin | invite | withdraw | refund | adjust
  amount numeric(20,4) not null, meta jsonb, created_at timestamptz not null default now()
);
create index if not exists ops_user_idx on operations(user_id, created_at desc);

create table if not exists withdrawals (
  id bigserial primary key, user_id bigint not null references users(id),
  amount numeric(20,4) not null, address text not null,
  status text not null default 'pending',      -- pending | paid | rejected
  tx_hash text, note text,
  created_at timestamptz not null default now(), resolved_at timestamptz
);
create table if not exists settings (key text primary key, value jsonb not null);

-- ---------- seed ----------
insert into levels values (1,0,600),(2,116,690),(3,533,854),(4,1300,1066),(5,2447,1317),
 (6,3999,1602),(7,5972,1918),(8,8383,2260),(9,11245,2629),(10,14572,3021) on conflict do nothing;
-- Levels 11..300 are a PLACEHOLDER curve. Replace with your real table.
do $$ declare l int; h numeric := 14572; r numeric := 3021; dh numeric := 3327; dr numeric := 392;
begin
  if not exists (select 1 from levels where level = 11) then
    for l in 11..300 loop dh := dh*1.025; dr := dr*0.99; h := h+dh; r := r+dr;
      insert into levels values (l, round(h), round(r)); end loop;
  end if;
end $$;
insert into tasks(title,reward,sort,active) values
 ('Join KRAG group',200,1,false),('Join KRAG news channel',200,2,false),('Join payout channel',200,3,false)
 on conflict do nothing;  -- inactive: set url + chat_id in /admin, then activate
insert into settings values ('price','0.00169117'),('price_history','[]'),('dex_url','"https://dedust.io"') on conflict do nothing;

-- ---------- atomic game logic ----------
create or replace function claim(p_user bigint, p_ref_pct numeric) returns jsonb language plpgsql as $$
declare u users%rowtype; lv levels%rowtype; secs numeric; amt numeric; bonus numeric;
begin
  select * into u from users where id = p_user for update;
  if not found then return jsonb_build_object('ok',false,'error','user_not_found'); end if;
  select * into lv from levels where hold <= u.wallet_hold order by level desc limit 1;
  secs := least(extract(epoch from (now()-u.last_claim_at)), 86400);
  amt := round(lv.reward/86400*secs, 4);
  if amt < 0.01 then return jsonb_build_object('ok',false,'error','nothing_to_claim'); end if;
  update users set balance=balance+amt, total_mined=total_mined+amt, claims_count=claims_count+1, last_claim_at=now() where id=p_user;
  insert into operations(user_id,type,amount) values (p_user,'claim',amt);
  if u.referrer_id is not null and u.fee_paid then
    bonus := round(amt*p_ref_pct/100, 4);
    update users set balance=balance+bonus, from_refs=from_refs+bonus where id=u.referrer_id;
    insert into operations(user_id,type,amount,meta) values (u.referrer_id,'invite',bonus,jsonb_build_object('from',p_user));
  end if;
  return jsonb_build_object('ok',true,'amount',amt);
end $$;

create or replace function checkin(p_user bigint) returns jsonb language plpgsql as $$
declare u users%rowtype; today date := (now() at time zone 'utc')::date; d int; rw numeric[] := array[10,20,30,40,50,60,100];
begin
  select * into u from users where id = p_user for update;
  if not found then return jsonb_build_object('ok',false,'error','user_not_found'); end if;
  if u.last_checkin = today then return jsonb_build_object('ok',false,'error','already_checked_in'); end if;
  if u.last_checkin = today-1 then d := (u.checkin_day % 7)+1; else d := 1; end if;
  update users set checkin_day=d, last_checkin=today, balance=balance+rw[d], from_tasks=from_tasks+rw[d] where id=p_user;
  insert into operations(user_id,type,amount,meta) values (p_user,'checkin',rw[d],jsonb_build_object('day',d));
  return jsonb_build_object('ok',true,'day',d,'amount',rw[d]);
end $$;

create or replace function complete_task(p_user bigint, p_task int) returns jsonb language plpgsql as $$
declare t tasks%rowtype; n int;
begin
  select * into t from tasks where id=p_task and active;
  if not found then return jsonb_build_object('ok',false,'error','task_not_found'); end if;
  perform 1 from users where id=p_user for update;
  insert into user_tasks(user_id,task_id) values (p_user,p_task) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok',false,'error','already_done'); end if;
  update users set balance=balance+t.reward, from_tasks=from_tasks+t.reward where id=p_user;
  insert into operations(user_id,type,amount,meta) values (p_user,'task',t.reward,jsonb_build_object('title',t.title));
  return jsonb_build_object('ok',true,'amount',t.reward);
end $$;

create or replace function request_withdrawal(p_user bigint, p_amount numeric, p_min numeric, p_keep_pct numeric) returns jsonb language plpgsql as $$
declare u users%rowtype; wid bigint;
begin
  select * into u from users where id=p_user for update;
  if not found then return jsonb_build_object('ok',false,'error','user_not_found'); end if;
  if u.wallet_address is null or not u.wallet_verified then return jsonb_build_object('ok',false,'error','wallet_required'); end if;
  if p_amount < p_min then return jsonb_build_object('ok',false,'error','below_min'); end if;
  if u.balance < p_amount then return jsonb_build_object('ok',false,'error','insufficient'); end if;
  if u.wallet_hold < p_amount*p_keep_pct/100 then return jsonb_build_object('ok',false,'error','hold_too_low'); end if;
  update users set balance=balance-p_amount where id=p_user;
  insert into withdrawals(user_id,amount,address) values (p_user,p_amount,u.wallet_address) returning id into wid;
  insert into operations(user_id,type,amount,meta) values (p_user,'withdraw',-p_amount,jsonb_build_object('id',wid));
  return jsonb_build_object('ok',true,'id',wid);
end $$;

create or replace function resolve_withdrawal(p_id bigint, p_status text, p_tx text, p_note text) returns jsonb language plpgsql as $$
declare w withdrawals%rowtype;
begin
  select * into w from withdrawals where id=p_id for update;
  if not found or w.status <> 'pending' then return jsonb_build_object('ok',false,'error','not_pending'); end if;
  if p_status = 'paid' then
    update users set withdrawn=withdrawn+w.amount where id=w.user_id;
  elsif p_status = 'rejected' then
    update users set balance=balance+w.amount where id=w.user_id;
    insert into operations(user_id,type,amount,meta) values (w.user_id,'refund',w.amount,jsonb_build_object('id',p_id));
  else return jsonb_build_object('ok',false,'error','bad_status'); end if;
  update withdrawals set status=p_status, tx_hash=p_tx, note=p_note, resolved_at=now() where id=p_id;
  return jsonb_build_object('ok',true,'user_id',w.user_id,'amount',w.amount);
end $$;

create or replace function adjust_balance(p_user bigint, p_amount numeric, p_note text) returns void language plpgsql as $$
begin
  update users set balance=balance+p_amount where id=p_user;
  insert into operations(user_id,type,amount,meta) values (p_user,'adjust',p_amount,jsonb_build_object('note',p_note));
end $$;

create or replace function global_stats() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'miners',(select count(*) from users),
    'mined',(select coalesce(sum(total_mined),0) from users),
    'wallets',(select count(*) from users where wallet_verified),
    'withdrawn',(select coalesce(sum(withdrawn),0) from users),
    'top',(select coalesce(jsonb_agg(t),'[]'::jsonb) from (
       select coalesce(username,first_name,id::text) as name, total_mined from users order by total_mined desc limit 10) t));
$$;

-- ---------- security: only the server (service_role) may touch data ----------
alter table users enable row level security;       alter table levels enable row level security;
alter table tasks enable row level security;       alter table user_tasks enable row level security;
alter table operations enable row level security;  alter table withdrawals enable row level security;
alter table settings enable row level security;
revoke all on all functions in schema public from public, anon, authenticated;
