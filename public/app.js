const tw = window.Telegram?.WebApp; tw?.ready(); tw?.expand();
tw?.setHeaderColor?.('#06080c'); tw?.setBackgroundColor?.('#06080c');
const DEV = new URLSearchParams(location.search).get('dev');
const IC = {mine:'<path d="M14 4l6 6-3 1-9 9-4-4 9-9zM14 4l-3-1"/>',tasks:'<path d="M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"/>',friends:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M17 5a3 3 0 010 6M22 20c0-3-2-5-4-5.5"/>',profile:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',stats:'<path d="M6 20V10M12 20V4M18 20v-7"/>',earn:'<path d="M14 4l6 6-3 1-9 9-4-4 9-9z"/>',q:'<path d="M3 17l6-6 4 4 8-9"/>',b:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM7 6H4v1a3 3 0 003 3M17 6h3v1a3 3 0 01-3 3"/>',shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>'};
const ic = (k, w) => `<svg viewBox="0 0 24 24" ${w ? `style="width:${w}px"` : ''}>${IC[k]}</svg>`;
const I18 = {ru:{Mine:'Майнинг',Tasks:'Задания',Friends:'Друзья',Profile:'Профиль',Stats:'Статистика',Balance:'Баланс','Wallet hold':'В кошельке','Claimed in 24h':'Собрано за 24ч',Accrued:'Накоплено',Claim:'Собрать',Earn:'Доход',Qualify:'Уровень',Build:'Холд',Levels:'Уровни',Invite:'Пригласить',Copy:'Копировать',Language:'Язык',Wallet:'Кошелёк',Statistics:'Статистика','Withdraw funds':'Вывод средств','Operations history':'История операций','Daily check-in':'Ежедневный бонус',Go:'Перейти',Check:'Проверить',Withdraw:'Вывести','Connect wallet':'Подключить кошелёк',Disconnect:'Отключить','Top miners':'Топ майнеров'}};
let lang = 'en', tab = 'mine', S = null, opened = {}, tc, rid = 0;
const t = s => (I18[lang] || {})[s] || s;
const f = n => Number(n).toLocaleString('en-US', {maximumFractionDigits: 0});
const f2 = n => Number(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short = a => a ? a.slice(0, 4) + '…' + a.slice(-4) : '';
const $ = id => document.getElementById(id);

async function api(p, body) {
  const r = await fetch('/api' + p, {method: body ? 'POST' : 'GET',
    headers: {'Content-Type': 'application/json', Authorization: 'tma ' + (tw?.initData || ''), ...(DEV ? {'x-dev-user': DEV} : {})},
    body: body ? JSON.stringify(body) : undefined});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Error');
  return j;
}
async function load() { S = await api('/me'); S.t0 = Date.now(); S.acc0 = S.mining.accrued; lang = S.user.lang || 'en'; }
const acc = () => Math.min(S.mining.reward, S.acc0 + S.mining.rate * (Date.now() - S.t0) / 1000);
const act = async (fn, ok) => { try { const r = await fn(); if (ok) toast(ok(r)); await load(); render(); } catch (e) { toast(e.message); } };

function topbar() {
  const u = S.user;
  return `<div class="top"><div class="who"><div class="av" ${u.photo_url ? `style="background-image:url('${esc(u.photo_url)}')"` : ''}><i></i></div><div><b>${u.username ? '@' + esc(u.username) : esc(u.first_name)}</b><small>ID ${u.id}<span class="lv">Lvl ${S.level.level}</span></small></div></div><button class="pill" onclick="wal()">${ic('shield')}${u.wallet_address ? short(u.wallet_address) : t('Connect wallet')}</button></div>`;
}
const NV = [['mine','Mine'],['tasks','Tasks'],['friends','Friends'],['profile','Profile'],['stats','Stats']];
const nav = () => `<nav class="nav">${NV.map(n => `<button class="${n[0] == tab ? 'on' : ''}" onclick="tab='${n[0]}';render();scrollTo(0,0)">${ic(n[0])}${t(n[1])}</button>`).join('')}</nav>`;

async function render() {
  const my = ++rid;
  if (!S) return;
  let body = ''; try { body = await P[tab](); } catch (e) { body = `<div class="empty">${esc(e.message)}</div>`; }
  if (my !== rid) return;
  $('app').innerHTML = topbar() + '<div class="fd">' + body + '</div>' + nav();
  ring(); if (tab === 'mine') market();
}

const P = {
mine: () => { const u = S.user, m = S.mining, nx = S.next; return `
<div class="card"><span class="mu">${t('Balance')}</span><div class="bal"><img src="/logo.png"><b id="bal">${f2(u.balance)}</b><span>KRG</span></div><div class="g2"><div class="box"><span class="mu">${t('Wallet hold')}</span><b>${f2(u.wallet_hold)} KRG</b></div><div class="box"><span class="mu">${t('Claimed in 24h')}</span><b>${f2(m.claimed24)} KRG</b></div></div></div>
<div class="ring"><svg viewBox="0 0 100 100"><circle class="tick" cx="50" cy="50" r="49" fill="none"/><circle class="t" cx="50" cy="50" r="46"/><circle class="p" id="rg" cx="50" cy="50" r="46" stroke-dasharray="289" stroke-dashoffset="289"/><circle id="dot" r="3" fill="#fff" style="filter:drop-shadow(0 0 5px #F6CB7A) drop-shadow(0 0 10px #E8A64A)"/></svg><div class="in"><img src="/logo.png"><span class="mu">${t('Accrued')}</span><b class="n" id="acc">+0.0000</b><span class="mu" id="full"></span></div></div>
<button class="btn" onclick="claim()">${t('Claim')}</button>
<div class="g3" style="margin-bottom:12px"><div class="tile">${ic('earn')}<b>${t('Earn')}</b><span>${(m.rate * 3600).toFixed(2)}/h</span><small>KRG</small></div><div class="tile">${ic('q')}<b>${t('Qualify')}</b><span>${nx ? 'Lvl ' + nx.level : 'Max'}</span><small>${nx ? '+' + f(nx.hold) + ' KRG' : ''}</small></div><div class="tile">${ic('b')}<b>${t('Build')}</b><span>${f2(u.wallet_hold)}</span><small>Hold</small></div></div>
<div class="g2" style="margin-bottom:12px"><button class="btn s" onclick="lvs()">${t('Levels')}</button><button class="btn s" onclick="tab='tasks';render()">${t('Tasks')}</button></div>
<div class="card"><div class="row"><b>KRG · Market</b>${ic('q', 18)}</div><div class="price" id="px">…</div><svg id="ch" viewBox="0 0 300 80" style="width:100%;height:80px;stroke:var(--g);stroke-width:2"></svg><button class="btn s mt" id="dex">Buy on DEX</button></div>`; },

tasks: async () => { const d = await api('/tasks'), c = d.checkin;
  return `<h2>${t('Tasks')}</h2><div class="card"><div class="row"><b style="font-size:17px">${t('Daily check-in')}</b><span class="pill" style="padding:5px 10px">Day ${c.day} of 7</span></div><p class="mu mt">Rewards grow each consecutive day</p><div class="days">${c.rewards.map((r, i) => { const n = i + 1, dn = n < c.day || (n == c.day && c.done), td = n == c.day; return `<div class="dy ${dn ? 'dn' : td ? 'td' : ''}">${td ? '<span class="today">Today</span>' : ''}<b>Day ${n}</b><i>${dn ? '✓' : 'K'}</i>+${r}</div>`; }).join('')}</div>${c.done ? '<button class="btn done" style="margin:0">✓ Checked in</button>' : `<button class="btn" style="margin:0" onclick="cin()">Claim Day ${c.day} +${c.rewards[c.day - 1]}</button>`}<p class="mu mt" style="text-align:center">Miss a day, and the streak resets back to Day 1.</p></div>
<div class="card">${d.tasks.length ? d.tasks.map(k => `<div class="item"><div><b>${esc(k.title)}</b><div class="mu">+${f(k.reward)} KRG</div></div>${k.done ? '<span class="ok">✓</span>' : `<button class="go" onclick="goTask(${k.id},'${esc(k.url || '')}')">${opened[k.id] ? t('Check') : t('Go')}</button>`}</div>`).join('') : '<div class="empty">No tasks right now</div>'}</div>`; },

friends: async () => { const d = await api('/friends'), c = S.cfg;
  return `<div class="card"><div class="row"><b>${t('Friends')}</b>${ic('friends', 20)}</div><p class="mu mt">Invite friends: they mine, and you get ${c.refPct}% of their KRG claims for life. Counts once they pay the mining fee.</p><div class="g3 mt"><div class="box"><b>${d.invited}</b><span class="mu">Invited</span></div><div class="box"><b>${d.verified}</b><span class="mu">Verified</span></div><div class="box"><b>${f2(d.earned)}</b><span class="mu">Earned, KRG</span></div></div><div class="g2 mt"><button class="btn" style="margin:0;font-size:15px" onclick="share()">${t('Invite')}</button><button class="btn s" onclick="copy('${c.refLink}')">${t('Copy')}</button></div><p class="mu mt" style="text-align:center;word-break:break-all">${esc(c.refLink.replace('https://', ''))}</p></div>
<div class="card"><b>Income from claims</b><div class="box mt row" style="justify-content:flex-start"><b style="color:var(--g);font-size:22px">${c.refPct}%</b><span>Direct invites</span></div></div>
<div class="card"><div class="row"><b>Your friends</b><span class="mu">${d.invited}</span></div>${d.list.length ? d.list.map(x => `<div class="item"><span>${esc(x.username ? '@' + x.username : x.first_name)}</span><span class="${x.fee_paid ? 'ok' : 'mu'}">${x.fee_paid ? '✓ Verified' : 'Pending'}</span></div>`).join('') : `<div class="empty">${ic('friends', 40)}<br>You haven't invited anyone yet</div>`}</div>`; },

profile: () => { const u = S.user; return `<div class="card"><div class="row"><b>${t('Wallet')}</b>${u.wallet_verified ? '<span class="ok">✓ Verified</span>' : '<span class="mu">Not connected</span>'}</div><button class="btn s mt" style="width:100%" onclick="wal()">Manage wallet</button></div>
<div class="card"><div class="row"><b>${t('Statistics')}</b>${ic('q', 18)}</div><div class="g3 mt"><div class="box"><b>${f2(u.total_mined)}</b><span class="mu">Mined</span></div><div class="box"><b>${u.claims_count}</b><span class="mu">Claims</span></div><div class="box"><b>${f2(u.from_tasks)}</b><span class="mu">From tasks</span></div></div><div class="g2 mt"><div class="box"><b>${f2(u.from_refs)}</b><span class="mu">From referrals</span></div><div class="box"><b>${f2(u.withdrawn)}</b><span class="mu">Withdrawn</span></div></div></div>
<div class="card"><button class="item tl" onclick="wd()"><span>⬇ ${t('Withdraw funds')}</span><span>›</span></button><button class="item tl" onclick="ops('')"><span>⟲ ${t('Operations history')}</span><span>›</span></button></div>
<div class="card row"><span>${t('Language')}</span><span class="lang"><button class="${lang == 'ru' ? 'on' : ''}" onclick="setLang('ru')">RU</button><button class="${lang == 'en' ? 'on' : ''}" onclick="setLang('en')">EN</button></span></div>`; },

stats: async () => { const d = await api('/stats');
  return `<h2>${t('Stats')}</h2><div class="g2"><div class="card box"><span class="mu">Miners</span><b>${f(d.miners)}</b></div><div class="card box"><span class="mu">Mined, total</span><b>${f(d.mined)} KRG</b></div><div class="card box"><span class="mu">Verified wallets</span><b>${f(d.wallets)}</b></div><div class="card box"><span class="mu">Withdrawn</span><b>${f(d.withdrawn)} KRG</b></div></div><div class="card"><b>${t('Top miners')}</b>${d.top.map((x, i) => `<div class="item"><span>#${i + 1} ${esc(x.name)}</span><span class="ok">${f(x.total_mined)} KRG</span></div>`).join('')}</div>`; },
};

function ring() {
  if (!S) return; const g = $('rg'); if (!g) return;
  const a = acc(), p = Math.min(1, a / S.mining.reward);
  g.style.strokeDashoffset = 289 * (1 - p);
  const ang = Math.max(p, .004) * 2 * Math.PI, d = $('dot');
  d.setAttribute('cx', 50 + 46 * Math.cos(ang)); d.setAttribute('cy', 50 + 46 * Math.sin(ang));
  $('acc').textContent = '+' + a.toFixed(4);
  const left = (S.mining.reward - a) / S.mining.rate;
  $('full').textContent = left > 1 ? `Full in ${Math.floor(left / 3600)}h ${Math.floor(left % 3600 / 60)}m` : 'Full';
}
setInterval(ring, 1000);

async function market() {
  try {
    const m = await api('/market'); if (!$('px')) return;
    $('px').textContent = '$' + m.price.toFixed(8);
    const h = m.history.map(x => x.p);
    if (h.length > 1) { const mn = Math.min(...h), mx = Math.max(...h) || 1, r = (mx - mn) || 1;
      $('ch').innerHTML = `<path d="M${h.map((v, i) => (i * 300 / (h.length - 1)).toFixed(1) + ' ' + (70 - (v - mn) / r * 60).toFixed(1)).join('L')}"/>`; }
    $('dex').onclick = () => tw?.openLink ? tw.openLink(m.dex) : window.open(m.dex);
  } catch {}
}

function toast(m) { const e = $('tg'); e.textContent = m; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2200); }
function sheet(h) { $('sc').innerHTML = h; $('sh').classList.add('on'); }
function cl() { $('sh').classList.remove('on'); }
$('sh').onclick = e => { if (e.target == $('sh')) cl(); };
const hd = x => `<div class="row" style="margin-bottom:12px"><h2 style="margin:0">${x}</h2><button class="x" onclick="cl()">${ic('x', 16)}</button></div>`;

const claim = () => act(() => api('/claim', {}), r => '+' + Number(r.amount).toFixed(4) + ' KRG claimed');
const cin = () => act(() => api('/checkin', {}), r => `Day ${r.day} reward claimed! +${r.amount}`);
function goTask(id, url) {
  if (!opened[id]) { opened[id] = 1; if (url) (url.includes('t.me') && tw?.openTelegramLink ? tw.openTelegramLink(url) : tw?.openLink ? tw.openLink(url) : window.open(url)); return render(); }
  act(() => api('/tasks/' + id + '/verify', {}), r => `+${r.amount} KRG`);
}
const share = () => { const u = `https://t.me/share/url?url=${encodeURIComponent(S.cfg.refLink)}&text=${encodeURIComponent('Mine KRG with me!')}`; tw?.openTelegramLink ? tw.openTelegramLink(u) : window.open(u); };
const copy = x => navigator.clipboard?.writeText(x).then(() => toast('Link copied'), () => toast(x));
const setLang = l => act(async () => { await api('/lang', {lang: l}); });

async function lvs() {
  const L = await api('/levels');
  sheet(hd(t('Levels')) + L.map(l => `<div class="lvr ${l.level == S.level.level ? 'cur' : ''}"><div><b>Level ${l.level}</b><br><small>Hold: ${f(l.hold)} KRG</small></div><div style="text-align:right"><b style="color:var(--g)">+${f(l.reward)} KRG / 24h</b><br><small>${(l.reward / 24).toFixed(1)}/h</small> <em>×${(l.reward / 600).toFixed(2)}</em></div></div>`).join('') + '<p class="mu" style="text-align:center">…up to level 300</p>');
}
function wal() {
  const u = S.user;
  if (!u.wallet_address) return sheet(hd(t('Wallet')) + `<p class="mu">Connect your TON wallet to raise your level with KRG hold and to withdraw.</p><button class="btn mt" onclick="cl();tc&&tc.openModal()">${t('Connect wallet')}</button>`);
  sheet(hd(t('Wallet')) + `<div class="row"><span class="mu">Status</span><span class="ok">✓ Verified</span></div><div class="box mt" style="word-break:break-all">${esc(u.wallet_address)}</div><div class="g2 mt"><div class="box"><b>${f2(u.wallet_hold)}</b><span class="mu">KRG in wallet</span></div><div class="box"><b>Lvl ${S.level.level}</b><span class="mu">Current level</span></div></div><div class="g2 mt"><button class="btn s" onclick="copy('${esc(u.wallet_address)}')">${t('Copy')}</button><button class="btn s" id="rf" onclick="refreshWal(this)">Refresh balance</button></div><button class="btn s mt" style="width:100%;color:var(--bad)" onclick="disc()">${t('Disconnect')}</button>`);
}
async function refreshWal(b) { b.classList.add('ld'); b.textContent = 'Loading…'; try { await api('/wallet/refresh', {}); await load(); toast('Balance updated'); cl(); render(); } catch (e) { toast(e.message); b.classList.remove('ld'); b.textContent = 'Refresh balance'; } }
async function disc() { try { await tc?.disconnect(); } catch {} await api('/wallet/disconnect', {}); cl(); await load(); render(); }
function wd() {
  const c = S.cfg;
  sheet(hd(t('Withdraw funds')) + `<div class="box"><span class="mu">Available</span><b>${f2(S.user.balance)} KRG</b></div><p class="mu mt">Minimum ${f(c.minWithdraw)} KRG. Keep ${c.keepPct}% of the amount in your wallet. Requests are paid manually after review.</p><input class="inp" id="wa" type="number" inputmode="decimal" placeholder="Amount, KRG"><button class="btn mt" onclick="doWd()">${t('Withdraw')}</button>`);
}
async function doWd() { const a = Number($('wa').value); try { await api('/withdraw', {amount: a}); cl(); toast('Request sent for review'); await load(); render(); } catch (e) { toast(e.message); } }
async function ops(type) {
  const rows = await api('/ops?type=' + type);
  const ch = [['', 'All'], ['claim', 'Claim'], ['task', 'Task'], ['invite', 'Invite'], ['withdraw', 'Out']];
  sheet(hd('Operations') + `<div class="chips">${ch.map(c => `<button class="${c[0] == type ? 'on' : ''}" onclick="ops('${c[0]}')">${c[1]}</button>`).join('')}</div>` + (rows.length ? rows.map(o => `<div class="item"><span>${esc(o.type)}<div class="mu">${new Date(o.created_at).toLocaleString()}</div></span><b class="${o.amount < 0 ? '' : 'ok'}">${o.amount > 0 ? '+' : ''}${f2(o.amount)} KRG</b></div>`).join('') : '<div class="empty">No operations yet</div>'));
}

(async function init() {
  try {
    await load();
    try { tc = new TON_CONNECT_UI.TonConnectUI({manifestUrl: location.origin + '/tonconnect-manifest.json'});
      tc.onStatusChange(async w => { if (w && S && S.user.wallet_address !== w.account.address) { try { await api('/wallet', {address: w.account.address}); await load(); render(); toast('Wallet connected'); } catch (e) { toast(e.message); tc.disconnect(); } } });
    } catch {}
    render();
  } catch (e) { $('app').innerHTML = `<div class="empty" style="padding-top:40vh">${esc(e.message)}</div>`; }
})();
