/* KRAG frontend demo — vanilla JS. ALL DATA IS DEMO. See README for backend integration points. */
const tg=window.Telegram&&window.Telegram.WebApp;if(tg&&tg.ready){tg.ready();tg.expand&&tg.expand();} // TODO: Telegram init data -> backend auth
const $=(q)=>document.querySelector(q),fmt=n=>Math.round(n).toLocaleString('en-US'),f2=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
/* ---- Level table: 300 levels. Anchors = reference rows (level 1 = 0 KRG, 600/day) (L1-14, L101-108, L201-208); everything else is a demo estimate ---- */
const R1=[[1,0,600],[2,116,690],[3,533,854],[4,1300,1066],[5,2447,1317],[6,3999,1602],[7,5972,1918],[8,8383,2260],[9,11245,2629],[10,14572,3021],[11,18373,3435],[12,22659,3871],[13,27440,4327],[14,32723,4802]];
const R2=[[101,2911916,90258],[102,2976362,91606],[103,3041580,92961],[104,3107568,94323],[105,3174331,95691],[106,3241867,97066],[107,3310181,98447],[108,3379272,99835]];
const R3=[[201,13379651,254191],[202,13527269,256095],[203,13675771,258004],[204,13825157,259918],[205,13975430,261836],[206,14126588,263760],[207,14278635,265688],[208,14431569,267620]];
const H=[],D=[],ANCH=new Set();[R1,R2,R3].forEach(r=>r.forEach(x=>{H[x[0]]=x[1];D[x[0]]=x[2];ANCH.add(x[0]);}));
const hm=(x0,x1,y0,y1,m0,m1,x)=>{const h=x1-x0,t=(x-x0)/h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*y0+(t3-2*t2+t)*h*m0+(3*t2-2*t3)*y1+(t3-t2)*h*m1;};
/* bridge(): smooth cubic curve through the per-level step sizes between two known blocks, scaled so it lands exactly on the next anchor */
function bridge(X,p,q){const y0=X[p]-X[p-1],y1=X[q+1]-X[q],m0=y0-(X[p-1]-X[p-2]),m1=X[q+2]-X[q+1]-y1,r=[];let s=0;for(let n=p+1;n<=q;n++){const v=hm(p,q+1,y0,y1,m0,m1,n);r.push(v);s+=v;}const k=(X[q]-X[p])/s;let a=X[p];r.forEach((v,i)=>{a+=v*k;if(p+1+i<q)X[p+1+i]=a;});}
/* tail(): continue the trend past the last anchor; c = change of step growth per level */
function tail(X,p,q,c){let d=X[p]-X[p-1],sl=((X[p]-X[p-1])-(X[p-6]-X[p-7]))/6;for(let n=p+1;n<=q;n++){sl+=c;d+=sl;X[n]=X[n-1]+d;}}
bridge(H,14,101);bridge(D,14,101);bridge(H,108,201);bridge(D,108,201);tail(H,208,300,1.15);tail(D,208,300,-0.021);
const MAXL=300,LV=H.slice(1).map((h,i)=>({n:i+1,h:Math.round(h),d:Math.round(D[i+1])}));
const LG=[{n:'Quantum Initiate',c:'#E8A64A'},{n:'Photon Vanguard',c:'#B8782E'},{n:'Nebula Sentinel',c:'#8A5A2B'}];
let LIVE=false,TOKEN='',lgOf=n=>Math.ceil(n/100)-1,LINK='https://t.me/KRAG_bot?start=ref_demo123',CHECKIN=50,MAXH=8,RATE=250,FEE=0.003;
const ICO={home:'<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>',levels:'<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5"/>',tasks:'<path d="M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"/>',market:'<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',crew:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M17 5a3.5 3.5 0 010 7M22 20c0-3-2-5-4-5.6"/>',wallet:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10V7a2 2 0 012-2h11M16 14h2"/>',tg:'<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/>'};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ic=k=>`<svg viewBox="0 0 24 24">${ICO[k]}</svg>`;
const TABS=['home','tasks','crew','wallet'],NAMES={home:'Mine',tasks:'Tasks',crew:'Friends',wallet:'Profile'};
/* ---- State (localStorage) ---- */
const now=()=>Date.now(),day=()=>new Date().toISOString().slice(0,10);
const def={wallet:false,onchain:14572,app:12840.5,start:now()-3.2*36e5,checkin:null,tasks:{},acts:[
{t:'Mining reward',a:'+6,042.00',s:'Completed',d:'Today'},{t:'Daily check-in',a:'+50.00',s:'Completed',d:'Yesterday'},{t:'Task reward',a:'+250.00',s:'Completed',d:'2 days ago'},{t:'Deposit',a:'+1,000.00',s:'Pending',d:'3 days ago'},{t:'Withdrawal',a:'-500.00',s:'Failed',d:'5 days ago'}],wd:[{a:500,s:'Failed',d:'5 days ago'}],read:false};
let S=Object.assign({},def,(()=>{try{return JSON.parse(localStorage.getItem('cxy')||'{}')}catch(_){return{}}})()),tab='home',lf='all',lq='',pg=1;
const save=()=>{if(LIVE)return;try{localStorage.setItem('cxy',JSON.stringify(S))}catch(_){}};
const hold=()=>S.wallet?S.onchain:0;
const lvl=()=>{let r=LV[0];for(const l of LV)if(l.h<=hold())r=l;return r;};
const rate=()=>lvl().d/24;
const unc=()=>LIVE&&!S.paid?0:LIVE&&!S.wallet?S.pend:Math.min((S.pend||0)+(now()-S.start)/36e5*rate(),Math.max(S.pend||0,MAXH*rate()));
const act=(t,a,s='Completed')=>{S.acts.unshift({t,a,s,d:'Just now'});save();};
let TASKS=[['Join KRAG support group',200,'crew'],['Join KRAG news channel',200,'tg'],['Join KRAG payout channel',200,'wallet']];
let CREW=[['Alex_TON','Verified','Dec 02',200],['Lyra','Pending','Dec 11',0]];
/* ---- UI helpers ---- */
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.id);toast.id=setTimeout(()=>t.classList.remove('on'),2200);}
function modal(h){$('#sheet').innerHTML=h;$('#modal').classList.add('on');}
function close(){$('#modal').classList.remove('on');}
const status=s=>`<span class="pill ${s=='Completed'?'ok':s=='Pending'||s=='Checking'?'warn':'bad'}">${s}</span>`;
const tok='<img src="assets/token-icon.png" alt="KRG">';
const actList=l=>l.map(a=>`<div class="item"><div class="row" style="gap:12px"><div class="ico">${ic(/Mining/.test(a.t)?'home':/check|Task/.test(a.t)?'tasks':'wallet')}</div><div class="col"><b>${a.t}</b><span class="mut">${a.d}</span></div></div><div class="col" style="align-items:flex-end"><b class="${a.a[0]=='-'?'bad':'ok'}">${a.a} KRG</b>${status(a.s)}</div></div>`).join('');
/* ---- Pages ---- */
const P={
home(){const l=lvl(),nx=LV[l.n]||l,u=unc(),cap=MAXH*rate(),C=2*Math.PI*88,off=(C*(1-Math.min(1,cap?u/cap:0))).toFixed(1);
return `<section class="card bal2"><span class="mut">Balance</span><div class="row" style="justify-content:flex-start;gap:10px"><img class="tk" src="assets/token-icon.png" alt=""><b class="bn">${f2(S.app)}</b><span class="unit">KRG</span></div><div class="grid2"><div class="mini"><span class="mut">Wallet hold</span><b>${fmt(hold())} KRG</b></div><div class="mini"><span class="mut">Mining / day</span><b>${fmt(l.d)} KRG</b></div></div></section>
<section class="ringw"><svg viewBox="0 0 200 200" class="ring"><circle cx="100" cy="100" r="88" class="rt"/><circle cx="100" cy="100" r="88" class="rp" id="rg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off}"/></svg><div class="rc"><img src="assets/token-icon.png" alt=""><span class="mut">Accrued</span><b class="big2"><span id="unc">+${u.toFixed(4)}</span></b><span class="mut">Full in <b id="mt"></b></span><span class="mut">KRG</span></div></section>
${LIVE&&!S.wallet?'<button class="btn grad w claim" data-a="wallet">Connect wallet to mine</button>':LIVE&&!S.paid?'<button class="btn grad w claim" data-a="payfee">Pay 0.075 TON to start mining</button>':'<button class="btn grad w claim" data-a="collect">Claim</button>'}
<div class="tiles"><div class="tile">${ic('levels')}<b>Earn</b><span>${f2(rate())}/h</span><small>KRG</small></div><div class="tile">${ic('market')}<b>Level</b><span>Lvl ${l.n}</span><small>${nx===l?'Max':'Next: '+fmt(nx.h)}</small></div><div class="tile">${ic('tasks')}<b>Hold</b><span>${fmt(hold())}</span><small>on-chain</small></div></div>
<div class="grid2"><button class="btn gh" data-a="tab" data-v="levels">${ic('levels')}Levels</button><button class="btn gh" data-a="tab" data-v="market">${ic('market')}Buy KRG</button></div>
<div class="info"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/></svg>${S.wallet?'Only on-chain KRG counts toward your level.':'Connect your TON wallet. Only on-chain KRG counts toward your level.'}</div>`;},
levels(){const l=lvl(),nx=LV[l.n]||l,pr=nx===l?100:Math.min(100,(hold()-l.h)/(nx.h-l.h)*100);
return `<h2>Levels</h2><div class="card"><div class="row"><b>Your level: ${l.n}</b><button class="btn sm" data-a="mine">Your level</button></div><div class="bar"><i style="width:${pr}%"></i></div><span class="mut">${fmt(Math.max(0,nx.h-hold()))} KRG on-chain needed for level ${nx.n}</span></div>
<div class="demo">Increase your level by holding verified KRG on-chain.</div>
<input id="lq" type="search" inputmode="numeric" placeholder="Find a level · 1–300" value="${lq}" style="margin-bottom:10px"><div class="chips">${['all',0,1,2].map(k=>`<button class="chip ${lf==k?'on':''}" data-a="lf" data-v="${k}">${k=='all'?'All':'League '+(k+1)}</button>`).join('')}</div><div id="ll"></div>`;},
tasks(){const done=S.checkin===day(),mid=new Date();mid.setUTCHours(24,0,0,0);
return `<h2>Tasks & rewards</h2><div class="card"><div class="row"><div class="col"><h3>Daily check-in</h3><span class="mut">Same reward for every user: ${CHECKIN} KRG</span></div>${status(done?'Completed':'Pending').replace('Pending','Unclaimed')}</div><div class="row" style="margin-top:12px"><span class="mut" id="cd">${done?'Next check-in in …':'Available now'}</span><button class="btn" data-a="checkin" ${done?'disabled':''}>${done?'Claimed':'Claim '+CHECKIN}</button></div></div>
<div class="demo">Community rewards.</div>
${TASKS.map((t,i)=>{const s=S.tasks[i]||0;return `<div class="card row"><div class="row" style="gap:12px"><div class="ico">${ic(t[2])}</div><div class="col"><b>${t[0]}</b><span class="cy">+${t[1]} KRG</span></div></div>${s==2?'<span class="pill ok">Done</span>':`<button class="btn sm ${s?'':'gh'}" data-a="task" data-v="${i}">${s?'Claim':'Verify'}</button>`}</div>`}).join('')}
<h3 style="margin:14px 2px 6px">Reward history</h3><div class="card">${S.acts.filter(a=>/check|Task/.test(a.t)).slice(0,6).length?actList(S.acts.filter(a=>/check|Task/.test(a.t)).slice(0,6)):'<span class="mut">No rewards yet. Complete a task to earn KRG.</span>'}</div>`;},
market(){const b=M.pay=='TON';return `<h2>Market</h2><div class="card"><div class="row"><div class="col"><h3>KRG / TON</h3><b style="font-size:22px" class="cy"><span id="px">Live price unavailable</span></b></div><span class="pill ${LIVE?'ok':'warn'}" id="pxs">${LIVE?'Loading…':'Demo'}</span></div><div class="stats"><div class="stat"><span class="mut">24h change</span><b>—</b></div><div class="stat"><span class="mut">24h volume</span><b>—</b></div></div></div>
<div class="card"><h3 style="margin-bottom:6px">Swap</h3><div class="demo">${LIVE?'Swaps are executed on STON.fi website .':'Demo rate: 1 TON = '+RATE+' KRG. Open inside Telegram for live STON.fi quotes.'}</div><div class="swap">
<div class="fld"><div class="row mut"><span>You pay</span><button class="cy" data-a="max">${b?(LIVE?'':'MAX · 25'):'MAX · '+fmt(LIVE?S.onchain:S.app)}</button></div><div class="row"><input id="pay" inputmode="decimal" placeholder="0.00" value="${M.amt}"><select id="tk">${['TON','KRG'].map(x=>`<option ${x==M.pay?'selected':''}>${x}</option>`).join('')}</select></div></div>
<button class="flip" data-a="flip" aria-label="Swap direction"><svg viewBox="0 0 24 24"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg></button>
<div class="fld"><div class="mut">You receive (estimate)</div><div class="row"><b style="font-size:26px" id="rcv">0.00</b><b class="cy">${b?'KRG':'TON'}</b></div></div></div>
<div class="row mut" style="margin:10px 2px"><span>Slippage</span><span>${LIVE?'1% max':'0.5% (demo)'}</span></div><div class="row mut" style="margin:0 2px 12px"><span>${LIVE?'Swap fee (STON.fi)':'Service fee'}</span><span id="fee">${LIVE?'—':'0.3% (demo)'}</span></div><div class="row mut" style="margin:0 2px 12px"><span>Price impact</span><span id="imp">—</span></div><button class="btn w" data-a="ston">Execute on STON.fi ↗</button></div>`;},
crew(){const act=CREW.filter(c=>c[1]=='Verified').length,tot=CREW.reduce((a,c)=>a+c[3],0);
return `<h2>Crew</h2><div class="card"><span class="mut">Your referral link</span><div class="item" style="word-break:break-all"><b class="cy">${LINK}</b></div><div class="grid2"><button class="btn gh" data-a="copy">Copy link</button><button class="btn" data-a="invite">Invite friends</button></div><button class="btn pur w" style="margin-top:10px" data-a="share">${ic('tg')} Share invitation</button></div>
<div class="stats" style="grid-template-columns:repeat(3,1fr)"><div class="stat"><span class="mut">Invited</span><b>${CREW.length}</b></div><div class="stat"><span class="mut">Verified</span><b>${act}</b></div><div class="stat"><span class="mut">Earned</span><b>${fmt(tot)}</b></div></div>
<div class="demo">Earn 5% lifetime commission on every mining claim of friends who paid the mining fee.</div><div class="card">${CREW.map(c=>`<div class="item"><div class="col"><b>${esc(c[0])}</b><span class="mut">Joined ${c[2]}</span></div><div class="col" style="align-items:flex-end"><b class="cy">+${f2(c[3])} KRG</b><span class="pill ${c[1]=='Verified'?'ok':'warn'}">${c[1]}</span></div></div>`).join('')}</div>`;},
wallet(){const u=unc();return `<h2>Wallet</h2><div class="card"><span class="mut">Total KRG app balance</span><div class="bal">${tok}${f2(S.app)}</div><div class="stats"><div class="stat"><span class="mut">Available</span><b>${f2(S.app)}</b></div><div class="stat"><span class="mut">Unclaimed</span><b>${f2(u)}</b></div></div><div class="grid2"><button class="btn gh" data-a="dep">Deposit</button><button class="btn" data-a="wd">Withdraw</button></div></div>
<div class="card"><div class="row"><h3>TON wallet</h3><span class="pill ${S.wallet?'ok':'warn'}">${S.wallet?'Connected':'Disconnected'}</span></div>${S.wallet?`<div class="item"><span class="mut">Address</span><b>${adr()}</b></div><div class="item"><span class="mut">On-chain KRG</span><b>${fmt(S.onchain)}</b></div><div class="item"><span class="mut">Verification</span><span class="ok">${LIVE?'Verified (TON proof)':'Simulated'}</span></div>`:'<p class="mut" style="margin:10px 0">Connect a wallet to verify on-chain KRG. We never ask for seed phrases or private keys.</p>'}<button class="btn w ${S.wallet?'gh':''}" data-a="wallet">${S.wallet?'Disconnect wallet':'Connect wallet'}</button></div>
<h3 style="margin:14px 2px 6px">Recent activity</h3><div class="card">${actList(S.acts.slice(0,8))}</div><h3 style="margin:14px 2px 6px">Withdrawal history</h3><div class="card">${S.wd.map(w=>`<div class="item"><div class="col"><b>${fmt(w.a)} KRG</b><span class="mut">${w.d}</span></div>${status(w.s)}</div>`).join('')}</div>`;}
};
const M={pay:'TON',amt:''};
function mkLevels(){const q=+lq,c=lvl().n,L=LV.filter(l=>(lf=='all'||lgOf(l.n)==lf)&&(!lq||l.n==q)),pc=Math.max(1,Math.ceil(L.length/20));pg=Math.min(Math.max(pg,1),pc);const s=(pg-1)*20,v=L.slice(s,s+20),g0=Math.max(1,Math.min(pg-2,pc-4)),pn=[];for(let i=g0;i<=Math.min(pc,g0+4);i++)pn.push(i);
$('#ll').innerHTML=(v.length?`<div class="th"><span>Level</span><span>Wallet hold</span><span>KRG / day</span></div>`+v.map(l=>`<button class="lv ${l.n==c?'cur':''}" style="--c:${LG[lgOf(l.n)].c}" data-a="ld" data-v="${l.n}"><div class="n">${l.n}</div><div class="col" style="flex:1"><b>${fmt(l.h)}</b><small>KRG</small></div><div class="col" style="align-items:flex-end"><b class="gr">${fmt(l.d)}</b><small>${f2(l.d/24)} / h</small></div><span class="cv">›</span></button>`).join('')+`<div class="pg"><button data-a="pg" data-v="${pg-1}" ${pg<2?'disabled':''}>←</button>${pn.map(i=>`<button class="${i==pg?'on':''}" data-a="pg" data-v="${i}">${i}</button>`).join('')}<button data-a="pg" data-v="${pg+1}" ${pg>=pc?'disabled':''}>→</button></div><div class="mut" style="text-align:center">Levels ${s+1}–${s+v.length} of ${L.length}</div>`:'<p class="mut">No level matches. Enter a number from 1 to 300.</p>');}
ICO.event='<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4a3 3 0 003 4M17 6h3a3 3 0 01-3 4M12 14v4M8 20h8"/>';NAMES.event='Event';
const evNow=()=>Date.now()+(S.skew||0),evOn=()=>!!(LIVE&&S.ev&&evNow()<Date.parse(S.ev.ends)),evStarted=()=>evNow()>=Date.parse(S.ev.starts),evPhase=()=>evOn()?(evStarted()?2:1):0;
const evWhen=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
const evLeft=()=>{const s=Math.max(0,Math.floor((Date.parse(evStarted()?S.ev.ends:S.ev.starts)-evNow())/1e3));return[s/3600|0,s%3600/60|0,s%60].map(x=>String(x).padStart(2,'0')).join(':');};
P.event=()=>!evStarted()?`<h2>Referral Event</h2><div class="card"><h3>Event not started yet</h3><span class="mut">Starts in</span><div class="bal" id="ecd">${evLeft()}</div><p class="mut">Your local time: ${evWhen(S.ev.starts)}</p></div>`:`<h2>Referral Event</h2><div class="card"><span class="mut">Ends in</span><div class="bal" id="ecd">${evLeft()}</div><p class="mut">Top 10 by total verified referrals. 1st 10,000 · 2nd 5,000 · 3rd 2,500 · 4th to 10th 1,000 KRG. Prizes are added automatically when the event ends. Team accounts are not eligible.</p></div><div class="card">${S.ev.top.map(r=>`<div class="item"><b>#${r.rank} ${esc(r.name)}${r.me?' (you)':''}</b><span class="${r.me?'ok':'mut'}">${r.refs} verified</span></div>`).join('')||'<p class="mut">No verified referrals yet.</p>'}</div>`;
let evWas=0,evTick=0;
setInterval(()=>{const ph=evPhase(),on=ph>0,flip=ph!==evWas;evWas=ph;if(on&&tab=='event'){const e=$('#ecd');if(e)e.textContent=evLeft();}
if(LIVE&&(flip||(on&&tab=='event'&&++evTick%60==0))){if(flip)render();api('state').then(r=>apply(r.state)).catch(()=>{});}},1000);
function render(){if(tab=='event'&&!evOn())tab='home';$('#nav').innerHTML='<div>'+(evOn()?[...TABS,'event']:TABS).map(t=>`<button class="${t==tab?'on':''}" data-a="tab" data-v="${t}" aria-label="${NAMES[t]}">${ic(t)}${NAMES[t]}</button>`).join('')+'</div>';
$('#view').innerHTML=P[tab]();$('#dot').style.display=S.read?'none':'block';$('#plv').textContent='Level '+lvl().n;if(tab=='levels')mkLevels();if(tab=='market')calc();window.scrollTo(0,0);}
function calc(){if(LIVE){qd();return 0;}const a=parseFloat(M.amt)||0,b=M.pay=='TON',r=b?a*RATE:a/RATE,fee=r*FEE;$('#rcv').textContent=f2(Math.max(0,r-fee));return r-fee;}
function ld(n){const l=LV[n-1],g=LG[lgOf(n)],c=lvl();modal(`<h3 style="color:${g.c}">Level ${n} · ${g.n}</h3><div class="item"><span class="mut">Required on-chain KRG</span><b>${fmt(l.h)}</b></div><div class="item"><span class="mut">Mining / day</span><b>${fmt(l.d)} KRG</b></div><div class="item"><span class="mut">Mining / hour</span><b>${f2(l.d/24)} KRG</b></div><div class="item"><span class="mut">Status</span><b>${n==c.n?'Your level':n<c.n?'Unlocked':fmt(l.h-hold())+' KRG to go'}</b></div>${!LIVE&&!ANCH.has(n)?'<div class="demo">Interpolated demo estimate.</div>':''}<button class="btn w" data-a="close">Close</button>`);}
function review(){const a=parseFloat(M.amt)||0;if(a<=0)return toast('Enter an amount to swap');const b=M.pay=='TON',r=calc();modal(`<h3>Confirm swap (demo)</h3><div class="item"><span class="mut">You pay</span><b>${f2(a)} ${M.pay}</b></div><div class="item"><span class="mut">You receive</span><b>≈ ${f2(r)} ${b?'KRG':'TON'}</b></div><div class="item"><span class="mut">Rate (demo)</span><b>1 TON = ${RATE} KRG</b></div><div class="item"><span class="mut">Fee / slippage</span><b>0.3% / 0.5% (demo)</b></div><div class="demo">Preview only. No transaction is sent.</div><div class="grid2"><button class="btn gh" data-a="close">Cancel</button><button class="btn" data-a="confirm">Confirm</button></div>`);}
function wd(){modal(`<h3>Withdraw KRG</h3><div class="demo">Minimum ${fmt(WCFG.min)} KRG · your on-chain KRG must be at least ${WCFG.pct}% of the amount · no fee · paid to your linked wallet after admin approval · one pending request at a time.</div><div class="row mut"><span>Available</span><b>${f2(S.app)} KRG</b></div><div class="row" style="margin:10px 0;gap:8px"><input id="wa" inputmode="decimal" placeholder="Amount"><button class="btn sm gh" data-a="wmax">MAX</button></div><div class="item"><span class="mut">Destination</span><b>${S.wallet?adr():'No wallet connected'}</b></div><button class="btn w" style="margin-top:10px" data-a="wconf">Confirm withdrawal</button>`);}
/* ---- Events ---- */
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el){if(e.target.id=='modal')close();return;}const a=el.dataset.a,v=el.dataset.v;
if(LIVE&&LV_ACT[a]){LV_ACT[a](v);return;}
switch(a){
case'tab':tab=v;close();render();break;
case'notif':S.read=true;save();$('#dot').style.display='none';modal(`<h3>Notifications</h3><div class="item"><span>Connect your wallet and start mining KRG.</span></div><button class="btn w" data-a="close">Close</button>`);break;
case'close':close();break;
case'collect':{const u=unc();if(u<1)return toast('Nothing to collect yet');S.app+=u;S.start=now();act('Mining reward','+'+f2(u));toast('Collected '+f2(u)+' KRG');render();break;}
case'lf':lf=v=='all'?v:+v;pg=1;render();break;
case'pg':pg=+v;mkLevels();$('#ll').scrollIntoView({behavior:'smooth'});break;
case'ld':ld(+v);break;
case'mine':lf='all';lq='';pg=Math.ceil(lvl().n/20);render();setTimeout(()=>{const t=document.querySelector('.lv.cur');t&&t.scrollIntoView({block:'center',behavior:'smooth'})},50);break;
case'checkin':S.checkin=day();S.app+=CHECKIN;act('Daily check-in','+'+f2(CHECKIN));toast('Check-in claimed: +'+CHECKIN+' KRG');render();break;
case'task':{const s=S.tasks[v]||0;if(!s){toast('Verifying… (demo)');setTimeout(()=>{S.tasks[v]=1;save();tab=='tasks'&&render();toast('Task verified');},700);}else{S.tasks[v]=2;S.app+=TASKS[v][1];act('Task reward','+'+f2(TASKS[v][1]));toast('+'+TASKS[v][1]+' KRG claimed');render();}break;}
case'flip':M.pay=M.pay=='TON'?'KRG':'TON';render();break;
case'max':if(LIVE&&M.pay=='TON')break;M.amt=String(M.pay=='TON'?25:Math.floor(LIVE?S.onchain:S.app));render();break;
case'review':review();break;
case'ston':if(MK.link){const u=MK.link;tg&&tg.openLink?tg.openLink(u):window.open(u,'_blank');}else toast('Not available yet');break;
case'confirm':close();toast('Demo only — no swap executed');break;
case'copy':case'invite':(navigator.clipboard?navigator.clipboard.writeText(LINK):Promise.reject()).then(()=>toast('Referral link copied')).catch(()=>{const t=document.createElement('textarea');t.value=LINK;document.body.appendChild(t);t.select();try{document.execCommand('copy');toast('Referral link copied')}catch(_){toast(LINK)}t.remove();});break;
case'share':{const u='https://t.me/share/url?url='+encodeURIComponent(LINK)+'&text='+encodeURIComponent('Join my KRAG crew!');tg&&tg.openTelegramLink?tg.openTelegramLink(u):window.open(u,'_blank');break;}
case'wallet':S.wallet=!S.wallet;save();toast(S.wallet?'Wallet connected (simulated)':'Wallet disconnected');render();break;
case'dep':modal(`<h3>Deposit</h3><div class="demo">Deposits are coming soon.</div><button class="btn w" data-a="close">Close</button>`);break;
case'wd':wd();break;
case'wmax':$('#wa').value=Math.floor(S.app);break;
case'wconf':{const x=parseFloat($('#wa').value);if(!S.wallet)return toast('Connect a wallet first');if(!(x>=WCFG.min))return toast('Minimum is '+fmt(WCFG.min)+' KRG');if(hold()<x*WCFG.pct/100)return toast('On-chain KRG must be at least '+WCFG.pct+'% of the amount');if(x>S.app)return toast('Amount exceeds available balance');S.app-=x;S.wd.unshift({a:x,s:'Pending',d:'Just now'});act('Withdrawal','-'+f2(x),'Pending');close();toast('Withdrawal request created (demo)');render();break;}
}});
document.addEventListener('input',e=>{if(e.target.id=='lq'){lq=e.target.value.trim();pg=1;mkLevels();}if(e.target.id=='pay'){M.amt=e.target.value;calc();}});
document.addEventListener('change',e=>{if(e.target.id=='tk'){M.pay=e.target.value;render();}});
setInterval(()=>{const u=$('#unc');if(u){u.textContent='+'+unc().toFixed(4);const s=Math.max(0,Math.floor(((MAXH*rate()-(S.pend||0))/rate()*36e5-(now()-S.start))/1e3));$('#mt').textContent=[s/3600|0,s%3600/60|0,s%60].map(x=>String(x).padStart(2,'0')).join(':');}const c=$('#cd');if(c&&S.checkin===day()){const m=new Date();m.setUTCHours(24,0,0,0);const s=Math.floor((m-now())/1e3);c.textContent='Next check-in in '+[s/3600|0,s%3600/60|0,s%60].map(x=>String(x).padStart(2,'0')).join(':');}},1000);
/* ================= LIVE MODE =================
   Inside Telegram (initData present) the app talks to the Vercel API (/api/*), which talks to Supabase.
   Outside Telegram it stays in the offline demo above. All balances/levels/claims then come from the server. */
let WCFG={min:10000,pct:25};
const adr=()=>S.addr?S.addr.slice(0,6)+'…'+S.addr.slice(-4):'UQBx…9fK2 (demo)';
const ERR={FEE_NOT_CONFIGURED:'Mining fee is not set up yet',ALREADY_CLAIMED:'Already claimed',NOTHING_TO_CLAIM:'Nothing to collect yet',NOT_VERIFIED:'Not completed yet — join first, then tap Verify',WALLET_IN_USE:'This wallet is linked to another account',WALLET_REQUIRED:'Connect a wallet first',BELOW_MINIMUM:'Below minimum withdrawal',INSUFFICIENT_BALANCE:'Insufficient balance',INVALID_PROOF:'Wallet verification failed',PROOF_PAYLOAD_EXPIRED:'Verification expired, tap Connect again',PROOF_DOMAIN_MISMATCH:'Server setting APP_DOMAIN does not match this site',PROOF_STALE:'Phone clock is off or the proof is too old, try again',PROOF_ADDRESS_MISMATCH:'Wallet address check failed (unsupported wallet?)',PROOF_KEY_MISMATCH:'Wallet key check failed (unsupported wallet version?)',PROOF_BAD_SIGNATURE:'Wallet signature invalid, try again',PROOF_BAD_FORMAT:'Wallet sent unexpected data',CHAIN_UNAVAILABLE:'Blockchain data unavailable, try again',CHAIN_NOT_CONFIGURED:'Token not configured on the server',UNAUTHORIZED:'Session expired, reopen the app',INVALID_TELEGRAM_AUTH:'Telegram login failed, reopen the app',BAD_AMOUNT:'Invalid amount',PENDING_EXISTS:'You already have a pending withdrawal',HOLDING_TOO_LOW:'On-chain KRG holding is too low for this amount',ADMIN_UNAVAILABLE:'Could not reach the admin, try again later',MARKET_UNAVAILABLE:'Live price unavailable',NOT_LISTED:'KRG is not listed yet',WITHDRAW_DISABLED:'Withdrawals open after the KRG token launches'};
const msg=e=>ERR[e.message]||(e.message=='SERVER_ERROR'?'Server error'+(e.detail?': '+e.detail:' (see Vercel logs)'):e.message)||'Something went wrong';
async function api(p,b){const r=await fetch('/api/'+p,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+TOKEN},body:JSON.stringify(b||{})});const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||'Request failed');e.detail=j.detail;throw e;}return j;}
function apply(st){const p=st.profile,c=st.config;CHECKIN=+c.checkin_reward;WCFG={min:+c.min_withdraw,pct:+c.withdraw_hold_pct};MAXH=+c.max_mining_hours;LINK=p.ref_link||LINK;
S.app=+p.app_balance;S.wallet=!!p.wallet;S.addr=p.wallet;S.onchain=+p.onchain_balance;S.start=Date.parse(p.mining_since);S.pend=+p.mining_pending;S.checkin=p.checkin_done?day():null;
TASKS=st.tasks.map(t=>[t.title,+t.reward,t.icon||'tasks',t.id,t.url]);S.tasks={};st.tasks.forEach((t,i)=>{if(t.done)S.tasks[i]=2});S.opened={};
CREW=st.crew.map(m=>[m.name,m.active?'Active':'Inactive',m.joined.slice(5),+m.earned]);
const d=x=>new Date(x).toLocaleDateString();S.acts=st.activity.map(a=>({t:a.title,a:(a.amount<0?'-':'+')+f2(Math.abs(a.amount)),s:a.status,d:d(a.at)}));S.wd=st.withdrawals.map(w=>({a:+w.amount,s:w.status,d:d(w.at)}));S.paid=st.paid;S.ev=st.event;if(S.ev)S.skew=Date.parse(S.ev.now)-Date.now();CREW=st.crew.map(m=>[m.name,m.verified?'Verified':'Pending',m.joined.slice(5),+m.earned]);S.read=true;render();ready();}
function ready(){$('#load')?.remove();}
function profile(){const u=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user;if(!u)return;$('#pname').textContent=u.first_name||u.username||'Profile';$('#pid').textContent='ID '+u.id;const a=$('#pava'),ini=()=>{const d=document.createElement('i');d.className='ava';d.textContent=[...(u.first_name||'?')][0].toUpperCase();a.replaceWith(d);};if(u.photo_url){a.onerror=ini;a.src=u.photo_url;}else ini();}
profile();
const run=async f=>{try{await f()}catch(e){toast(msg(e))}};
const paying=()=>{try{return now()-localStorage.getItem('cxyfee')<6e5}catch(_){return false}};
async function checkFee(tries){for(let i=0;i<tries;i++){try{const r=await api('wallet',{action:'verify_fee'});if(r.paid){apply(r.state);toast('Payment verified. Mining started');return true;}}catch(e){if(tries==1)throw e;}if(i<tries-1)await new Promise(f=>setTimeout(f,3000));}return false;}
let busy=false;
function countdown(){let n=60;modal('<h3>Checking your holding…</h3><h2 id="cd">60</h2><p class="mut">Keep at least 25% of the amount in your wallet.</p>');
const t=setInterval(async()=>{n--;const e=$('#cd');if(e)e.textContent=Math.max(n,0);if(n>-2)return;clearInterval(t);
try{const r=await api('withdraw',{action:'check'});apply(r.state);const s=(S.wd[0]||{}).s;if($('#cd'))close();toast(s=='Pending'?'Verified, sent for approval':s=='Checking'?'Still checking, see Wallet shortly':'Cancelled and refunded: holding below 25%');}catch(_){toast('Still checking, see Wallet shortly');}},1000);}
const LV_ACT={
payfee:()=>run(async()=>{if(busy)return toast('Verifying payment…');busy=true;try{
 if(paying()){if(!await checkFee(1))toast('Still verifying your payment. Try again shortly');return;}
 if(!TC||!TC.connected){TC&&TC.openModal();return toast('Reconnect your wallet, then tap Pay');}
 const q=await api('wallet',{action:'fee'});if(q.paid)return apply(q.state);
 try{await TC.sendTransaction({validUntil:Math.floor(now()/1e3)+300,messages:[{address:q.address,amount:q.amount,payload:q.payload}]});}catch(_){return toast('Payment not completed');}
 try{localStorage.setItem('cxyfee',now())}catch(_){}
 toast('Verifying payment…');if(!await checkFee(20))toast('Payment is taking longer. Reopen the app shortly');
}finally{busy=false;}}),
collect:()=>run(async()=>{const r=await api('claim');apply(r.state);toast('Collected '+f2(r.amount)+' KRG');}),
checkin:()=>run(async()=>{const r=await api('checkin');apply(r.state);toast('Check-in claimed: +'+r.amount+' KRG');}),
task:i=>run(async()=>{const t=TASKS[i];if(t[4]&&!S.opened[i]){S.opened[i]=1;tg&&tg.openTelegramLink&&/t\.me/.test(t[4])?tg.openTelegramLink(t[4]):window.open(t[4],'_blank');return toast('Complete the task, then tap Verify');}
 toast('Verifying…');const r=await api('task',{id:t[3]});apply(r.state);toast('+'+r.reward+' KRG claimed');}),
wallet:()=>run(async()=>{if(S.wallet){const r=await api('wallet',{action:'disconnect'});apply(r.state);try{await TC.disconnect()}catch(_){}toast('Wallet disconnected');}else if(TC){try{if(TC.connected)await TC.disconnect();await fresh();}catch(_){}TC.openModal();}else toast('Wallet connect unavailable');}),
wconf:()=>run(async()=>{const x=parseFloat($('#wa').value);if(!(x>0))return toast('Enter an amount');const r=await api('withdraw',{amount:x});apply(r.state);countdown();})};
const MK={price:null,at:0,link:''};let qt;
function qd(){clearTimeout(qt);qt=setTimeout(async()=>{if(tab!='market')return;const px=$('#px');
 try{if(now()-MK.at>20000){const p=await api('market',{from:'KRG',amount:1});MK.price=p.price;MK.at=now();if(!(parseFloat(M.amt)>0))MK.link=p.link;}
  if(!$('#px'))return;$('#px').textContent=MK.price.toLocaleString('en-US',{maximumFractionDigits:8})+' TON';$('#pxs').textContent='Live';
  const a=parseFloat(M.amt)||0;if(a>0){const q=await api('market',{from:M.pay,amount:a});MK.link=q.link;if(!$('#rcv'))return;$('#rcv').textContent=f2(q.out);$('#fee').textContent=f2(q.fee)+' '+(M.pay=='TON'?'KRG':'TON');$('#imp').textContent=(q.impact*100).toFixed(2)+'%';}else{$('#rcv').textContent='0.00';}
 }catch(e){if(px&&MK.price==null)px.textContent=e.message=='NOT_LISTED'?'Not listed yet':'Live price unavailable';}},350);}
let TC=null;
async function fresh(){if(!TC)return;try{const {payload}=await api('wallet',{action:'payload'});TC.setConnectRequestParameters({state:'ready',value:{tonProof:payload}});}catch(_){TC.setConnectRequestParameters(null);}}
async function initTon(){if(!window.TON_CONNECT_UI)return;TC=new TON_CONNECT_UI.TonConnectUI({manifestUrl:location.origin+'/tonconnect-manifest.json',actionsConfiguration:{twaReturnUrl:(LINK||'').split('?')[0]||undefined}});
 TC.setConnectRequestParameters({state:'loading'});await fresh();setInterval(fresh,8*60*1000);
 TC.onStatusChange(w=>{const pr=w&&w.connectItems&&w.connectItems.tonProof&&w.connectItems.tonProof.proof;if(pr&&!S.wallet)run(async()=>{try{const r=await api('wallet',{action:'connect',account:w.account,proof:pr});apply(r.state);toast('Wallet verified');}catch(e){try{await TC.disconnect()}catch(_){}throw e;}});});}
(async()=>{if(!(tg&&tg.initData))return;
 try{const r=await fetch('/api/auth',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({initData:tg.initData})}),j=await r.json();if(!r.ok)throw new Error(j.error);TOKEN=j.token;LIVE=true;apply(j.state);initTon();if(!S.paid&&S.wallet)checkFee(1).catch(()=>{});}
 catch(e){const l=$('#load');if(l){l.classList.add('err');$('#lmsg').textContent=msg(e);}}})();
if(!(tg&&tg.initData)){render();ready();}

setInterval(()=>{const g=$('#rg');if(g){const c=MAXH*rate();g.style.strokeDashoffset=(2*Math.PI*88*(1-Math.min(1,c?unc()/c:0))).toFixed(1);}
const w=$('#wpill');if(w)w.textContent=typeof S.wallet=='string'?S.wallet.slice(0,4)+'…'+S.wallet.slice(-4):S.wallet?'Verified':'Connect';},1000);
