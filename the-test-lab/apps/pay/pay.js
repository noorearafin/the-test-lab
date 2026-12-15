/* LabPay app logic. Planted bugs are marked BUG n and only run when Bug hunt is on. */
(()=>{
/* ---------- helpers ---------- */
const KEY='labpay-data-v1',PKEY='labpay-progress';
const load=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v||f()}catch(e){return f()}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));localStorage.setItem(PKEY,JSON.stringify(P))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
// All money is kept in cents (minor units) to avoid floating point errors.
const money=(c,cur='USD')=>new Intl.NumberFormat('en-US',{style:'currency',currency:cur}).format(c/100);
const toCents=v=>{const s=String(v).replace(/[$,\s]/g,'');if(!/^\d+(\.\d{1,2})?$/.test(s))return NaN;return Math.round(parseFloat(s)*100)};
const initials=n=>n.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();
const dayStart=()=>{const d=new Date(Date.now());d.setHours(0,0,0,0);return d.getTime()};
const when=t=>{const d=new Date(t),now=Date.now(),m=Math.round((now-t)/60000);if(m<1)return 'Just now';if(m<60)return m+' min ago';if(t>=dayStart())return 'Today, '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});return d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+', '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})};
const ref=()=>'LP-'+Math.random().toString(36).slice(2,8).toUpperCase();
const ikey=()=>'idem_'+Math.random().toString(36).slice(2,10);
const normPhone=v=>{let d=String(v).replace(/\D/g,'');if((d.length===8||d.length===11)&&d[0]==='1')d=d.slice(1);return d}; // drop the +1 country code
const fmtPhone=d=>'+1 '+d.slice(0,3)+' '+d.slice(3);
const ICON={home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',send:'<path d="M4 12h15"/><path d="M13 6l6 6-6 6"/>',topup:'<path d="M12 5v14"/><path d="M5 12h14"/>',exchange:'<path d="M4 8h13l-3-3"/><path d="M20 16H7l3 3"/>',activity:'<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h10"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- seed ---------- */
const CONTACTS=[{id:'sam',name:'Sam Rivera',phone:'5550111'},{id:'priya',name:'Priya Shah',phone:'5550112'},{id:'jonas',name:'Jonas Weber',phone:'5550113'}];
const LIMIT={1:0,2:200000}; // daily send limit in cents per tier
const seed=()=>{const now=Date.now(),H=3600000,D=24*H;return {
 user:null,
 users:{
  nadia:{name:'Nadia Karim',phone:'5550101',pin:'246810',kyc:'verified',bal:{USD:124530,EUR:9120,GBP:0},draft:null,
   tx:[
    {id:'LP-7Q2M1C',type:'card',title:'CoffeeLab',amt:-450,cur:'USD',status:'completed',t:now-2*H,tl:[[now-2*H,'Card payment approved']]},
    {id:'LP-K81ZPA',type:'send',title:'To +1 555 0199',amt:-2500,cur:'USD',status:'pending',t:now-6*H,key:'idem_seed01',claim:true,tl:[[now-6*H,'Sent. Waiting for the person to claim it (7 days)']]},
    {id:'LP-3HD0QW',type:'topup',title:'Top-up · Visa •••• 0002',amt:5000,cur:'USD',status:'failed',t:now-1*D,fee:175,reason:'Card declined',tl:[[now-1*D,'Card declined by the bank']]},
    {id:'LP-M2T7VB',type:'receive',title:'From Sam Rivera',amt:20000,cur:'USD',status:'completed',t:now-3*D,tl:[[now-3*D,'Received']]},
    {id:'LP-9XE4RN',type:'send',title:'To Priya Shah',amt:-4000,cur:'USD',status:'completed',t:now-4*D,key:'idem_seed02',tl:[[now-4*D,'Sent'],[now-4*D,'Delivered']]},
    {id:'LP-0FJ8UD',type:'exchange',title:'USD → EUR',amt:-10000,cur:'USD',got:9108,gcur:'EUR',status:'completed',t:now-5*D,rate:0.9108,tl:[[now-5*D,'Rate locked at 1 USD = 0.9108 EUR'],[now-5*D,'Exchanged']]}]},
  omar:{name:'Omar Haddad',phone:'5550102',pin:'135790',kyc:'none',bal:{USD:3500,EUR:0,GBP:0},draft:null,
   tx:[{id:'LP-A1B2C3',type:'receive',title:'From Jonas Weber',amt:3500,cur:'USD',status:'completed',t:now-2*D,tl:[[now-2*D,'Received']]}]},
  lena:{name:'Lena Brandt',phone:'5550103',pin:'112233',kyc:'rejected',reason:'The photo of your document was blurry.',bal:{USD:0,EUR:0,GBP:0},
   draft:{step:3,name:'Lena Brandt',dob:'1994-03-12',nat:'DE',country:'UK',line1:'12 Baker Street',city:'London',post:'NW1 6XE',docType:'Passport',file:null,selfie:false,consent:false},
   tx:[]}
 },
 fails:{}
}};
let D=load(KEY,seed);
let P=load(PKEY,()=>({bug:false,scen:{},found:{},guide:true,tab:'screen',net:'normal'}));
const B=()=>P.bug;
const U=()=>D.users[D.user];
const tier=u=>u.kyc==='verified'?2:1;
// Sends today (completed or pending) count towards the daily limit.
const sentToday=u=>u.tx.filter(t=>t.type==='send'&&t.t>=dayStart()&&(t.status==='completed'||t.status==='pending')).reduce((s,t)=>s-t.amt,0);

/* ---------- fake network ---------- */
const NET={normal:400,slow:2500,fail:600};
function call(btn,errEl,fn,onFail){
 const b=typeof btn==='string'?$(btn):btn;if(b){b.disabled=true;b.setAttribute('aria-busy','true');b.dataset.label=b.textContent;b.textContent='Processing…'}
 if(errEl)show(errEl,'');
 setTimeout(()=>{
  if(b&&document.body.contains(b)){b.disabled=false;b.removeAttribute('aria-busy');b.textContent=b.dataset.label}
  if(P.net==='fail'){const m='Something went wrong (500). Nothing was charged. Please try again.';if(errEl)show(errEl,m);else toast(m);if(onFail)onFail();return}
  fn();save();
 },NET[P.net]);
}

/* ---------- FX ---------- */
const MID={EUR:0.92,GBP:0.79,BDT:110};
const SPREAD=0.01;
// The mid-market rate drifts a little with time (deterministic, so page.clock controls it).
const midRate=c=>MID[c]*(1+0.004*Math.sin(Date.now()/40000));
const ourRate=c=>midRate(c)*(1-SPREAD);
const fxDp=c=>c==='BDT'?2:4;
const QUOTE_MS=30000;

/* ---------- routing ---------- */
const NAV=[['home','Home'],['send','Send'],['topup','Top up'],['exchange','Exchange'],['activity','Activity']];
let route='login';
const go=r=>{location.hash=r};
function resolve(){
 let r=(location.hash||'#login').slice(1);
 if(![...NAV.map(n=>n[0]),'login','verify'].includes(r))r='login';
 if(!D.user)r='login';else if(r==='login')r='home';
 if(r!==route){if(r==='send')sendS=newSend();if(r==='topup'&&!topPrefill)topS=newTop();if(r==='exchange')fxS={amt:'',to:'EUR',quote:null}}
 topPrefill=false;route=r;render();
}

/* ---------- state for screens ---------- */
const newSend=()=>({step:'form',to:null,phone:'',amt:'',note:'',key:null,tx:null,pinTries:0});
const newTop=()=>({amt:'',card:'',exp:'',cvc:'',result:null});
let sendS=newSend(),topS=newTop(),topPrefill=false,fxS={amt:'',to:'EUR',quote:null},actF={type:'all',status:'all'},liveStart=0,detailId=null;

/* ---------- views ---------- */
const V={};
V.login=()=>`<div class="auth gut"><div class="logo"><i></i>LabPay</div>
 <div class="card"><h1 class="h1">Sign in</h1><p class="sub">Send, top up and exchange money.</p>
 <form id="loginForm" class="stack" novalidate>
  <div><label class="l" for="lPhone">Mobile number</label><div class="pfx"><span>+1</span><input class="inp" id="lPhone" data-testid="login-phone" inputmode="numeric" autocomplete="tel" placeholder="555 0101"></div></div>
  <div><label class="l" for="lPin">6-digit PIN</label><input class="inp mono" id="lPin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" data-testid="login-pin"></div>
  <div class="alert e" id="lErr" role="alert" data-testid="login-error" hidden></div>
  <button class="btn pri wide" id="lGo" data-testid="login-submit">Sign in</button>
 </form></div>
 <div class="labfill" aria-label="Lab: fill a test account">Lab: fill
  <button type="button" data-fill="nadia" data-testid="fill-nadia">Nadia · verified</button>
  <button type="button" data-fill="omar" data-testid="fill-omar">Omar · not verified</button>
  <button type="button" data-fill="lena" data-testid="fill-lena">Lena · rejected</button></div>
 <p class="hint" style="text-align:center;margin-top:10px">PINs are in the guide under Test data.</p></div>`;

function kycBanner(u){
 if(u.kyc==='none')return `<div class="alert w banner" data-testid="kyc-banner" data-state="none"><div><b>Verify your identity to send money</b>It takes about 2 minutes. You can still top up and exchange.</div><a class="btn sm pri" href="#verify" data-testid="kyc-start">Verify now</a></div>`;
 if(u.kyc==='review')return `<div class="alert i banner" data-testid="kyc-banner" data-state="review"><div><b>We're checking your documents</b>This usually takes a minute (10 seconds in this lab).</div><span class="tag b" data-testid="kyc-status">In review</span></div>`;
 if(u.kyc==='rejected')return `<div class="alert e banner" data-testid="kyc-banner" data-state="rejected"><div><b>We couldn't verify you</b>${esc(u.reason||'')} Please upload a new photo.</div><a class="btn sm" href="#verify" data-testid="kyc-retry">Try again</a></div>`;
 return '';
}
const txIcon=t=>({send:'↗',receive:'↙',topup:'+',exchange:'⇄',card:'▭'}[t.type]);
const STATUS={completed:['Completed','g'],pending:['Pending','w'],failed:['Failed','r'],refunded:['Refunded','b'],refund_pending:['Refund requested','w'],cancelled:['Cancelled','']};
const txRow=t=>{const [sl,sc]=STATUS[t.status];const sign=t.amt>0?'+':'−';const showAmt=t.type==='topup'&&t.status==='failed'?money(t.amt,t.cur):sign+money(Math.abs(t.amt),t.cur);
 return `<button class="tx" data-tx="${t.id}" data-testid="tx-row" data-status="${t.status}" data-type="${t.type}"><span class="ic" aria-hidden="true">${txIcon(t)}</span><span><b>${esc(t.title)}</b><small>${when(t.t)}</small></span><span class="r"><b class="${t.amt>0&&t.status==='completed'?'pos':''}" data-testid="tx-amount">${showAmt}</b><span class="tag ${sc}" data-testid="tx-status">${sl}</span></span></button>`};

V.home=()=>{const u=U(),tr=tier(u),lim=LIMIT[tr],used=sentToday(u);
 const others=Object.keys(u.bal).filter(c=>c!=='USD');
 return `<h1 class="h1">Hi, ${esc(u.name.split(' ')[0])}</h1><p class="sub">Here's your wallet.</p>
 ${kycBanner(u)}
 <div class="card bal${u.kyc!=='verified'?' mt':''}"><small>USD balance</small><div class="amt" data-testid="balance-usd">${money(u.bal.USD)}</div>
  <div class="curs">${others.map(c=>`<div class="cur"><span>${c}</span><b data-testid="bal-${c}">${money(u.bal[c],c)}</b></div>`).join('')}</div></div>
 <div class="quick">${[['send','Send'],['topup','Top up'],['exchange','Exchange']].map(([k,l])=>`<a href="#${k}" data-testid="quick-${k}">${svg(k)}${l}</a>`).join('')}</div>
 <div class="card mt"><div class="between"><h2 style="margin:0">Limits</h2><span class="tag ${tr===2?'g':'w'}" data-testid="tier-badge">Tier ${tr} · ${tr===2?'Verified':'Not verified'}</span></div>
  ${tr===2?`<div class="meter"><i style="width:${Math.min(100,used/lim*100)}%"></i></div><p class="hint" data-testid="limit-used">Sent today: ${money(used)} of ${money(lim)}</p>`:`<p class="hint" data-testid="limit-used">Sending is off until you're verified. Top-ups and exchange work.</p>`}</div>
 <div class="card mt"><div class="between" style="margin-bottom:4px"><h2 style="margin:0">Recent activity</h2><a class="btn link" href="#activity" data-testid="see-all">See all</a></div>
  ${u.tx.length?u.tx.slice().sort((a,b)=>b.t-a.t).slice(0,4).map(txRow).join(''):'<p class="empty" data-testid="act-empty">No activity yet. Top up to get started.</p>'}</div>`};

/* KYC wizard */
const KSTEPS=['About you','Address','ID document','Selfie','Review'];
const NAT=[['US','United States'],['GB','United Kingdom'],['BD','Bangladesh'],['DE','Germany'],['IN','India'],['NG','Nigeria']];
const COUNTRY={US:{l:'United States',ph:'10001',re:/^\d{5}(-\d{4})?$/,rule:'5 digits, like 10001'},UK:{l:'United Kingdom',ph:'SW1A 1AA',re:/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i,rule:'Like SW1A 1AA'},BD:{l:'Bangladesh',ph:'1212',re:/^\d{4}$/,rule:'4 digits, like 1212'}};
const draft=u=>u.draft||(u.draft={step:1,name:u.name,dob:'',nat:'',country:'US',line1:'',city:'',post:'',docType:'Passport',file:null,selfie:false,consent:false});
const age=dob=>{const b=new Date(dob+'T00:00:00'),n=new Date(Date.now());let a=n.getFullYear()-b.getFullYear();const m=n.getMonth()-b.getMonth();if(m<0||(m===0&&n.getDate()<b.getDate()))a--;return a};
V.verify=()=>{const u=U();
 if(u.kyc==='verified')return `<div class="card done"><div class="tick"></div><h1 class="h1">You're verified</h1><p class="sub" data-testid="kyc-status">Tier 2. You can send up to ${money(LIMIT[2])} a day.</p><a class="btn pri" href="#home">Back to home</a></div>`;
 if(u.kyc==='review')return `<div class="card done"><div class="tick pend"></div><h1 class="h1">Checking your documents</h1><p class="sub"><span class="tag b" data-testid="kyc-status">In review</span></p><p class="hint">Most checks finish in a minute. In this lab it takes 10 seconds. This page updates by itself.</p></div>`;
 const d=draft(u),s=d.step;
 let body='';
 if(s===1)body=`<div><label class="l" for="kName">Full legal name</label><input class="inp" id="kName" data-testid="kyc-name" value="${esc(d.name)}" autocomplete="name"></div>
  <div><label class="l" for="kDob">Date of birth</label><input class="inp" id="kDob" type="date" data-testid="kyc-dob" value="${esc(d.dob)}"><p class="hint">You must be 18 or older.</p></div>
  <div><label class="l" for="kNat">Nationality</label><select class="inp" id="kNat" data-testid="kyc-nat"><option value="">Choose…</option>${NAT.map(([k,l])=>`<option value="${k}" ${d.nat===k?'selected':''}>${l}</option>`).join('')}</select></div>`;
 if(s===2){const c=COUNTRY[d.country];body=`<div><label class="l" for="kCountry">Country you live in</label><select class="inp" id="kCountry" data-testid="kyc-country">${Object.entries(COUNTRY).map(([k,v])=>`<option value="${k}" ${d.country===k?'selected':''}>${v.l}</option>`).join('')}</select></div>
  <div><label class="l" for="kLine1">Street address</label><input class="inp" id="kLine1" data-testid="kyc-line1" value="${esc(d.line1)}" autocomplete="address-line1"></div>
  <div class="g2k"><div><label class="l" for="kCity">City</label><input class="inp" id="kCity" data-testid="kyc-city" value="${esc(d.city)}"></div>
  <div><label class="l" for="kPost">Postcode</label><input class="inp" id="kPost" data-testid="kyc-postcode" value="${esc(d.post)}" placeholder="${c.ph}" autocapitalize="characters"><p class="hint" id="kPostRule">${c.rule}</p></div></div>`}
 if(s===3)body=`<div><label class="l" for="kDoc">Document type</label><select class="inp" id="kDoc" data-testid="kyc-doctype">${['Passport','Driving licence','National ID card'].map(x=>`<option ${d.docType===x?'selected':''}>${x}</option>`).join('')}</select></div>
  <div class="file"><label class="l" for="kFile">Photo or scan of your document</label><input type="file" id="kFile" data-testid="kyc-file" accept=".jpg,.jpeg,.png,.pdf">
  <p class="hint" data-testid="kyc-file-name">${d.file?`Attached: <b>${esc(d.file.name)}</b> (${(d.file.size/1048576).toFixed(1)} MB)`:'JPG, PNG or PDF, up to 5 MB.'}</p></div>
  <div class="labfill l">Lab: attach <button type="button" data-file="passport.jpg|1300000" data-testid="lab-file-ok">passport.jpg</button><button type="button" data-file="blurry-passport.jpg|900000" data-testid="lab-file-blurry">blurry-passport.jpg</button><button type="button" data-file="scan.gif|400000" data-testid="lab-file-gif">scan.gif</button><button type="button" data-file="photo.png|7400000" data-testid="lab-file-big">photo.png (7 MB)</button></div>`;
 if(s===4)body=`<div style="text-align:center"><div class="face${d.selfie?' ok':''}" id="face">${d.selfie?'Matched':'Your face'}</div>
  <p class="hint" style="margin-bottom:12px">${d.selfie?'Liveness check passed.':'We check it\'s really you by asking you to turn your head. Here it is simulated (about 3 seconds).'}</p>
  <div class="live" data-testid="kyc-liveness-bar" aria-label="Liveness progress"><i id="liveBar" style="width:${d.selfie?100:0}%"></i></div>
  ${d.selfie?'':`<button type="button" class="btn mt" id="kLive" data-testid="kyc-liveness-start">Start liveness check</button>`}</div>`;
 if(s===5)body=`<dl class="kv" data-testid="kyc-summary"><dt>Name</dt><dd>${esc(d.name)}</dd><dt>Date of birth</dt><dd>${esc(d.dob)}</dd><dt>Nationality</dt><dd>${esc(d.nat)}</dd><dt>Address</dt><dd>${esc(d.line1)}, ${esc(d.city)} ${esc(d.post.toUpperCase())}, ${esc(COUNTRY[d.country].l)}</dd><dt>Document</dt><dd>${esc(d.docType)} · ${esc(d.file?d.file.name:'')}</dd><dt>Selfie</dt><dd>Matched</dd></dl>
  <label class="consent"><input type="checkbox" id="kConsent" data-testid="kyc-consent" ${d.consent?'checked':''}><span>I confirm these details are true and I agree that LabPay checks them with an identity provider.</span></label>`;
 return `<a class="btn link" href="#home" style="margin-left:-4px">← Home</a><h1 class="h1">Verify your identity</h1><p class="sub">Banks must know who their customers are (KYC).</p>
 <div class="card"><div class="stepl" data-testid="kyc-step">Step ${s} of 5 · ${KSTEPS[s-1]}</div><div class="steps" aria-hidden="true">${KSTEPS.map((x,i)=>`<i class="${i<s?'on':''}"></i>`).join('')}</div>
 <form id="kForm" class="stack" novalidate>${body}<div class="alert e" id="kErr" role="alert" data-testid="kyc-error" hidden></div>
 <div class="between">${s>1?`<button type="button" class="btn" id="kBack" data-testid="kyc-back">Back</button>`:'<span></span>'}${s<5?`<button class="btn pri" id="kNext" data-testid="kyc-next">Continue</button>`:`<button class="btn pri" id="kSubmit" data-testid="kyc-submit">Submit for review</button>`}</div></form></div>`};

/* Send */
const canSend=u=>tier(u)===2||B(); // BUG 5: Tier 1 users can send money
V.send=()=>{const u=U(),s=sendS,tr=tier(u);
 if(!canSend(u))return `<h1 class="h1">Send money</h1><p class="sub">To a contact or any phone number.</p><div class="card done" data-testid="send-blocked"><div class="tick pend"></div><h2>Verify your identity first</h2><p class="hint" style="margin-bottom:14px">Tier 1 accounts can't send money. Verification moves you to Tier 2.</p>${u.kyc==='review'?'<span class="tag b">In review</span>':`<a class="btn pri" href="#verify" data-testid="send-verify">Verify now</a>`}</div>`;
 const lim=LIMIT[2],left=Math.max(0,lim-sentToday(u));
 if(s.step==='done'){const t=s.tx,pend=t.status==='pending';return `<div class="card done" data-testid="send-done"><div class="tick${pend?' pend':''}"></div><h1 class="h1">${pend?'Sent, waiting to be claimed':'Money sent'}</h1>
  <p class="sub">${money(-t.amt)} to ${esc(s.to.name||fmtPhone(s.to.phone))}${pend?'. They have 7 days to claim it, or it comes back to you.':' arrived instantly.'}</p>
  <dl class="kv" style="text-align:left;max-width:340px;margin:0 auto 18px"><dt>Reference</dt><dd class="mono" data-testid="send-ref">${t.id}</dd><dt>Status</dt><dd><span class="tag ${pend?'w':'g'}" data-testid="send-status">${pend?'Pending':'Completed'}</span></dd><dt>New balance</dt><dd data-testid="send-balance">${money(u.bal.USD)}</dd></dl>
  <div class="row" style="justify-content:center"><a class="btn" href="#activity">View activity</a><button class="btn pri" id="sAgain" data-testid="send-again">Send again</button></div></div>`}
 if(s.step==='review'){const known=!!s.to.name;return `<button class="btn link" id="sEdit" style="margin-left:-4px">← Edit</button><h1 class="h1">Review</h1><p class="sub">Check the details. Money sent to the wrong person is hard to get back.</p>
  <div class="card"><dl class="kv"><dt>To</dt><dd data-testid="review-to">${esc(s.to.name||'Not a LabPay user')}<br><span class="hint">${fmtPhone(s.to.phone)}</span></dd><dt>Amount</dt><dd data-testid="review-amount">${money(toCents(s.amt))}</dd><dt>Fee</dt><dd>${money(0)}</dd>${s.note?`<dt>Note</dt><dd>${esc(s.note)}</dd>`:''}<dt>Arrives</dt><dd data-testid="review-arrives">${known?'Instantly':'When they claim it (7 days)'}</dd><dt>Idempotency key</dt><dd class="mono" data-testid="review-idem">${s.key}</dd></dl>
  ${known?'':'<p class="alert w mt">This number isn\'t on LabPay. We\'ll text them a link. The money shows as Pending until they claim it.</p>'}
  <button class="btn pri wide mt" id="sConfirm" data-testid="send-confirm">Send ${money(toCents(s.amt))}</button></div>`}
 return `<h1 class="h1">Send money</h1><p class="sub">To a contact or any phone number. Free and instant between LabPay users.</p>
 <form class="card stack" id="sForm" novalidate>
  <div><span class="l">Contacts</span><div class="contacts">${CONTACTS.map((c,i)=>`<button type="button" class="contact" data-contact="${c.id}" data-testid="send-contact-${c.id}" aria-pressed="${s.to&&s.to.id===c.id}"><span class="av" style="background:${['#7A3FD8','#0E8F6E','#B7791F'][i]}">${initials(c.name)}</span>${esc(c.name)}<small>${fmtPhone(c.phone)}</small></button>`).join('')}</div></div>
  <div class="or">or</div>
  <div><label class="l" for="sPhone">Phone number</label><div class="pfx"><span>+1</span><input class="inp" id="sPhone" data-testid="send-phone" inputmode="numeric" value="${esc(s.phone)}" placeholder="555 0199"></div></div>
  <div><label class="l" for="sAmt">Amount (USD)</label><div class="pfx"><span>$</span><input class="inp" id="sAmt" data-testid="send-amount" inputmode="decimal" value="${esc(s.amt)}" placeholder="0.00"></div>
   <p class="hint" data-testid="send-limit">Balance ${money(u.bal.USD)} · ${money(left)} left today ${tr===1?'(Tier 1)':''}</p></div>
  <div><label class="l" for="sNote">Note (optional)</label><input class="inp" id="sNote" data-testid="send-note" maxlength="60" value="${esc(s.note)}"></div>
  <div class="alert e" id="sErr" role="alert" data-testid="send-error" hidden></div>
  <button class="btn pri wide" data-testid="send-continue">Continue</button></form>`};

/* Top up */
const fee=a=>Math.round(a*0.029)+30; // 2.9% + 30¢
const luhn=n=>{let s=0,alt=false;for(let i=n.length-1;i>=0;i--){let d=+n[i];if(alt){d*=2;if(d>9)d-=9}s+=d;alt=!alt}return s%10===0};
const CARDS={'4242424242424242':'ok','4000000000000002':'declined','4000000000003220':'3ds'};
V.topup=()=>{const u=U(),s=topS,a=toCents(s.amt);
 if(s.result){const r=s.result,ok=r.status==='completed';return `<div class="card done" data-testid="topup-result" data-status="${r.status}"><div class="tick${ok?'':' bad'}"></div><h1 class="h1">${ok?'Money added':'Top-up failed'}</h1><p class="sub">${ok?`${money(r.amt)} is in your wallet. Your card was charged ${money(r.amt+r.fee)}.`:esc(r.reason)}</p>
  <div class="row" style="justify-content:center"><a class="btn" href="#home">Home</a><button class="btn pri" id="tAgain" data-testid="topup-again">${ok?'Top up again':'Try again'}</button></div></div>`}
 const f=a>0?fee(a):0,total=B()?a:a+f; // BUG 2: total leaves out the fee
 return `<h1 class="h1">Top up</h1><p class="sub">Add money from a debit or credit card.</p>
 <form class="card stack" id="tForm" novalidate>
  <div><label class="l" for="tAmt">Amount (USD)</label><div class="pfx"><span>$</span><input class="inp" id="tAmt" data-testid="topup-amount" inputmode="decimal" value="${esc(s.amt)}" placeholder="0.00"></div>
   <div class="presets">${[20,50,100].map(v=>`<button type="button" class="btn sm" data-preset="${v}" data-testid="topup-preset-${v}">$${v}</button>`).join('')}</div><p class="hint">Between $10 and $1,000.</p></div>
  <div><label class="l" for="tCard">Card number</label><input class="inp mono" id="tCard" data-testid="card-number" inputmode="numeric" autocomplete="cc-number" value="${esc(s.card)}" placeholder="4242 4242 4242 4242"></div>
  <div class="g2k"><div><label class="l" for="tExp">Expiry (MM/YY)</label><input class="inp mono" id="tExp" data-testid="card-exp" inputmode="numeric" autocomplete="cc-exp" value="${esc(s.exp)}" placeholder="12/30"></div>
  <div><label class="l" for="tCvc">CVC</label><input class="inp mono" id="tCvc" data-testid="card-cvc" inputmode="numeric" autocomplete="cc-csc" maxlength="4" value="${esc(s.cvc)}" placeholder="123"></div></div>
  <div class="labfill l">Lab: test card <button type="button" data-card="4242424242424242" data-testid="lab-card-ok">4242 · works</button><button type="button" data-card="4000000000000002" data-testid="lab-card-declined">0002 · declined</button><button type="button" data-card="4000000000003220" data-testid="lab-card-3ds">3220 · 3-D Secure</button></div>
  <dl class="kv" id="tSum"><dt>Top-up</dt><dd data-testid="topup-amount-sum">${money(a>0?a:0)}</dd><dt>Card fee (2.9% + $0.30)</dt><dd data-testid="topup-fee">${money(f)}</dd><dt class="tot">Charged to card</dt><dd class="tot" data-testid="topup-total">${money(total>0?total:0)}</dd></dl>
  <div class="alert e" id="tErr" role="alert" data-testid="topup-error" hidden></div>
  <button class="btn pri wide" id="tGo" data-testid="topup-submit">Top up</button></form>`};

/* Exchange */
V.exchange=()=>{const u=U(),s=fxS,a=toCents(s.amt),q=s.quote,left=q?q.exp-Date.now():0,expired=q&&left<=0;
 const rate=q?q.rate:ourRate(s.to),get=a>0?Math.round(a*rate):0;
 return `<h1 class="h1">Exchange</h1><p class="sub">Convert USD to another currency in your wallet.</p>
 <div class="card stack" id="fxCard">
  <div class="fxrow"><div><label class="l" for="fAmt">You pay (USD)</label><div class="pfx"><span>$</span><input class="inp" id="fAmt" data-testid="fx-amount" inputmode="decimal" value="${esc(s.amt)}" placeholder="0.00"></div></div>
   <div><label class="l" for="fTo">You get</label><select class="inp" id="fTo" data-testid="fx-to">${Object.keys(MID).map(c=>`<option ${s.to===c?'selected':''}>${c}</option>`).join('')}</select></div></div>
  <p class="hint">Balance ${money(u.bal.USD)}</p>
  <dl class="kv"><dt>Mid-market rate</dt><dd class="mono" data-testid="fx-mid">1 USD = <span id="fMid">${midRate(s.to).toFixed(fxDp(s.to))}</span> ${s.to}</dd><dt>Our rate (1% spread)</dt><dd class="mono" data-testid="fx-rate">1 USD = <span id="fRate">${rate.toFixed(fxDp(s.to))}</span> ${s.to}</dd><dt class="tot">You get</dt><dd class="tot" data-testid="fx-receive">${money(get,s.to)}</dd></dl>
  ${q?`<div class="quote${expired?' exp':''}" id="quote" data-testid="fx-quote" data-expired="${!!expired}"><div class="between"><b>${expired?'Quote expired':'Rate locked'}</b><span class="timer" id="fTimer" data-testid="fx-timer">${expired?'0s':Math.ceil(left/1000)+'s'}</span></div><p class="hint" style="margin-top:4px">${expired?'Rates move. Get a new quote to continue.':'This rate is guaranteed until the timer ends.'}</p></div>`:''}
  <div class="alert e" id="fErr" role="alert" data-testid="fx-error" hidden></div>
  ${!q?`<button class="btn pri wide" id="fQuote" data-testid="fx-get-quote">Get quote</button>`:`<div class="g2" style="gap:10px"><button class="btn" id="fNew" data-testid="fx-refresh">New quote</button><button class="btn pri" id="fGo" data-testid="fx-confirm">Exchange ${money(q.amt)}</button></div>`}
 </div>`};

/* Activity */
const TYPES=[['all','All types'],['send','Sent'],['receive','Received'],['topup','Top-ups'],['exchange','Exchanges'],['card','Card payments']];
const STS=[['all','All statuses'],['completed','Completed'],['pending','Pending'],['failed','Failed'],['refunded','Refunded'],['cancelled','Cancelled']];
V.activity=()=>{const u=U();const list=u.tx.filter(t=>(actF.type==='all'||t.type===actF.type)&&(actF.status==='all'||t.status===actF.status||(actF.status==='pending'&&t.status==='refund_pending'))).sort((a,b)=>b.t-a.t);
 return `<h1 class="h1">Activity</h1><p class="sub">Every payment, top-up and exchange. Tap one for details.</p>
 <div class="filters"><select class="inp" id="aType" data-testid="act-type" aria-label="Type">${TYPES.map(([k,l])=>`<option value="${k}" ${actF.type===k?'selected':''}>${l}</option>`).join('')}</select>
  <select class="inp" id="aStatus" data-testid="act-status" aria-label="Status">${STS.map(([k,l])=>`<option value="${k}" ${actF.status===k?'selected':''}>${l}</option>`).join('')}</select></div>
 <div class="card" style="padding-block:6px"><p class="hint" style="padding:6px 4px" data-testid="act-count">${list.length} transaction${list.length===1?'':'s'}</p>${list.length?list.map(txRow).join(''):'<p class="empty" data-testid="act-empty">Nothing matches these filters.</p>'}</div>`};

function detail(id){const u=U(),t=u.tx.find(x=>x.id===id);if(!t)return;detailId=id;const [sl,sc]=STATUS[t.status];
 const acts=[];
 if(t.type==='card'&&t.status==='completed')acts.push(`<button class="btn" id="dRefund" data-testid="tx-refund">Request refund</button>`);
 if(t.type==='topup'&&t.status==='failed')acts.push(`<button class="btn pri" id="dRetry" data-testid="tx-retry">Retry top-up</button>`);
 if(t.type==='send'&&t.status==='pending')acts.push(`<button class="btn dan" id="dCancel" data-testid="tx-cancel">Cancel and refund</button>`);
 modal(`<div class="between"><h2>${esc(t.title)}</h2><span class="tag ${sc}" data-testid="detail-status">${sl}</span></div>
  <p class="h1" style="margin:8px 0 14px" data-testid="detail-amount">${t.amt>0?'+':'−'}${money(Math.abs(t.amt),t.cur)}</p>
  <dl class="kv"><dt>Reference</dt><dd class="mono" data-testid="detail-ref">${t.id}</dd>${t.fee?`<dt>Card fee</dt><dd>${money(t.fee)}</dd>`:''}${t.got?`<dt>You got</dt><dd>${money(t.got,t.gcur)}</dd><dt>Rate</dt><dd class="mono">${t.rate}</dd>`:''}${t.key?`<dt>Idempotency key</dt><dd class="mono">${t.key}</dd>`:''}${t.reason?`<dt>Reason</dt><dd>${esc(t.reason)}</dd>`:''}</dl>
  <h3 style="font-size:13px;color:var(--muted);margin:16px 0 8px">Timeline</h3><ul class="timeline" data-testid="tx-timeline">${t.tl.map(([w,l])=>`<li>${esc(l)}<small>${when(w)}</small></li>`).join('')}</ul>
  ${t.status==='refund_pending'?'<p class="hint">Refunds take about 15 seconds in this lab (days in real life). This updates by itself.</p>':''}
  <div class="alert e" id="dErr" role="alert" hidden></div>
  <div class="row mt" style="justify-content:flex-end">${acts.join('')}<button class="btn" id="dClose" data-testid="detail-close">Close</button></div>`,
 v=>{v.querySelector('#dClose').onclick=closeModal;
  const rf=v.querySelector('#dRefund');if(rf)rf.onclick=()=>call(rf,v.querySelector('#dErr'),()=>{t.status='refund_pending';t.refundAt=Date.now()+15000;t.tl.push([Date.now(),'Refund requested from CoffeeLab']);toast('Refund requested');refresh()});
  const rt=v.querySelector('#dRetry');if(rt)rt.onclick=()=>{closeModal();topS=newTop();topS.amt=(t.amt/100).toFixed(2);topPrefill=true;go('topup')};
  const cn=v.querySelector('#dCancel');if(cn)cn.onclick=()=>call(cn,v.querySelector('#dErr'),()=>{t.status='cancelled';u.bal.USD-=t.amt;t.tl.push([Date.now(),'Cancelled. '+money(-t.amt)+' returned to your balance']);toast('Cancelled. Money returned.');refresh()});
 })}
const refresh=()=>{if(detailId&&!$('#veil').hidden)detail(detailId);if(['home','activity'].includes(route))render()};

/* ---------- render ---------- */
function render(){
 const root=$('#root');
 if(route==='login')root.innerHTML=V.login();
 else{const u=U(),navR=route==='verify'?'home':route;
  root.innerHTML=`<div class="shellp"><header class="apph gut"><div class="in"><div class="logo"><i></i>LabPay</div>
   <nav class="topnav" aria-label="Main">${NAV.map(([k,l])=>`<a href="#${k}" data-testid="nav-${k}" ${navR===k?'aria-current="page"':''}>${l}</a>`).join('')}</nav>
   <div class="who"><span class="av" aria-hidden="true">${initials(u.name)}</span><span class="nm" data-testid="header-user">${esc(u.name)}</span><button class="btn link" id="logout" data-testid="logout">Sign out</button></div></div></header>
   <main class="col gut" id="view">${V[route]()}</main>
   <nav class="tabbar" aria-label="Main (mobile)">${NAV.map(([k,l])=>`<a href="#${k}" data-testid="tab-${k}" ${navR===k?'aria-current="page"':''}>${svg(k)}${l}</a>`).join('')}</nav></div>`}
 bind();renderGuide();save();
}
const show=(sel,msg)=>{const e=typeof sel==='string'?$(sel):sel;if(!e)return;e.textContent=msg;e.hidden=!msg};
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600)};
function modal(html,onBind){const v=$('#veil');v.innerHTML=`<div class="modal" role="dialog" aria-modal="true">${html}</div>`;v.hidden=false;onBind(v);const f=v.querySelector('input,select,button');if(f)f.focus()}
function closeModal(){const v=$('#veil');v.hidden=true;v.innerHTML='';detailId=null;tdsOff()}
function signOut(){D.user=null;closeModal();save();go('login')}
const txPush=(u,t)=>{u.tx.push(t);return t};

/* ---------- bind per screen ---------- */
function bind(){
 const lo=$('#logout');if(lo)lo.onclick=signOut;
 document.querySelectorAll('.topnav a,.tabbar a').forEach(a=>a.onclick=()=>{if(a.getAttribute('href')==='#'+route){route='';resolve()}}); // tapping the current tab starts it fresh
 document.querySelectorAll('[data-tx]').forEach(b=>b.onclick=()=>detail(b.dataset.tx));
 const B_={login:bLogin,verify:bVerify,send:bSend,topup:bTop,exchange:bFx,activity:bAct}[route];if(B_)B_();
}
function bLogin(){
 document.querySelectorAll('[data-fill]').forEach(b=>b.onclick=()=>{const u=D.users[b.dataset.fill];$('#lPhone').value=u.phone.slice(0,3)+' '+u.phone.slice(3);$('#lPin').value=u.pin});
 $('#loginForm').onsubmit=e=>{e.preventDefault();const ph=normPhone($('#lPhone').value),pin=$('#lPin').value.trim();
  if(ph.length!==7&&ph.length!==10)return show('#lErr','Enter your mobile number.');
  if(!/^\d{6}$/.test(pin))return show('#lErr','Your PIN is 6 digits.');
  const id=Object.keys(D.users).find(k=>D.users[k].phone===ph.slice(-7)),f=D.fails[ph]||{n:0,until:0};
  if(f.until>Date.now())return show('#lErr',`Too many wrong PINs. Try again in ${Math.ceil((f.until-Date.now())/1000)} seconds. (Lab: Reset data unlocks it.)`);
  call('#lGo','#lErr',()=>{
   if(!id||D.users[id].pin!==pin){f.n++;if(f.n>=3){f.until=Date.now()+60000;f.n=0}D.fails[ph]=f;return show('#lErr',f.until>Date.now()?'Too many wrong PINs. Locked for 60 seconds.':`Wrong number or PIN. ${3-f.n} ${3-f.n===1?'try':'tries'} left.`)}
   delete D.fails[ph];D.user=id;go('home')})}}

function bVerify(){const u=U();if(u.kyc==='verified'||u.kyc==='review')return;const d=draft(u),err=$('#kErr');
 const keep=()=>{const v=id=>{const e=$(id);return e?e.value:undefined};
  if(d.step===1){d.name=v('#kName').trim();d.dob=v('#kDob');d.nat=v('#kNat')}
  if(d.step===2){d.country=v('#kCountry');d.line1=v('#kLine1').trim();d.city=v('#kCity').trim();d.post=v('#kPost').trim()}
  if(d.step===3)d.docType=v('#kDoc');
  if(d.step===5)d.consent=$('#kConsent').checked};
 const c=$('#kCountry');if(c)c.onchange=()=>{keep();d.post='';render()};
 const fi=$('#kFile');if(fi)fi.onchange=()=>{const f=fi.files[0];if(f){d.file={name:f.name,size:f.size};keep();render()}};
 document.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>{const [n,s]=b.dataset.file.split('|');d.file={name:n,size:+s};keep();render()});
 const lv=$('#kLive');if(lv)lv.onclick=()=>{liveStart=Date.now();lv.disabled=true;lv.textContent='Checking…'};
 const bk=$('#kBack');if(bk)bk.onclick=()=>{keep();d.step--;render()};
 $('#kForm').onsubmit=e=>{e.preventDefault();keep();
  if(d.step===1){if(d.name.split(/\s+/).length<2)return show(err,'Enter your full name as it appears on your ID.');
   if(!d.dob)return show(err,'Enter your date of birth.');const a=age(d.dob);
   if(a<0||new Date(d.dob)>new Date(Date.now()))return show(err,'Date of birth can\'t be in the future.');
   if(a<(B()?17:18))return show(err,'You must be 18 or older to use LabPay.'); // BUG 4: accepts 17-year-olds
   if(a>120)return show(err,'Check the year of your date of birth.');
   if(!d.nat)return show(err,'Choose your nationality.')}
  if(d.step===2){if(!d.line1||!d.city)return show(err,'Enter your street address and city.');
   if(!COUNTRY[d.country].re.test(d.post))return show(err,`That postcode doesn't look right for ${COUNTRY[d.country].l}. ${COUNTRY[d.country].rule}.`)}
  if(d.step===3){if(!d.file)return show(err,'Attach a photo or scan of your document.');
   if(!/\.(jpe?g|png|pdf)$/i.test(d.file.name))return show(err,'That file type isn\'t supported. Use JPG, PNG or PDF.');
   if(d.file.size>5*1048576)return show(err,'That file is over 5 MB. Choose a smaller one.')}
  if(d.step===4&&!d.selfie)return show(err,'Finish the liveness check first.');
  if(d.step===5){if(!d.consent)return show(err,'Tick the box to confirm your details.');
   return call('#kSubmit',err,()=>{u.kyc='review';u.kycAt=Date.now();u.kycFile=d.file.name;toast('Submitted for review');render()})}
  d.step++;render()}}

function bSend(){const u=U(),s=sendS;
 const ag=$('#sAgain');if(ag)ag.onclick=()=>{sendS=newSend();render()};
 const ed=$('#sEdit');if(ed)ed.onclick=()=>{s.step='form';render()};
 const cf=$('#sConfirm');if(cf)cf.onclick=pinStep;
 const f=$('#sForm');if(!f)return;
 const keep=()=>{s.phone=$('#sPhone').value;s.amt=$('#sAmt').value.trim();s.note=$('#sNote').value.trim()};
 document.querySelectorAll('[data-contact]').forEach(b=>b.onclick=()=>{keep();const c=CONTACTS.find(x=>x.id===b.dataset.contact);s.to=c;s.phone='';render()});
 $('#sPhone').oninput=()=>{if(s.to){s.to=null;document.querySelectorAll('[data-contact]').forEach(b=>b.setAttribute('aria-pressed','false'))}};
 f.onsubmit=e=>{e.preventDefault();keep();const err=$('#sErr');
  if(!s.to){const ph=normPhone(s.phone);if(!ph)return show(err,'Choose a contact or enter a phone number.');if(ph.length!==7&&ph.length!==10)return show(err,'Enter a valid phone number.');
   const p7=ph.slice(-7);if(p7===u.phone)return show(err,'You can\'t send money to yourself.');s.to=CONTACTS.find(c=>c.phone===p7)||{phone:p7}}
  const a=toCents(s.amt);
  if(!(a>0))return show(err,'Enter an amount, like 25.00.');
  if(a<100)return show(err,'The smallest amount you can send is $1.00.');
  if(a>u.bal.USD)return show(err,`That's more than your balance (${money(u.bal.USD)}).`);
  const left=LIMIT[2]-sentToday(u);if(a>left)return show(err,`That's over your daily limit. You can send ${money(Math.max(0,left))} more today.`);
  s.key=ikey();s.step='review';render()}}

// PIN step-up before money leaves the wallet. The Pay button must be safe to double-click.
function pinStep(){const u=U(),s=sendS;let busy=false;
 modal(`<h2>Enter your PIN</h2><p class="hint" style="margin-bottom:14px">We ask again for payments. This is called step-up authentication.</p>
  <input class="inp pinin" id="pPin" type="password" inputmode="numeric" maxlength="6" data-testid="pin-input" aria-label="PIN" autocomplete="off">
  <div class="alert e mt" id="pErr" role="alert" data-testid="pin-error" hidden></div>
  <div class="row mt" style="justify-content:flex-end"><button class="btn" id="pNo">Cancel</button><button class="btn pri" id="pGo" data-testid="pin-confirm">Pay ${money(toCents(s.amt))}</button></div>`,
 v=>{v.querySelector('#pNo').onclick=closeModal;const btn=v.querySelector('#pGo'),err=v.querySelector('#pErr');
  btn.onclick=()=>{const pin=v.querySelector('#pPin').value;
   if(pin!==u.pin){s.pinTries++;if(s.pinTries>=3){closeModal();s.step='form';s.pinTries=0;show('#sErr','');toast('Too many wrong PINs. Payment cancelled.');render();return}return show(err,`Wrong PIN. ${3-s.pinTries} ${3-s.pinTries===1?'try':'tries'} left.`)}
   if(!B()){if(busy)return;busy=true;btn.disabled=true;btn.setAttribute('aria-busy','true');btn.textContent='Sending…'} // BUG 1: no guard, a double click pays twice
   show(err,'');
   setTimeout(()=>{
    if(P.net==='fail'){busy=false;btn.disabled=false;btn.removeAttribute('aria-busy');btn.textContent='Pay '+money(toCents(s.amt));return show(err,'Something went wrong (500). You were not charged. Please try again.')}
    // The server keeps one result per idempotency key, so a retry or double click can't pay twice.
    if(!B()&&u.tx.some(t=>t.key===s.key))return;
    const a=toCents(s.amt),known=!!s.to.name,now=Date.now();
    u.bal.USD-=a;
    s.tx=txPush(u,{id:ref(),type:'send',title:'To '+(s.to.name||fmtPhone(s.to.phone)),amt:-a,cur:'USD',status:known?'completed':'pending',t:now,key:s.key,claim:!known,note:s.note,tl:known?[[now,'Sent'],[now,'Delivered']]:[[now,'Sent. Waiting for the person to claim it (7 days)']]});
    s.step='done';closeModal();save();render();
   },NET[P.net])}})}

function bTop(){const u=U(),s=topS;
 const ag=$('#tAgain');if(ag)ag.onclick=()=>{const keepCard=s.result&&s.result.status!=='completed';const old=s;topS=newTop();if(keepCard){topS.amt=old.amt}render()};
 const f=$('#tForm');if(!f)return;
 const keep=()=>{s.amt=$('#tAmt').value.trim();s.card=$('#tCard').value;s.exp=$('#tExp').value.trim();s.cvc=$('#tCvc').value.trim()};
 const sum=()=>{const a=toCents($('#tAmt').value.trim()),ok=a>0,fe=ok?fee(a):0,tot=B()?a:a+fe;$('[data-testid=topup-amount-sum]').textContent=money(ok?a:0);$('[data-testid=topup-fee]').textContent=money(fe);$('[data-testid=topup-total]').textContent=money(ok?tot:0)};
 $('#tAmt').oninput=sum;
 document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{$('#tAmt').value=b.dataset.preset+'.00';sum()});
 document.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{const c=b.dataset.card;$('#tCard').value=c.replace(/(\d{4})(?=\d)/g,'$1 ');$('#tExp').value='12/30';$('#tCvc').value='123'});
 f.onsubmit=e=>{e.preventDefault();keep();const err=$('#tErr'),a=toCents(s.amt),num=s.card.replace(/\s/g,'');
  if(!(a>0))return show(err,'Enter an amount, like 50.00.');
  if(a<1000)return show(err,'The minimum top-up is $10.00.');
  if(a>100000)return show(err,'The maximum top-up is $1,000.00.');
  if(!/^\d{13,19}$/.test(num)||!luhn(num))return show(err,'That card number isn\'t valid. Check the digits.');
  const m=s.exp.match(/^(\d{2})\s*\/\s*(\d{2})$/);if(!m||+m[1]<1||+m[1]>12)return show(err,'Enter the expiry as MM/YY.');
  const now=new Date(Date.now()),ey=2000+ +m[2],em=+m[1];if(ey<now.getFullYear()||(ey===now.getFullYear()&&em<now.getMonth()+1))return show(err,'This card has expired.');
  if(!/^\d{3,4}$/.test(s.cvc))return show(err,'Enter the 3 digits on the back of the card.');
  const kind=CARDS[num]||'ok';
  const finish=(status,reason)=>{const fe=fee(a),t=Date.now(),last=num.slice(-4);
   if(status==='completed')u.bal.USD+=a;
   txPush(u,{id:ref(),type:'topup',title:'Top-up · Visa •••• '+last,amt:a,cur:'USD',status,t,fee:fe,reason,tl:status==='completed'?[[t,'Card charged '+money(a+fe)],[t,'Added to wallet']]:[[t,reason]]});
   s.result={status,amt:a,fee:fe,reason};save();render()};
  call('#tGo',err,()=>{
   if(kind==='declined')return finish('failed','Card declined by the bank. Try a different card.');
   if(kind==='3ds'||a>=10000)return threeDS(a,fee(a),ok=>ok?finish('completed'):finish('failed','3-D Secure check failed or was cancelled.'));
   finish('completed')})}}

/* 3-D Secure: the bank's page runs in an iframe and tells us the result with postMessage. */
let tdsHandler=null,tdsTimer=null;
const tdsOff=()=>{if(tdsHandler)removeEventListener('message',tdsHandler);tdsHandler=null;clearTimeout(tdsTimer)};
const TDS_INNER=(amt)=>`<div style="font:14px/1.5 system-ui,sans-serif;color:#111;padding:16px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:15px">LabBank Secure</b><span style="font-size:12px;color:#555">Verified by Visa</span></div>
<p style="margin:0 0 10px">Approve a payment of <b>${amt}</b> to LabPay. Enter the code we sent to your phone.</p>
<input id="c" data-testid="threeds-code" inputmode="numeric" maxlength="6" aria-label="Code" style="font:16px monospace;height:40px;width:100%;box-sizing:border-box;padding:0 10px;border:1px solid #bbb;border-radius:6px;margin-bottom:8px">
<div style="display:flex;gap:8px"><button id="ok" data-testid="threeds-submit" style="flex:1;height:40px;background:#0B6E4F;color:#fff;border:0;border-radius:6px;font-weight:600;cursor:pointer">Approve</button><button id="no" data-testid="threeds-cancel" style="height:40px;padding:0 14px;background:#fff;border:1px solid #bbb;border-radius:6px;cursor:pointer">Cancel</button></div>
<p id="e" data-testid="threeds-error" style="color:#C62F2F;margin:8px 0 0;font-size:13px"></p></div>`;
// The bank page logic. It runs inside the iframe, or inline if the frame is blocked.
function tdsLogic($,send){let n=0;$('ok').onclick=()=>{if($('c').value.trim()==='1234')send('ok');else{n++;if(n>=3)send('fail');else $('e').textContent='Wrong code. '+(3-n)+' tries left.'}};$('no').onclick=()=>send('cancel')}
function threeDS(a,fe,done){let finished=false;const end=ok=>{if(finished)return;finished=true;closeModal();done(ok)};
 const amt=money(a+fe);
 modal(`<h2>Confirm with your bank</h2><p class="hint" style="margin-bottom:12px">Your bank wants to check it's you (3-D Secure).</p>
  <div class="tds" id="tdsBox"><iframe id="tdsFrame" title="Bank verification" data-testid="threeds-frame"></iframe></div>
  <p class="labhint mt">Lab: the code is <b>1234</b>. The bank page is inside an iframe, so use <code>frameLocator</code>.</p>`,v=>{
  const fr=v.querySelector('#tdsFrame');
  tdsHandler=e=>{if(!fr.contentWindow||e.source!==fr.contentWindow||!e.data||!e.data.lp3ds)return;const m=e.data.lp3ds;if(m==='ready'){clearTimeout(tdsTimer);return}end(m==='ok')};
  addEventListener('message',tdsHandler);
  fr.srcdoc=`<!doctype html><html><body style="margin:0;background:#fff">${TDS_INNER(amt)}<script>const send=m=>parent.postMessage({lp3ds:m},'*');(${tdsLogic})(i=>document.getElementById(i),send);send('ready')<\/script></body></html>`;
  // If the frame can't run (some previews block it), fall back to an inline bank form with the same test ids.
  tdsTimer=setTimeout(()=>{const box=v.querySelector('#tdsBox');if(!box)return;box.innerHTML=TDS_INNER(amt);box.dataset.testid='threeds-inline';tdsLogic(i=>box.querySelector('#'+i),m=>end(m==='ok'))},1500);
 })}

function bFx(){const u=U(),s=fxS;const err=$('#fErr');
 const amt=$('#fAmt');amt.oninput=()=>{s.amt=amt.value.trim();if(s.quote){s.quote=null;render();$('#fAmt').focus();const x=$('#fAmt');x.setSelectionRange(x.value.length,x.value.length)}else upd()};
 const upd=()=>{const a=toCents(s.amt),r=ourRate(s.to);$('[data-testid=fx-receive]').textContent=money(a>0?Math.round(a*r):0,s.to)};
 $('#fTo').onchange=()=>{s.to=$('#fTo').value;s.quote=null;render()};
 const q=$('#fQuote'),nw=$('#fNew'),go_=$('#fGo');
 const getQuote=btn=>{const a=toCents(s.amt);
  if(!(a>0))return show(err,'Enter an amount, like 100.00.');if(a<100)return show(err,'The smallest exchange is $1.00.');if(a>u.bal.USD)return show(err,`That's more than your USD balance (${money(u.bal.USD)}).`);
  call(btn,err,()=>{s.quote={rate:+ourRate(s.to).toFixed(fxDp(s.to)),amt:a,to:s.to,exp:Date.now()+QUOTE_MS};render()})};
 if(q)q.onclick=()=>getQuote(q);
 if(nw)nw.onclick=()=>getQuote(nw);
 if(go_)go_.onclick=()=>{const qq=s.quote;
  if(qq.exp<=Date.now()&&!B())return show(err,'This quote has expired. Get a new quote.'); // BUG 3: expired quotes are accepted
  if(qq.amt>u.bal.USD)return show(err,'Your balance changed. Get a new quote.');
  call(go_,err,()=>{const got=Math.round(qq.amt*qq.rate),t=Date.now();u.bal.USD-=qq.amt;u.bal[qq.to]=(u.bal[qq.to]||0)+got;
   txPush(u,{id:ref(),type:'exchange',title:'USD → '+qq.to,amt:-qq.amt,cur:'USD',got,gcur:qq.to,rate:qq.rate,status:'completed',t,tl:[[t,`Rate locked at 1 USD = ${qq.rate} ${qq.to}`],[t,'Exchanged']]});
   toast(`Exchanged ${money(qq.amt)} to ${money(got,qq.to)}`);fxS={amt:'',to:qq.to,quote:null};render()})}}

function bAct(){$('#aType').onchange=e=>{actF.type=e.target.value;render()};$('#aStatus').onchange=e=>{actF.status=e.target.value;render()}}

/* ---------- clock: timers read Date.now(), so page.clock can fast-forward them ---------- */
setInterval(()=>{if(!D.user)return;const u=U(),now=Date.now();let changed=false;
 if(u.kyc==='review'&&now-u.kycAt>=10000){const bad=/blurry/i.test(u.kycFile||'');u.kyc=bad?'rejected':'verified';u.reason=bad?'The photo of your document was blurry.':'';if(bad){u.draft.step=3;u.draft.file=null;u.draft.consent=false}else u.draft=null;toast(bad?'Verification failed':'You\'re verified. Tier 2 unlocked.');save();if(['home','verify','send'].includes(route))render()}
 u.tx.forEach(t=>{if(t.status==='refund_pending'&&now>=t.refundAt){t.status='refunded';u.bal[t.cur]-=t.amt;t.tl.push([t.refundAt,'Refunded '+money(-t.amt)+' to your balance']);changed=true}});
 if(changed){toast('Refund completed');save();refresh()}
 if(route==='exchange'&&fxS.quote){const left=fxS.quote.exp-now,el=$('#fTimer');if(el){if(left<=0&&$('#quote').dataset.expired==='false')render();else if(left>0)el.textContent=Math.ceil(left/1000)+'s'}}
 else if(route==='exchange'){const m=$('#fMid'),r=$('#fRate');if(m){m.textContent=midRate(fxS.to).toFixed(fxDp(fxS.to));r.textContent=ourRate(fxS.to).toFixed(fxDp(fxS.to))}}
 if(route==='verify'&&liveStart){const p=Math.min(1,(now-liveStart)/3000),bar=$('#liveBar');if(bar)bar.style.width=(p*100)+'%';if(p>=1){liveStart=0;const d=draft(u);d.selfie=true;save();render()}}
},250);

/* ---------- guide ---------- */
const G={
 login:{t:'Sign in',terms:[['Phone + PIN','Wallets often sign you in with a phone number and a short PIN. The PIN is checked on the server and locks after too many tries.'],['Tiers','How much you can do depends on how well we know you. Tier 1: not verified, can\'t send. Tier 2: verified, can send up to $2,000 a day.']],
  tips:['Use the one-tap buttons to sign in as each account. Each one shows a different state on Home.','Test the lock: 3 wrong PINs locks the number for 60 seconds. Use page.clock to skip the wait.','Phone numbers are cleaned before checking: "555 0101", "5550101" and "+1 555 0101" all work. Test each format.'],
  loc:[['login-phone','Mobile number'],['login-pin','PIN'],['login-submit','Sign in'],['login-error','Error message'],['fill-nadia','Lab fill button']],
  code:`async function signIn(page, phone, pin) {
  await page.getByTestId('login-phone').fill(phone);
  await page.getByTestId('login-pin').fill(pin);
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/#home/);
}
await signIn(page, '5550101', '246810');`},
 home:{t:'Home',terms:[['Multi-currency wallet','One account that holds several currencies. Each balance is stored separately, in cents.'],['KYC','Know Your Customer: checking someone\'s identity before they can move money. It is a legal rule (anti-money laundering, AML).'],['Daily limit','A cap on how much you can send in a day. It protects users and the business from fraud.']],
  tips:['Sign in as each account and check the banner state: Omar sees "Verify", Lena sees "Try again", Nadia sees none.','Read balances as numbers: strip $ and commas, then compare in cents.','After every money action, come back here and check the balance changed by the right amount.'],
  loc:[['balance-usd','USD balance'],['bal-EUR','EUR balance'],['tier-badge','Tier badge'],['kyc-banner','KYC banner (data-state)'],['limit-used','Sent today'],['tx-row','Transaction row']],
  code:`const toCents = s => Math.round(parseFloat(s.replace(/[^0-9.]/g, '')) * 100);
const before = toCents(await page.getByTestId('balance-usd').innerText());
// ...send $25...
const after = toCents(await page.getByTestId('balance-usd').innerText());
expect(before - after).toBe(2500);`},
 verify:{t:'Verify identity',terms:[['Onboarding wizard','A long form split into steps. Data must survive Back and Next.'],['Liveness check','A selfie video proves a real person is there, not a photo of a photo.'],['Asynchronous review','After you submit, the check runs in the background. The app shows In review and updates later.']],
  tips:['Test boundaries on date of birth: exactly 18 today passes, 18 tomorrow fails.','Each country has its own postcode rule. Use a data table: [country, valid, invalid].','Upload with setInputFiles, or use the lab buttons. Try a wrong type and a file over 5 MB.','After submit, use expect.poll or page.clock.fastForward to wait for the result. A file name with "blurry" gets rejected.'],
  loc:[['kyc-step','Step label'],['kyc-dob','Date of birth'],['kyc-country','Country'],['kyc-postcode','Postcode'],['kyc-file','File input'],['kyc-liveness-start','Start liveness'],['kyc-consent','Consent'],['kyc-next','Continue'],['kyc-back','Back'],['kyc-submit','Submit'],['kyc-error','Error']],
  code:`await page.getByTestId('kyc-file').setInputFiles({
  name: 'passport.jpg', mimeType: 'image/jpeg',
  buffer: Buffer.alloc(1024 * 1024),
});
await page.getByTestId('kyc-next').click();
await expect(page.getByTestId('kyc-step')).toContainText('Step 4 of 5');`},
 send:{t:'Send money',terms:[['Step-up authentication','Asking for the PIN again right before a payment, even though you are signed in.'],['Idempotency key','A unique id sent with a payment. If the same request arrives twice (double click, retry), the server makes only one payment.'],['Pending vs completed','Money to someone not on LabPay waits as Pending until they claim it. If they don\'t, it comes back.']],
  tips:['Double-click Pay and check only one new row appears in Activity. That is an idempotency test.','Check the limit boundary: exactly the amount left today passes, 1 cent more fails.','Send to 555 0199 (not a user) to get a Pending payment, then cancel it in Activity.','Set Network to Errors, pay, then switch back and pay again. You should be charged once.'],
  loc:[['send-contact-sam','Contact'],['send-phone','Phone'],['send-amount','Amount'],['send-continue','Continue'],['send-error','Error'],['review-idem','Idempotency key'],['send-confirm','Send'],['pin-input','PIN'],['pin-confirm','Pay'],['send-status','Result status']],
  code:`await page.getByTestId('send-contact-sam').click();
await page.getByTestId('send-amount').fill('25');
await page.getByTestId('send-continue').click();
await page.getByTestId('send-confirm').click();
await page.getByTestId('pin-input').fill('246810');
await page.getByTestId('pin-confirm').dblclick();
await expect(page.getByTestId('send-status')).toHaveText('Completed');
await page.goto('#activity');
await expect(page.getByTestId('tx-row').filter({ hasText: 'Sam Rivera' })
  .filter({ hasText: 'Just now' })).toHaveCount(1);`},
 topup:{t:'Top up',terms:[['Card fee','Card networks charge the wallet, so many wallets pass it on: here 2.9% + $0.30.'],['Test cards','Payment providers give fake card numbers that always succeed, decline or ask for 3-D Secure. Never test with real cards.'],['3-D Secure','The bank shows its own page to confirm it\'s you. It often runs in an iframe, so tests must switch into the frame.']],
  tips:['Work out the fee in your test: Math.round(amount × 0.029) + 30 cents. $50 → $1.75 fee, $51.75 total.','Test min and max: $9.99 and $1,000.01 fail, $10.00 and $1,000.00 pass.','Top-ups of $100 or more, and card 3220, always ask for 3-D Secure.','Card numbers are checked with the Luhn formula, so 4242 4242 4242 4241 is invalid.'],
  loc:[['topup-amount','Amount'],['topup-preset-50','Preset'],['card-number','Card number'],['card-exp','Expiry'],['card-cvc','CVC'],['topup-fee','Fee'],['topup-total','Total'],['topup-submit','Top up'],['threeds-frame','3-D Secure iframe'],['threeds-code','Code (inside frame)'],['topup-result','Result (data-status)']],
  code:`await page.getByTestId('topup-amount').fill('120');
await page.getByTestId('lab-card-ok').click();
await page.getByTestId('topup-submit').click();
const bank = page.frameLocator('[data-testid=threeds-frame]');
await bank.getByTestId('threeds-code').fill('1234');
await bank.getByTestId('threeds-submit').click();
await expect(page.getByTestId('topup-result'))
  .toHaveAttribute('data-status', 'completed');`},
 exchange:{t:'Exchange',terms:[['Mid-market rate','The real rate between two currencies, halfway between buy and sell. It moves all the time.'],['Spread','The wallet\'s margin: you get 1% less than the mid-market rate here.'],['Quote lock','When you ask for a quote, the rate is fixed for 30 seconds. After that you need a new one.']],
  tips:['The rate moves with time. Install page.clock first so the rate stays still in your test.','Check You get = amount × locked rate, rounded to the cent.','Use page.clock.fastForward(\'00:31\') to expire the quote, then check Exchange is refused.','Check the USD balance goes down and the other currency goes up.'],
  loc:[['fx-amount','You pay'],['fx-to','Currency'],['fx-rate','Our rate'],['fx-get-quote','Get quote'],['fx-timer','Countdown'],['fx-quote','Quote (data-expired)'],['fx-confirm','Exchange'],['fx-refresh','New quote'],['fx-error','Error']],
  code:`await page.clock.install();
await page.goto('/apps/pay/index.html#exchange');
await page.getByTestId('fx-amount').fill('100');
await page.getByTestId('fx-get-quote').click();
await page.clock.fastForward('00:31');
await page.getByTestId('fx-confirm').click();
await expect(page.getByTestId('fx-error')).toContainText('expired');`},
 activity:{t:'Activity',terms:[['Transaction status','Completed, Pending, Failed, Refunded, Cancelled. Tests should check the status, not just that a row exists.'],['Refund vs chargeback','A refund is the shop giving money back. A chargeback is the bank forcing it back after a dispute. Both take days.'],['Reference','A unique id for each transaction. Support teams use it to find a payment.']],
  tips:['Filter by type and status, then check every row shown matches (data-type, data-status).','Request a refund on CoffeeLab. It changes to Refunded after 15 seconds. Use expect.poll or page.clock.','Retry the failed top-up: it should open Top up with the amount filled in.'],
  loc:[['act-type','Type filter'],['act-status','Status filter'],['tx-row','Row (data-type, data-status)'],['detail-status','Status in detail'],['tx-timeline','Timeline'],['tx-refund','Request refund'],['tx-retry','Retry'],['tx-cancel','Cancel pending']],
  code:`await page.getByTestId('act-status').selectOption('pending');
for (const row of await page.getByTestId('tx-row').all()) {
  await expect(row).toHaveAttribute('data-status', /pending/);
}`}
};
const SCEN=[
 ['e','Sign in as Nadia, Omar and Lena; Home shows the right tier and KYC banner.'],['e','A top-up of $9.99 or $1,000.01 shows an error.'],['e','Card 4000 0000 0000 0002 is declined and a Failed top-up appears in Activity.'],
 ['m','Top up $50: fee $1.75, charged $51.75, balance up by $50.00.'],['m','KYC wizard keeps everything you typed when you press Back.'],['m','Postcode rules per country: US 5 digits, UK like SW1A 1AA, BD 4 digits.'],['m','Send $25 to Sam: balance down $25 and Activity shows Completed.'],['m','Send to 555 0199: status Pending; Cancel returns the money.'],
 ['h','Top up $120: pass 3-D Secure inside the iframe with code 1234.'],['h','With page.clock, a quote expires after 30 seconds and Exchange is refused.'],['h','Double-click Pay: only one payment is made (idempotency).'],['h','Submit KYC as Omar and wait for Verified without fixed sleeps; a "blurry" file gets Rejected.']
];
const BUGS=[
 ['Send','Double-clicking Pay sends the money twice.','Pay is not disabled and the idempotency key is not checked. Test: dblclick pin-confirm, then count new rows in Activity.'],
 ['Top up','The total charged leaves out the card fee.','Fee shows $1.75 but the total is $50.00. Test: total = amount + fee.'],
 ['Exchange','An expired quote is still accepted.','Wait past 30 seconds and press Exchange: it goes through at the old rate. Test with page.clock.fastForward.'],
 ['Verify','A 17-year-old can pass the date of birth step.','The age check uses 17. Test: a birthday 17 years ago is refused, exactly 18 years ago passes.'],
 ['Send','A Tier 1 (not verified) user can send money.','Sign in as Omar and open Send. Test: Omar sees "Verify your identity first", not the form.']
];
const ACCTS=[['555 0101','246810','Nadia Karim','Verified, Tier 2, $1,245.30'],['555 0102','135790','Omar Haddad','Not verified, Tier 1'],['555 0103','112233','Lena Brandt','KYC rejected (blurry photo)']];

function renderGuide(){
 const g=$('#guide');g.hidden=!P.guide;document.body.classList.toggle('gopen',P.guide);$('#guideBtn').classList.toggle('on',P.guide);$('#guideBtn').setAttribute('aria-expanded',P.guide);
 const tabs=[['screen','This screen'],['scen','Scenarios'],['accts','Test data'],['bugs','Bug hunt']];
 $('#gtabs').innerHTML=tabs.map(([k,l])=>`<button role="tab" data-tab="${k}" data-testid="guide-tab-${k}" aria-selected="${P.tab===k}">${l}</button>`).join('');
 const s=G[route];let h='';
 if(P.tab==='screen'){$('#gTitle').textContent='Guide · '+s.t;
  h=`<h3>Fintech basics</h3>${s.terms.map(([a,b])=>`<div class="term"><b>${a}</b>${esc(b)}</div>`).join('')}<h3>Testing tips</h3><ul>${s.tips.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h3>Locators (data-testid)</h3>${s.loc.map(([a,b])=>`<div class="loc"><code>${a}</code><span>${b}</span></div>`).join('')}<h3>Playwright example</h3><pre>${esc(s.code)}</pre>`}
 if(P.tab==='scen'){$('#gTitle').textContent='Guide · Scenarios';const n=SCEN.filter((x,i)=>P.scen[i]).length;
  h=`<p class="prog" data-testid="scen-progress">${n} of ${SCEN.length} automated. Tick one when your test passes.</p>${SCEN.map(([l,t],i)=>`<label class="sc"><input type="checkbox" data-scen="${i}" ${P.scen[i]?'checked':''}><span>${t}<span class="lv ${l}">${{e:'Easy',m:'Medium',h:'Hard'}[l]}</span></span></label>`).join('')}`}
 if(P.tab==='accts'){$('#gTitle').textContent='Guide · Test data';
  h=`<h3>Accounts</h3><div class="scroll"><table><thead><tr><th>Phone (+1)</th><th>PIN</th><th>Who</th></tr></thead><tbody>${ACCTS.map(r=>`<tr><td><code>${r[0]}</code></td><td><code>${r[1]}</code></td><td>${r[2]}<br><span class="hint" style="margin:0">${r[3]}</span></td></tr>`).join('')}</tbody></table></div>
  <h3>Contacts</h3><ul><li>Sam Rivera 555 0111, Priya Shah 555 0112, Jonas Weber 555 0113.</li><li>Any other number (like 555 0199) is not on LabPay: payments stay Pending.</li></ul>
  <h3>Test cards (any future expiry, any CVC)</h3><div class="scroll"><table><tbody><tr><td><code>4242 4242 4242 4242</code></td><td>Works</td></tr><tr><td><code>4000 0000 0000 0002</code></td><td>Declined</td></tr><tr><td><code>4000 0000 0000 3220</code></td><td>Always asks for 3-D Secure</td></tr></tbody></table></div>
  <p class="hint">3-D Secure code: <code>1234</code>. Top-ups of $100 or more always ask for it.</p>
  <h3>Network</h3><div class="netsel" role="radiogroup" aria-label="Network">${[['normal','Normal','Requests take 0.4 s.'],['slow','Slow','Requests take 2.5 s. Practise waiting for results.'],['fail','Errors','Every request fails with a 500 error. Nothing is charged.']].map(([k,l,d])=>`<label><input type="radio" name="net" value="${k}" data-testid="lab-net-${k}" ${P.net===k?'checked':''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
  <h3>Rules in this lab</h3><ul><li>Tier 1 can't send. Tier 2 can send $2,000 a day.</li><li>Top-up: $10 to $1,000, fee 2.9% + $0.30.</li><li>FX mid rates near EUR 0.92, GBP 0.79, BDT 110; spread 1%; quotes last 30 s.</li><li>KYC review takes 10 s. A file name with "blurry" is rejected.</li><li>Refunds take 15 s. Wrong PIN 3 times locks sign-in for 60 s.</li><li>Reset data puts everything back. Ticked scenarios are kept.</li></ul>`}
 if(P.tab==='bugs'){$('#gTitle').textContent='Guide · Bug hunt';const n=BUGS.filter((x,i)=>P.found[i]).length;
  h=`<p class="prog">${P.bug?'<b style="color:var(--danger)">Bug hunt is on.</b> 5 bugs are planted.':'Bug hunt is off, so the app works correctly. Turn it on in the toolbar to plant 5 bugs.'} Found ${n} of 5.</p>${BUGS.map(([w,t,x],i)=>`<div class="bug"><div class="where">Bug ${i+1} · ${w}</div><label class="sc" style="border:0;padding:4px 0"><input type="checkbox" data-found="${i}" ${P.found[i]?'checked':''}><span>I found it</span></label><details><summary>Reveal</summary><p style="margin-top:6px"><b>${esc(t)}</b></p><p class="hint">${esc(x)}</p></details></div>`).join('')}`}
 $('#gbody').innerHTML=h;
 const np=$('#netPill');np.hidden=P.net==='normal';np.textContent=P.net==='slow'?'Slow network':'Errors on';np.className='netpill'+(P.net==='slow'?' slow':'');
}

/* ---------- lab controls ---------- */
$('#guideBtn').onclick=()=>{P.guide=!P.guide;renderGuide();save()};
$('#guideClose').onclick=()=>{P.guide=false;renderGuide();save()};
$('#bugHuntBtn').onclick=()=>{P.bug=!P.bug;$('#bugHuntBtn').setAttribute('aria-checked',P.bug);toast(P.bug?'Bug hunt on: 5 bugs planted':'Bug hunt off');render()};
$('#resetBtn').onclick=()=>{D=seed();sendS=newSend();topS=newTop();fxS={amt:'',to:'EUR',quote:null};actF={type:'all',status:'all'};liveStart=0;closeModal();toast('Data reset. Sign in again.');save();history.replaceState(null,'','#login');resolve()};
$('#gtabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){P.tab=b.dataset.tab;renderGuide();save()}};
$('#gbody').onchange=e=>{const t=e.target;if(t.dataset.scen!=null)P.scen[t.dataset.scen]=t.checked;if(t.dataset.found!=null)P.found[t.dataset.found]=t.checked;if(t.name==='net'){P.net=t.value;toast('Network: '+t.parentElement.querySelector('b').textContent)}renderGuide();save()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#veil').hidden)closeModal()});
$('#veil').onclick=e=>{if(e.target.id==='veil')closeModal()};

$('#bugHuntBtn').setAttribute('aria-checked',P.bug);
if(matchMedia('(max-width:1099px)').matches)P.guide=false;
addEventListener('hashchange',resolve);
resolve();
})();
