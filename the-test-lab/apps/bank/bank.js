/* LabBank app logic. Money is kept in cents to avoid rounding errors.
   Planted bugs are marked "BUG n" and only run when Bug hunt is on. */
{
/* ---------- storage ---------- */
const KEY='labbank-data-v2',PKEY='labbank-progress';
const load=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v||f()}catch(e){return f()}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));localStorage.setItem(PKEY,JSON.stringify(P))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const money=c=>(c<0?'−':'')+'$'+(Math.abs(c)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const mask=n=>'•••• '+n.replace(/\s/g,'').slice(-4);
const LOCK=120000,DAILY=500000,OTP_TTL=60000,RESEND_AFTER=30000,IDLE=120000,WARN=30000,COOL=120000,FEE=150;

/* ---------- seed (amounts in cents) ---------- */
const USERS={alex:{pw:'Bank@123',name:'Alex Morgan',phone:'0142'},newuser:{pw:'Bank@123',name:'Sam Lee',phone:'0377',fresh:true},locked:{pw:'Bank@123',name:'Locked User',locked:true}};
const seed=()=>({
 user:null,stage:null,otp:null,fails:{},sentToday:{date:today(),c:0},
 acc:[{id:'cur',name:'Everyday Current',no:'1024 5567 8812',open:320000},{id:'sav',name:'Savings Plus',no:'1024 5567 9034',open:1260000,rate:'3.25% AER'}],
 tx:[
  ['cur','2026-11-01','Salary – Northwind Ltd','LB2611010001',385000],['cur','2026-11-03','Rent – Greenview Apartments','LB2611030002',-140000],
  ['cur','2026-11-05','FreshMart groceries','LB2611050003',-8640],['cur','2026-11-09','City Power Co. – electricity','LB2611090004',-7215],
  ['cur','2026-11-12','Transfer to Anika Rahman','LB2611120005',-25000],['cur','2026-11-15','ATM withdrawal – Main St','LB2611150006',-20000],
  ['cur','2026-11-18','Refund – Online store','LB2611180007',3999],['cur','2026-11-22','Mobile top-up','LB2611220008',-2000],
  ['cur','2026-11-30','Spice Garden restaurant','LB2611300009',-5480],['sav','2026-11-30','Interest paid','LB2611300010',3412],
  ['cur','2026-12-01','Salary – Northwind Ltd','LB2612010011',385000],['cur','2026-12-03','Rent – Greenview Apartments','LB2612030012',-140000],
  ['cur','2026-12-06','FreshMart groceries','LB2612060013',-11235],['cur','2026-12-09','FiberNet internet','LB2612090014',-4500],
  ['cur','2026-12-12','Transfer from Tanvir Hasan','LB2612120015',15000]
 ].map(([a,d,desc,ref,c])=>({a,d,desc,ref,c})),
 holds:[{a:'cur',desc:'Card hold – QuickFuel',c:-6000,d:today()}],
 bens:[{id:'b1',name:'Anika Rahman',bank:'LabBank',no:'2048 1100 3321',added:0},{id:'b2',name:'City Power Co.',bank:'Other bank',no:'7781 0023 4410',added:0},{id:'b3',name:'Tanvir Hasan',bank:'Other bank',no:'5530 2219 0087',added:0}],
 card:{frozen:false,online:true,atm:50000}
});
let D=load(KEY,seed);
let P=load(PKEY,()=>({bug:false,scen:{},found:{},guide:true,tab:'screen'}));
const B=()=>P.bug; // planted bugs are on

/* ---------- money maths ---------- */
const ledger=a=>D.acc.find(x=>x.id===a).open+D.tx.filter(t=>t.a===a).reduce((s,t)=>s+t.c,0);
const held=a=>D.holds.filter(h=>h.a===a).reduce((s,h)=>s+h.c,0);
const avail=a=>B()?ledger(a):ledger(a)+held(a); // BUG 5: available ignores holds
const sentToday=()=>D.sentToday.date===today()?D.sentToday.c:0;
const coolLeft=b=>Math.max(0,b.added+COOL-Date.now());

/* ---------- routing ---------- */
const ROUTES=['login','otp','overview','transfer','payees','statement','cards'];
const NAV=[['overview','Overview'],['transfer','Transfer'],['payees','Payees'],['statement','Statement'],['cards','Cards']];
let route='login',tState={step:1},stmt={acc:'cur',from:'2026-11-01',to:'2026-11-30',type:'all',q:''};
const go=r=>{location.hash=r};
function resolve(){
 let r=(location.hash||'#login').slice(1);
 if(!ROUTES.includes(r))r='login';
 if(!D.user&&!['login','otp'].includes(r))r='login';
 if(r==='otp'&&D.stage!=='otp')r=D.user?'overview':'login';
 if(D.user&&['login','otp'].includes(r))r='overview';
 if(r!==route&&r==='transfer')tState={step:1};
 route=r;render();
}

/* ---------- views ---------- */
const V={};
V.login=()=>`<div class="auth"><div class="logo"><i></i>LabBank</div>
 <div class="card"><h1 class="h1">Sign in</h1><p class="sub">Online banking for personal customers.</p>
 <form id="loginForm" class="stack" novalidate data-testid="login-form">
  <div><label class="l" for="username">Username</label><input class="inp" id="username" data-testid="login-username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></div>
  <div><label class="l" for="password">Password</label><div style="position:relative"><input class="inp" id="password" type="password" data-testid="login-password" autocomplete="current-password" style="padding-right:70px"><button type="button" class="btn link" id="showPw" data-testid="login-show-password" aria-pressed="false" style="position:absolute;right:6px;top:6px">Show</button></div></div>
  <div id="loginError" class="alert e" role="alert" data-testid="login-error" hidden></div>
  <p id="labHint" class="labhint" data-testid="lab-hint" hidden>Lab tip: the lock clears by itself after 2 minutes, or tap <b>Reset data</b> in the dark toolbar to unlock now.</p>
  <button class="btn pri" id="loginBtn" data-testid="login-submit">Continue</button>
 </form></div>
 <div class="labfill" data-testid="lab-fill"><span>Lab: fill a test account</span><button type="button" data-fill="alex">alex</button><button type="button" data-fill="newuser">newuser</button><button type="button" data-fill="locked">locked</button></div>
 <p class="demo">Demo bank. Never enter real bank details. Password for all test accounts: <code>Bank@123</code></p></div>`;
V.otp=()=>`<div class="auth"><div class="logo"><i></i>LabBank</div>
 <div class="card"><h1 class="h1">Check your phone</h1><p class="sub">We sent a 6-digit code to the number ending ${esc(USERS[D.stage_user].phone)}.</p>
 <form id="otpForm" class="stack" novalidate data-testid="otp-form">
  <div><label class="l" for="otp">Security code</label><input class="inp mono" id="otp" data-testid="otp-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" style="letter-spacing:.3em;font-size:20px"><p class="hint" id="otpTimer" data-testid="otp-timer"></p></div>
  <div id="otpError" class="alert e" role="alert" data-testid="otp-error" hidden></div>
  <button class="btn pri" id="otpBtn" data-testid="otp-submit">Verify</button>
  <div class="row" style="justify-content:space-between"><button type="button" class="btn link" id="resendBtn" data-testid="otp-resend" disabled>Resend code</button><button type="button" class="btn link" id="otpBack" data-testid="otp-back">Use another account</button></div>
 </form></div><div class="labfill" data-testid="lab-fill-otp"><span>Lab: current code is</span><button type="button" id="fillOtp">${D.otp.code}</button></div></div>`;
V.overview=()=>{
 const u=USERS[D.user],recent=[...D.tx.filter(t=>t.a==='cur')].slice(-5).reverse();
 return `<h1 class="h1">Hello, ${esc(u.name.split(' ')[0])}</h1><p class="sub">Here's where your money is today.</p>
 <div class="g2" style="margin-bottom:16px">${D.acc.map(a=>`<section class="card acct" data-testid="account-${a.id}">
  <div class="row" style="justify-content:space-between"><b>${a.name}</b><span class="mono k" data-testid="account-${a.id}-number">${mask(a.no)}</span></div>
  <p class="k" style="margin-top:10px">Available balance</p><p class="big" data-testid="account-${a.id}-available">${money(avail(a.id))}</p>
  <div class="meta"><span>Ledger balance <b data-testid="account-${a.id}-ledger">${money(ledger(a.id))}</b></span><span>${a.rate?a.rate:held(a.id)?`${money(-held(a.id))} on hold`:'No holds'}</span></div></section>`).join('')}</div>
 <div class="g3"><section class="card"><div class="row" style="justify-content:space-between;margin-bottom:4px"><h2 style="font-size:16px">Recent activity</h2><a href="#statement" class="btn link" data-testid="view-statement">Full statement</a></div>
  ${D.holds.filter(h=>h.a==='cur').map(h=>`<div class="tx" data-testid="pending-row"><div>${esc(h.desc)} <span class="tag p">Pending</span><div class="d">${h.d}</div></div><div class="amt">${money(h.c)}</div></div>`).join('')}
  ${recent.map(t=>`<div class="tx" data-testid="recent-row"><div>${esc(t.desc)}<div class="d">${t.d}</div></div><div class="amt ${t.c>0?'cr':''}">${t.c>0?'+':''}${money(t.c)}</div></div>`).join('')}</section>
 <section class="card stack"><h2 style="font-size:16px">Quick actions</h2><a class="btn pri" href="#transfer" data-testid="quick-transfer">Send money</a><a class="btn" href="#payees" data-testid="quick-payee">Add a payee</a><a class="btn" href="#cards" data-testid="quick-cards">Manage card</a>
  <div><p class="hint">Sent today</p><div class="meter"><i style="width:${Math.min(100,sentToday()/DAILY*100)}%"></i></div><p class="hint" data-testid="limit-used">${money(sentToday())} of ${money(DAILY)} daily limit</p></div></section></div>`;
};
V.transfer=()=>{
 const steps=`<div class="steps"><span class="${tState.step===1?'on':''}">1 Details</span><span class="${tState.step===2?'on':''}">2 Review</span><span class="${tState.step===3?'on':''}">3 Done</span></div>`;
 if(tState.step===3){const t=tState;return `<h1 class="h1">Transfer</h1>${steps}<section class="card stack" style="max-width:560px" data-testid="transfer-success"><div class="alert ok" role="status">${t.pending?'Transfer submitted. It will arrive by the next working day.':'Money sent.'}</div><dl class="rv"><dt>Amount</dt><dd data-testid="success-amount">${money(t.c)}</dd><dt>To</dt><dd>${esc(t.toName)}</dd><dt>Status</dt><dd><span class="tag ${t.pending?'p':'g'}" data-testid="success-status">${t.pending?'Pending':'Completed'}</span></dd><dt>Reference no.</dt><dd class="mono" data-testid="success-ref">${t.refNo}</dd></dl><div class="row"><button class="btn pri" id="again" data-testid="transfer-again">Make another transfer</button><a class="btn" href="#overview">Back to overview</a></div></section>`}
 if(tState.step===2){const t=tState,to=t.toAcc;return `<h1 class="h1">Transfer</h1>${steps}<section class="card stack" style="max-width:560px" data-testid="transfer-review"><h2 style="font-size:16px">Check the details</h2><dl class="rv">
  <dt>From</dt><dd>${esc(t.fromName)} <span class="mono">${mask(t.fromNo)}</span></dd><dt>To</dt><dd>${esc(t.toName)} <span class="mono" data-testid="review-to-number">${B()?esc(to):mask(to)}</span></dd>
  <dt>Amount</dt><dd data-testid="review-amount">${money(t.c)}</dd><dt>Fee</dt><dd data-testid="review-fee">${money(t.fee)}</dd><dt>Total</dt><dd data-testid="review-total">${money(t.c+t.fee)}</dd><dt>Reference</dt><dd>${esc(t.ref)}</dd><dt>Arrives</dt><dd>${t.pending?'Next working day':'Immediately'}</dd></dl>
  <div class="row"><button class="btn pri" id="confirmT" data-testid="transfer-confirm">Confirm and send</button><button class="btn" id="editT" data-testid="transfer-edit">Edit</button></div></section>`}
 const opts=[...D.acc.map(a=>({v:'own:'+a.id,l:'My '+a.name})),...D.bens.map(b=>({v:'ben:'+b.id,l:b.name+(coolLeft(b)?' (not active yet)':''),dis:coolLeft(b)>0}))];
 return `<h1 class="h1">Transfer</h1>${steps}<div class="g3"><section class="card"><form id="tForm" class="stack" novalidate data-testid="transfer-form">
  <div><label class="l" for="tFrom">From (available balance)</label><select class="inp" id="tFrom" data-testid="transfer-from">${D.acc.map(a=>`<option value="${a.id}" ${tState.from===a.id?'selected':''}>${a.name} · ${money(avail(a.id))}</option>`).join('')}</select></div>
  <div><label class="l" for="tTo">To</label><select class="inp" id="tTo" data-testid="transfer-to"><option value="">Choose a payee</option>${opts.map(o=>`<option value="${o.v}" ${o.dis?'disabled':''} ${tState.to===o.v?'selected':''}>${esc(o.l)}</option>`).join('')}</select><p class="hint">Payments to other banks cost ${money(FEE)} and arrive next working day.</p></div>
  <div><label class="l" for="tAmt">Amount ($)</label><input class="inp" id="tAmt" data-testid="transfer-amount" inputmode="decimal" value="${esc(tState.amt||'')}" placeholder="0.00"></div>
  <div><label class="l" for="tRef">Reference</label><input class="inp" id="tRef" data-testid="transfer-reference" maxlength="18" value="${esc(tState.ref||'')}"><p class="hint">Shown on the payee's statement. Up to 18 characters.</p></div>
  <div id="tError" class="alert e" role="alert" data-testid="transfer-error" hidden></div>
  <button class="btn pri" data-testid="transfer-continue">Continue</button></form></section>
  <section class="card"><h2 style="font-size:16px">Daily limit</h2><div class="meter"><i style="width:${Math.min(100,sentToday()/DAILY*100)}%"></i></div><p class="hint" data-testid="transfer-limit-left">${money(DAILY-sentToday())} left today of ${money(DAILY)}</p><p class="hint" style="margin-top:12px">Transfers between your own accounts don't count towards the limit.</p></section></div>`;
};
V.payees=()=>`<h1 class="h1">Payees</h1><p class="sub">People and companies you can send money to.</p>
 <div class="g3"><section class="card"><div class="scroll"><table class="stackt" data-testid="payee-table"><thead><tr><th>Name</th><th class="hm">Bank</th><th>Account</th><th>Status</th></tr></thead><tbody>
 ${D.bens.map(b=>{const l=coolLeft(b);return `<tr data-testid="payee-row"><td><b>${esc(b.name)}</b></td><td class="hm">${esc(b.bank)}</td><td class="mono">${mask(b.no)}</td><td>${l?`<span class="tag p" data-testid="payee-cooling" data-payee="${esc(b.name)}">Active in <span class="cd" data-until="${b.added+COOL}">${fmtLeft(l)}</span></span>`:'<span class="tag g">Active</span>'}</td></tr>`}).join('')||'<tr><td colspan="4" data-testid="payee-empty">No payees yet. Add one to send money.</td></tr>'}
 </tbody></table></div></section>
 <section class="card"><h2 style="font-size:16px;margin-bottom:12px">Add a payee</h2><form id="pForm" class="stack" novalidate data-testid="payee-form">
  <div><label class="l" for="pName">Full name</label><input class="inp" id="pName" data-testid="payee-name"></div>
  <div><label class="l" for="pBank">Bank</label><select class="inp" id="pBank" data-testid="payee-bank"><option>LabBank</option><option>Other bank</option></select></div>
  <div><label class="l" for="pNo">Account number</label><input class="inp mono" id="pNo" data-testid="payee-account" inputmode="numeric" placeholder="12 digits"></div>
  <div id="pError" class="alert e" role="alert" data-testid="payee-error" hidden></div>
  <button class="btn pri" data-testid="payee-save">Add payee</button><p class="hint">For your safety, new payees can receive money after 2 minutes.</p></form></section></div>`;
function stmtRows(){
 const s=stmt;let bal=D.acc.find(a=>a.id===s.acc).open;const rows=[];
 D.tx.filter(t=>t.a===s.acc).forEach(t=>{bal+=t.c;rows.push({...t,bal})});
 const opening=rows.filter(t=>t.d<s.from).reduce((x,t)=>t.bal,D.acc.find(a=>a.id===s.acc).open);
 const inRange=rows.filter(t=>t.d>=s.from&&(B()?t.d<s.to:t.d<=s.to)); // BUG 1: last day dropped
 const shown=inRange.filter(t=>(s.type==='all'||(s.type==='in'?t.c>0:t.c<0))&&t.desc.toLowerCase().includes(s.q.toLowerCase()));
 const cin=inRange.filter(t=>t.c>0).reduce((x,t)=>x+t.c,0),cout=inRange.filter(t=>t.c<0).reduce((x,t)=>x+t.c,0);
 return {shown,opening,cin,cout,closing:opening+cin+cout};
}
V.statement=()=>{const r=stmtRows();return `<h1 class="h1">Statement</h1><p class="sub">Posted transactions only. Pending items appear once they settle.</p>
 <section class="card"><form id="sForm" class="filters" data-testid="statement-filters">
  <div class="f-acc"><label class="l" for="sAcc">Account</label><select class="inp" id="sAcc" data-testid="statement-account">${D.acc.map(a=>`<option value="${a.id}" ${stmt.acc===a.id?'selected':''}>${a.name}</option>`).join('')}</select></div>
  <div class="f-from"><label class="l" for="sFrom">From</label><input class="inp" type="date" id="sFrom" data-testid="statement-from" value="${stmt.from}"></div>
  <div class="f-to"><label class="l" for="sTo">To</label><input class="inp" type="date" id="sTo" data-testid="statement-to" value="${stmt.to}"></div>
  <div class="f-type"><label class="l" for="sType">Show</label><select class="inp" id="sType" data-testid="statement-type"><option value="all">All</option><option value="in" ${stmt.type==='in'?'selected':''}>Money in</option><option value="out" ${stmt.type==='out'?'selected':''}>Money out</option></select></div>
  <div class="f-dl"><button type="button" class="btn" id="csvBtn" data-testid="statement-download">Download CSV</button></div>
  <div class="f-q"><label class="l" for="sQ">Search description</label><input class="inp" id="sQ" data-testid="statement-search" value="${esc(stmt.q)}" placeholder="e.g. FreshMart"></div></form>
 <div class="sum" data-testid="statement-summary"><div><span>Opening balance</span><b data-testid="sum-opening">${money(r.opening)}</b></div><div><span>Money in</span><b class="cr" data-testid="sum-in">${money(r.cin)}</b></div><div><span>Money out</span><b data-testid="sum-out">${money(r.cout)}</b></div><div><span>Closing balance</span><b data-testid="sum-closing">${money(r.closing)}</b></div></div>
 <div class="scroll"><table class="stackt" data-testid="statement-table"><thead><tr><th>Date</th><th>Description</th><th class="hm">Reference</th><th class="n">Amount</th><th class="n hm">Balance</th></tr></thead><tbody>
 ${r.shown.map(t=>`<tr data-testid="statement-row"><td class="d" style="white-space:nowrap">${t.d}</td><td>${esc(t.desc)}</td><td class="mono hm">${t.ref}</td><td class="n ${t.c>0?'cr':''}">${t.c>0?'+':''}${money(t.c)}</td><td class="n hm">${money(t.bal)}</td></tr>`).join('')||'<tr><td colspan="5" data-testid="statement-empty">No transactions match these filters.</td></tr>'}
 </tbody></table></div><p class="hint" data-testid="statement-count">${r.shown.length} transaction${r.shown.length===1?'':'s'}</p></section>`};
V.cards=()=>{const c=D.card;return `<h1 class="h1">Cards</h1><p class="sub">Debit card linked to Everyday Current.</p>
 <div class="g2"><section class="card stack"><div class="plastic ${c.frozen?'frozen':''}" data-testid="card-visual"><div class="row" style="justify-content:space-between"><b>LabBank</b><span style="font-size:13px">Debit</span></div><div class="chip"></div><div class="num" data-testid="card-number">•••• •••• •••• 4821</div><div class="row" style="justify-content:space-between;font-size:13px"><span>${esc(USERS[D.user].name.toUpperCase())}</span><span>09/29</span></div>${c.frozen?'<div class="ice" data-testid="card-frozen-label">Frozen</div>':''}</div>
  <p class="hint" data-testid="card-status">Status: ${c.frozen?'Frozen. Payments and withdrawals are blocked.':'Active'}</p></section>
 <section class="card"><div class="tg"><div><b>Freeze card</b><small>Temporarily block all payments. You can unfreeze at any time.</small></div><input type="checkbox" class="toggle" id="freeze" data-testid="card-freeze" role="switch" ${c.frozen?'checked':''} aria-label="Freeze card"></div>
  <div class="tg"><div><b>Online payments</b><small>Allow purchases on websites and apps.</small></div><input type="checkbox" class="toggle" id="online" data-testid="card-online" role="switch" ${c.online?'checked':''} ${c.frozen?'disabled':''} aria-label="Online payments"></div>
  <div class="tg"><div><b>Daily ATM limit</b><small>Cash you can take out per day.</small></div><select class="inp" id="atm" data-testid="card-atm-limit" style="width:auto" ${c.frozen?'disabled':''}>${[20000,50000,100000].map(v=>`<option value="${v}" ${c.atm===v?'selected':''}>${money(v)}</option>`).join('')}</select></div></section></div>`};

/* ---------- guide content ---------- */
const G={
 login:{t:'Sign in',terms:[['Two-step sign-in','Banks ask for something you know (password) and something you have (your phone). The code step comes next.'],['Account lockout','After 3 wrong passwords the account locks to stop guessing attacks. Customers must call the bank to unlock it.']],
  tips:['Fill the fields by their test ids, not by placeholder text, which product teams change often.','Test the unhappy paths too: empty fields, wrong password, locked account.','Each test should start from a clean state. Clear localStorage or click Reset data in a beforeEach hook.'],
  loc:[['login-username','Username field'],['login-password','Password field'],['login-submit','Continue button'],['login-error','Error message']],
  code:`await page.getByTestId('login-username').fill('alex');
await page.getByTestId('login-password').fill('Bank@123');
await page.getByTestId('login-submit').click();
await expect(page).toHaveURL(/#otp/);`},
 otp:{t:'One-time code',terms:[['OTP','A one-time password that works for a short time (here 60 seconds) and only once.'],['Resend','Sending a new code cancels the old one. Banks delay the resend button to stop SMS spam.']],
  tips:['Don\'t make tests wait 60 real seconds. Control the clock: page.clock.install() then page.clock.fastForward(\'01:01\').','The first code is 123456. After a resend it becomes 654321 and 123456 stops working.','Assert the timer text changes, not just that it exists.'],
  loc:[['otp-input','Code field'],['otp-submit','Verify button'],['otp-timer','Countdown text'],['otp-resend','Resend button'],['otp-error','Error message']],
  code:`await page.clock.install();
// ...sign in first
await page.clock.fastForward('01:01');
await page.getByTestId('otp-input').fill('123456');
await page.getByTestId('otp-submit').click();
await expect(page.getByTestId('otp-error')).toContainText('expired');`},
 overview:{t:'Overview',terms:[['Ledger balance','Everything that has settled on the account.'],['Available balance','What you can spend now: ledger balance minus holds and pending payments.'],['Hold','Money reserved for a card payment that hasn\'t settled yet, like a fuel pump pre-authorisation.'],['Masked number','Only the last 4 digits are shown to protect the customer.']],
  tips:['Check that available = ledger − holds. This is the most common banking bug.','Parse money text into cents before comparing: remove $, commas and the minus sign, then multiply by 100.','After a transfer, assert the exact change in balance, not just that it changed.'],
  loc:[['account-cur-available','Current account available'],['account-cur-ledger','Current account ledger'],['pending-row','Pending item'],['recent-row','Recent transaction'],['limit-used','Daily limit used']],
  code:`const toCents = s => Math.round(parseFloat(s.replace(/[^0-9.]/g,'')) * 100);
const avail = toCents(await page.getByTestId('account-cur-available').innerText());
const ledger = toCents(await page.getByTestId('account-cur-ledger').innerText());
expect(ledger - avail).toBe(6000); // the $60.00 fuel hold`},
 transfer:{t:'Transfer',terms:[['Daily limit','Most banks cap how much you can send per day ($5,000 here). Transfers between your own accounts are not counted.'],['Internal vs external','To LabBank accounts the money moves at once. To other banks it is Pending until the next working day and costs a fee.'],['Reference number','Each transfer gets a unique id that support staff use to trace it.'],['Review step','Banks show a summary before money moves, because transfers are hard to reverse.']],
  tips:['Data-driven test: try 0, -5, 0.001, abc and 999999 and assert each error message.','Test the boundary: exactly the remaining limit should pass, one cent more should fail.','Capture the reference number and find it later in the statement.'],
  loc:[['transfer-from','From account'],['transfer-to','Payee'],['transfer-amount','Amount'],['transfer-continue','Continue'],['transfer-confirm','Confirm and send'],['success-ref','Reference number'],['success-status','Completed or Pending']],
  code:`for (const [amt, msg] of [['0','more than'],['abc','valid amount'],['0.001','2 decimal']]) {
  await page.getByTestId('transfer-amount').fill(amt);
  await page.getByTestId('transfer-continue').click();
  await expect(page.getByTestId('transfer-error')).toContainText(msg);
}`},
 payees:{t:'Payees',terms:[['Payee (beneficiary)','A saved person or company you can pay.'],['Cooling-off period','New payees can\'t receive money straight away, so a fraudster who takes over an account can\'t empty it at once. Real banks use 30 minutes to 24 hours; the lab uses 2 minutes.']],
  tips:['Assert the new payee is disabled in the Transfer list while cooling off.','Use the clock API to skip the 2 minutes instead of waiting.','Check validation: account numbers must be exactly 12 digits; spaces are allowed.'],
  loc:[['payee-name','Name'],['payee-bank','Bank'],['payee-account','Account number'],['payee-save','Add payee'],['payee-row','Payee row'],['payee-cooling','Cooling-off badge']],
  code:`await page.getByTestId('payee-name').fill('Rina Das');
await page.getByTestId('payee-account').fill('1234 5678 9012');
await page.getByTestId('payee-save').click();
await expect(page.getByTestId('payee-cooling')).toBeVisible();`},
 statement:{t:'Statement',terms:[['Posted vs pending','Statements list posted transactions only. Holds are not included until they settle.'],['Opening and closing balance','Closing = opening + money in − money out. Auditors check this first.'],['Running balance','The balance after each transaction, in date order.']],
  tips:['Read every row into an array and do the sum in your test. Don\'t trust the summary on screen.','Filters often break at the edges: check a transaction dated exactly on the From and To dates.','Downloads: const d = await Promise.all([page.waitForEvent(\'download\'), click]) then read the file and count rows.'],
  loc:[['statement-from','From date'],['statement-to','To date'],['statement-type','In / out filter'],['statement-row','Table row'],['sum-closing','Closing balance'],['statement-download','Download CSV']],
  code:`const rows = page.getByTestId('statement-row');
const amounts = await rows.locator('td:nth-child(4)').allInnerTexts();
const total = amounts.map(toSignedCents).reduce((a,b) => a + b, 0);
expect(opening + total).toBe(closing);`},
 cards:{t:'Cards',terms:[['Freeze','A reversible block, for a card you think you lost. Cancelling is permanent and issues a new card.'],['Card controls','Customers can switch channels on and off, like online or abroad payments.'],['ATM limit','The most cash you can take out per day.']],
  tips:['Toggles are checkboxes with role="switch". Use check() and uncheck(), and assert toBeChecked().','When the card is frozen, the other controls must be disabled. Test that dependency.','Reload the page and check the setting was saved.'],
  loc:[['card-freeze','Freeze switch'],['card-online','Online payments switch'],['card-atm-limit','ATM limit'],['card-status','Status text']],
  code:`await page.getByTestId('card-freeze').check();
await expect(page.getByTestId('card-online')).toBeDisabled();
await page.reload();
await expect(page.getByTestId('card-freeze')).toBeChecked();`}
};
const SCEN=[
 ['e','Sign in with alex, enter code 123456 and land on Overview.'],['e','A wrong password shows an error; the third wrong try locks the account.'],['e','Freeze the card and check Online payments is disabled.'],
 ['m','Send $100 to Anika Rahman; available balance drops by exactly $100.00.'],['m','A transfer one cent over the remaining daily limit is blocked.'],['m','November statement: opening + money in − money out = closing.'],['m','Download the CSV and check it has the same rows as the table.'],['m','A new payee is not selectable in Transfer until the cooling-off ends.'],
 ['h','A code used after 60 seconds is rejected (control the clock).'],['h','After 2 idle minutes a warning appears; with no action the user is signed out.'],['h','A transfer to another bank shows as Pending and lowers available, not ledger.'],['h','Find the reference number from the success screen in the statement.']
];
const BUGS=[
 ['Statement','Filtering by date leaves out transactions on the To date.','Filter 1–30 Nov. The 30 Nov restaurant payment disappears. Test: assert a row dated exactly on the To date is shown.'],
 ['Transfer','The daily limit ignores what you already sent today.','Send $3,000 twice to Anika. The second should fail. Test: two transfers whose total is over $5,000.'],
 ['One-time code','An expired code is still accepted.','Wait past 60 s and enter 123456. Test: fast-forward the clock and expect an error.'],
 ['Transfer review','The full payee account number is shown instead of the last 4 digits.','Look at the To line on the Review step. Test: assert the text matches /•••• \\d{4}/.'],
 ['Overview','Available balance ignores the pending fuel hold.','Available equals ledger. Test: assert ledger − available equals the holds.']
];
const ACCTS=[['alex','Bank@123','Main customer, 3 payees'],['newuser','Bank@123','$35.20 balance, no payees, no history'],['locked','Bank@123','Account locked'],['Code','123456','After resend: 654321']];

/* ---------- guide render ---------- */
function renderGuide(){
 const g=$('#guide');g.hidden=!P.guide;document.body.classList.toggle('gopen',P.guide);$('#guideBtn').classList.toggle('on',P.guide);$('#guideBtn').setAttribute('aria-expanded',P.guide);
 const tabs=[['screen','This screen'],['scen','Scenarios'],['accts','Test data'],['bugs','Bug hunt']];
 $('#gtabs').innerHTML=tabs.map(([k,l])=>`<button role="tab" data-tab="${k}" data-testid="guide-tab-${k}" aria-selected="${P.tab===k}">${l}</button>`).join('');
 const s=G[route];let h='';
 if(P.tab==='screen'){$('#gTitle').textContent='Guide · '+s.t;
  h=`<h3>Banking basics</h3>${s.terms.map(([a,b])=>`<div class="term"><b>${a}</b>${b}</div>`).join('')}<h3>Testing tips</h3><ul>${s.tips.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h3>Locators (data-testid)</h3>${s.loc.map(([a,b])=>`<div class="loc"><code>${a}</code><span>${b}</span></div>`).join('')}<h3>Playwright example</h3><pre>${esc(s.code)}</pre>`}
 if(P.tab==='scen'){$('#gTitle').textContent='Guide · Scenarios';const n=SCEN.filter((x,i)=>P.scen[i]).length;
  h=`<p class="prog" data-testid="scen-progress">${n} of ${SCEN.length} automated. Tick one when your test passes.</p>${SCEN.map(([l,t],i)=>`<label class="sc"><input type="checkbox" data-scen="${i}" ${P.scen[i]?'checked':''}><span>${t}<span class="lv ${l}">${{e:'Easy',m:'Medium',h:'Hard'}[l]}</span></span></label>`).join('')}`}
 if(P.tab==='accts'){$('#gTitle').textContent='Guide · Test data';
  h=`<h3>Sign-in accounts</h3><div class="scroll"><table><thead><tr><th>User</th><th>Password</th><th>Use for</th></tr></thead><tbody>${ACCTS.map(r=>`<tr><td><code>${r[0]}</code></td><td><code>${r[1]}</code></td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div><h3>Lab timings</h3><ul><li>Code expires after 60 s; resend after 30 s.</li><li>3 wrong passwords lock an account for 2 minutes.</li><li>New payees are active after 2 minutes.</li><li>Idle warning after 2 minutes, sign-out 30 s later.</li><li>Daily transfer limit $5,000. Fee to other banks $1.50.</li></ul><h3>Seed data</h3><ul><li>Statement data runs 1 Nov – 12 Dec 2026, so date tests are repeatable.</li><li>Reset data puts everything back. Your ticked scenarios are kept.</li></ul>`}
 if(P.tab==='bugs'){$('#gTitle').textContent='Guide · Bug hunt';const n=BUGS.filter((x,i)=>P.found[i]).length;
  h=`<p class="prog">${P.bug?`<b style="color:var(--danger)">Bug hunt is on.</b> 5 bugs are planted.`:'Bug hunt is off, so the app works correctly. Turn it on in the toolbar to plant 5 bugs.'} Found ${n} of 5.</p>${BUGS.map(([w,t,x],i)=>`<div class="bug"><div class="where">Bug ${i+1} · ${w}</div><label class="sc" style="border:0;padding:4px 0"><input type="checkbox" data-found="${i}" ${P.found[i]?'checked':''}><span>I found it</span></label><details><summary>Reveal</summary><p style="margin-top:6px"><b>${t}</b></p><p class="hint">${esc(x)}</p></details></div>`).join('')}`}
 $('#gbody').innerHTML=h;
}

/* ---------- render + events ---------- */
function render(){
 const inApp=!!D.user;$('#bankHeader').hidden=!inApp;
 if(inApp){$('#nav').innerHTML=NAV.map(([k,l])=>`<a href="#${k}" data-testid="nav-${k}" ${route===k?'aria-current="page"':''}>${l}</a>`).join('');$('#whoName').textContent=USERS[D.user].name}
 $('#view').innerHTML=V[route]();bind();renderGuide();save();
}
const show=(id,msg)=>{const e=$(id);e.textContent=msg;e.hidden=!msg};
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600)};
function fmtLeft(ms){const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function parseAmt(v){v=v.trim().replace(/,/g,'');if(!/^-?\d*\.?\d*$/.test(v)||v===''||v==='.')return {e:'Enter a valid amount, like 25.00.'};if(/\.\d{3,}/.test(v))return {e:'Use no more than 2 decimal places.'};const c=Math.round(parseFloat(v)*100);if(c<=0)return {e:'Enter an amount more than $0.00.'};return {c}}
function bind(){
 const f=id=>document.getElementById(id);
 if(route==='login')document.querySelectorAll('[data-fill]').forEach(b=>b.onclick=()=>{f('username').value=b.dataset.fill;f('password').value='Bank@123'});
 if(route==='otp')f('fillOtp').onclick=()=>{f('otp').value=D.otp.code};
 if(route==='login')f('showPw').onclick=e=>{const pw=f('password'),sh=pw.type==='password';pw.type=sh?'text':'password';e.target.textContent=sh?'Hide':'Show';e.target.setAttribute('aria-pressed',sh)};
 if(route==='login')f('loginForm').onsubmit=e=>{e.preventDefault();const u=f('username').value.trim().toLowerCase(),p=f('password').value.trim();const fl=D.fails[u];if(fl&&fl.n>=3&&Date.now()-fl.at>LOCK)delete D.fails[u];const nf=()=>(D.fails[u]||{}).n||0;
  if(!u||!p)return show('#loginError','Enter your username and password.');
  const acc=USERS[u];const lk=()=>{$('#labHint').hidden=false;return show('#loginError','This account is locked after 3 wrong passwords. Call us on 555-0100 to unlock it.')};
  if(acc&&(acc.locked||nf()>=3))return lk();
  if(!acc||acc.pw!==p){if(acc){D.fails[u]={n:nf()+1,at:Date.now()};save()}const left=acc?3-nf():null;if(acc&&left<=0)return lk();return show('#loginError','Username or password is wrong.'+(acc?` ${left} tr${left===1?'y':'ies'} left.`:''))}
  delete D.fails[u];D.stage='otp';D.stage_user=u;D.otp={code:'123456',at:Date.now()};go('otp');save();if(route==='otp')render()};
 if(route==='otp'){f('otpForm').onsubmit=e=>{e.preventDefault();const v=f('otp').value.trim();
   if(!/^\d{6}$/.test(v))return show('#otpError','Enter the 6-digit code.');
   if(v!==D.otp.code)return show('#otpError','That code is not correct.');
   if(!B()&&Date.now()-D.otp.at>OTP_TTL)return show('#otpError','This code has expired. Send a new one.'); // BUG 3
   const u=D.stage_user;if(D.owner!==u){const s=seed();Object.assign(D,{acc:s.acc,tx:s.tx,holds:s.holds,bens:s.bens,card:s.card,sentToday:s.sentToday,owner:u});if(USERS[u].fresh){D.bens=[];D.tx=[];D.holds=[];D.acc[0].open=3520;D.acc[1].open=0}}
   D.user=u;D.stage=null;D.otp=null;lastAct=Date.now();go('overview')};
  f('resendBtn').onclick=()=>{D.otp={code:'654321',at:Date.now()};save();toast('New code sent');render()};
  f('otpBack').onclick=()=>{D.stage=null;save();go('login')}}
 if(route==='transfer'){
  if(tState.step===1)f('tForm').onsubmit=e=>{e.preventDefault();const from=f('tFrom').value,to=f('tTo').value,ref=f('tRef').value.trim(),a=parseAmt(f('tAmt').value);
   Object.assign(tState,{from,to,amt:f('tAmt').value,ref});
   if(!to)return show('#tError','Choose who to pay.');if(a.e)return show('#tError',a.e);if(!ref)return show('#tError','Add a reference.');
   const own=to.startsWith('own:'),tid=to.slice(4);if(own&&tid===from)return show('#tError','Choose a different account to send to.');
   const ben=own?null:D.bens.find(b=>b.id===tid),pending=!!ben&&ben.bank!=='LabBank',fee=pending?FEE:0;
   if(a.c+fee>avail(from))return show('#tError','Not enough available balance for this amount and fee.');
   if(!own&&(B()?a.c>DAILY:sentToday()+a.c>DAILY))return show('#tError',`This is over your daily limit. You can send ${money(DAILY-sentToday())} more today.`); // BUG 2
   const fa=D.acc.find(x=>x.id===from),ta=own?D.acc.find(x=>x.id===tid):null;
   Object.assign(tState,{step:2,c:a.c,fee,pending,own,ben,fromName:fa.name,fromNo:fa.no,toName:own?'My '+ta.name:ben.name,toAcc:own?ta.no:ben.no});render()};
  if(tState.step===2){f('editT').onclick=()=>{tState.step=1;render()};
   f('confirmT').onclick=()=>{const t=tState,d=today(),refNo='LB'+d.slice(2).replace(/-/g,'')+String(Math.floor(Math.random()*9000)+1000);
    if(t.pending){D.holds.push({a:t.from,desc:'Transfer to '+t.toName+' · '+t.ref,c:-(t.c+t.fee),d})}
    else{D.tx.push({a:t.from,d,desc:'Transfer to '+t.toName+' · '+t.ref,ref:refNo,c:-t.c});if(t.own)D.tx.push({a:t.to.slice(4),d,desc:'Transfer from '+t.fromName,ref:refNo,c:t.c})}
    if(!t.own){if(D.sentToday.date!==d)D.sentToday={date:d,c:0};D.sentToday.c+=t.c}
    Object.assign(tState,{step:3,refNo});render()}}
  if(tState.step===3)f('again').onclick=()=>{tState={step:1};render()}}
 if(route==='payees')f('pForm').onsubmit=e=>{e.preventDefault();const n=f('pName').value.trim(),no=f('pNo').value.replace(/\s/g,'');
  if(n.length<2)return show('#pError','Enter the payee\'s full name.');if(!/^\d{12}$/.test(no))return show('#pError','Account numbers have exactly 12 digits.');
  if(D.bens.some(b=>b.no.replace(/\s/g,'')===no))return show('#pError','You already have a payee with this account number.');
  D.bens.push({id:'b'+Date.now(),name:n,bank:f('pBank').value,no:no.replace(/(\d{4})(?=\d)/g,'$1 '),added:Date.now()});toast('Payee added');render()};
 if(route==='statement'){const up=()=>{stmt={acc:f('sAcc').value,from:f('sFrom').value||'2000-01-01',to:f('sTo').value||'2100-01-01',type:f('sType').value,q:f('sQ').value};const pos=f('sQ').selectionStart,foc=document.activeElement&&document.activeElement.id;render();if(foc){const el=f(foc);el.focus();if(foc==='sQ')el.setSelectionRange(pos,pos)}};
  ['sAcc','sFrom','sTo','sType'].forEach(id=>f(id).onchange=up);f('sQ').oninput=up;f('sForm').onsubmit=e=>e.preventDefault();
  f('csvBtn').onclick=()=>{const r=stmtRows(),csv='Date,Description,Reference,Amount,Balance\n'+r.shown.map(t=>[t.d,'"'+t.desc.replace(/"/g,'""')+'"',t.ref,(t.c/100).toFixed(2),(t.bal/100).toFixed(2)].join(',')).join('\n');
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=`statement-${stmt.acc}-${stmt.from}-to-${stmt.to}.csv`;document.body.appendChild(a);a.click();a.remove();toast('Downloading statement CSV ('+r.shown.length+' rows)')}}
 if(route==='cards'){f('freeze').onchange=e=>{D.card.frozen=e.target.checked;toast(D.card.frozen?'Card frozen':'Card unfrozen');render()};f('online').onchange=e=>{D.card.online=e.target.checked;save()};f('atm').onchange=e=>{D.card.atm=+e.target.value;save();toast('ATM limit updated')}}
}
$('#logoutBtn').onclick=()=>signOut('You have signed out.');
function signOut(m){D.user=null;D.stage=null;closeVeil();save();go('login');toast(m)}
$('#guideBtn').onclick=()=>{P.guide=!P.guide;renderGuide();save()};
$('#guideClose').onclick=()=>{P.guide=false;renderGuide();save()};
$('#bugHuntBtn').onclick=()=>{P.bug=!P.bug;$('#bugHuntBtn').setAttribute('aria-checked',P.bug);toast(P.bug?'Bug hunt on: 5 bugs planted':'Bug hunt off');render()};
$('#resetBtn').onclick=()=>{D=seed();tState={step:1};closeVeil();toast('Data reset. Sign in again.');save();history.replaceState(null,'','#login');resolve()};
$('#gtabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){P.tab=b.dataset.tab;renderGuide();save()}};
$('#gbody').onchange=e=>{const t=e.target;if(t.dataset.scen!=null)P.scen[t.dataset.scen]=t.checked;if(t.dataset.found!=null)P.found[t.dataset.found]=t.checked;renderGuide();save()};

/* ---------- timers: OTP countdown, cooling-off, idle timeout ---------- */
let lastAct=Date.now(),warnOpen=false;
['click','keydown','pointermove','scroll'].forEach(ev=>addEventListener(ev,()=>{if(!warnOpen)lastAct=Date.now()},{passive:true}));
function closeVeil(){$('#veil').hidden=true;$('#veil').innerHTML='';warnOpen=false}
setInterval(()=>{
 const now=Date.now();
 if(route==='otp'&&D.otp){const el=$('#otpTimer'),left=OTP_TTL-(now-D.otp.at);if(el)el.textContent=left>0?`Code expires in ${fmtLeft(left)}`:'Code expired. Send a new one.';const rb=$('#resendBtn');if(rb)rb.disabled=now-D.otp.at<RESEND_AFTER}
 document.querySelectorAll('.cd').forEach(el=>{const l=+el.dataset.until-now;if(l<=0)render();else el.textContent=fmtLeft(l)});
 if(D.user){const idle=now-lastAct;
  if(idle>=IDLE+WARN)signOut('You were signed out after being inactive.');
  else if(idle>=IDLE&&!warnOpen){warnOpen=true;const v=$('#veil');v.hidden=false;v.innerHTML=`<div class="modal stack" role="alertdialog" aria-labelledby="toT" data-testid="timeout-dialog"><h2 id="toT" style="font-size:18px">Are you still there?</h2><p>For your security you'll be signed out in <b id="toLeft" data-testid="timeout-countdown">0:30</b>.</p><div class="row"><button class="btn pri" id="stay" data-testid="timeout-stay">Stay signed in</button><button class="btn" id="leave" data-testid="timeout-signout">Sign out</button></div></div>`;
   $('#stay').onclick=()=>{closeVeil();lastAct=Date.now()};$('#leave').onclick=()=>signOut('You have signed out.')}
  if(warnOpen){const e=$('#toLeft');if(e)e.textContent=fmtLeft(IDLE+WARN-idle)}}
},1000);

$('#bugHuntBtn').setAttribute('aria-checked',P.bug);
addEventListener('hashchange',resolve);
if(matchMedia('(max-width:1099px)').matches)P.guide=false;
resolve();
}
