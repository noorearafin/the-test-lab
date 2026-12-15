/* LabTax app logic. Planted bugs are marked BUG n and only run when Bug hunt is on. */
(()=>{
/* ---------- helpers ---------- */
const KEY='labtax-data-v1',PKEY='labtax-progress';
const load=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v||f()}catch(e){return f()}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));localStorage.setItem(PKEY,JSON.stringify(P))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
// All money is kept in cents to avoid floating point errors.
const money=c=>(c<0?'−':'')+'$'+(Math.abs(c)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const toCents=v=>{const s=String(v??'').replace(/[$,\s]/g,'');if(s==='')return 0;if(!/^\d+(\.\d{1,2})?$/.test(s))return NaN;return Math.round(parseFloat(s)*100)};
const amt=v=>{const c=toCents(v);return isNaN(c)?0:c};
const DAY=86400000;
const whole=c=>'$'+(c/100).toLocaleString('en-US');
const fmtDate=t=>new Date(t).toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'});
const fmtTime=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const initials=n=>n.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();
const rid=(p,n=6)=>p+Math.random().toString().slice(2,2+n);
const ICON={dashboard:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',return:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>',payments:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>',documents:'<path d="M3 7h7l2 2h9v10H3z"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- tax rules ---------- */
// Progressive slabs: each rate applies only to the part of taxable income inside its band.
const SLABS={single:[[0,1000000,0],[1000000,4000000,10],[4000000,9000000,20],[9000000,Infinity,30]],
 joint:[[0,2000000,0],[2000000,8000000,10],[8000000,18000000,20],[18000000,Infinity,30]]};
const STD={single:1200000,joint:2400000};
const CREDIT=50000,HEALTH_CAP=200000,PENSION_PCT=10,LATE_FEE=10000;

/* ---------- seed ---------- */
const emptyReturn=()=>({filing:'single',deps:'0',employer:'',salary:'',withheld:'',free:[],interest:'',ded:'standard',pension:'',donations:'',health:''});
const seed=()=>{const now=Date.now(),ty=new Date(now).getFullYear()-1;return {
 ty,deadline:now+45*DAY,user:null,
 users:{
  amina:{name:'Amina Rahman',tin:'123-456-789',pw:'Tax@123',email:'amina@mail.test',bank:null,ret:{status:'none'},items:[],pays:[],docs:[],refund:null},
  daniel:{name:'Daniel Okafor',tin:'234-567-890',pw:'Tax@123',email:'daniel@mail.test',bank:null,
   ret:{status:'draft',step:2,max:2,saved:now-2*DAY,data:Object.assign(emptyReturn(),{filing:'joint',deps:'1',free:[{id:'f1',client:'Northwind Ltd',amt:'36,000'},{id:'f2',client:'Blue Owl Studio',amt:'28,500'}]})},
   items:[{id:'N24-0071',title:`Balance from tax year ${ty-1}`,amt:35000,paid:0,due:now+20*DAY}],pays:[],
   docs:[{id:'N24-0071',kind:'notice',title:`Notice of balance due, tax year ${ty-1}`,t:now-40*DAY,lines:[`Tax year: ${ty-1}`,'Balance due: $350.00',`Pay by: ${fmtDate(now+20*DAY)}`,'Pay online in LabTax under Payments.']}],refund:null},
  grace:{name:'Grace Liu',tin:'345-678-901',pw:'Tax@123',email:'grace@mail.test',bank:null,
   ret:{status:'assessed',step:5,max:5,submittedAt:now-6*DAY,assessedAt:now-5*DAY,ack:`ACK-${ty}-480215`,data:Object.assign(emptyReturn(),{employer:'Harbor Clinic',salary:'52,000',withheld:'3,430'})},
   items:[],pays:[],refund:{amt:43000,status:'hold'},
   docs:[{id:`ACK-${ty}-480215`,kind:'ack',title:`Return received, tax year ${ty}`,t:now-6*DAY,lines:[`Acknowledgement: ACK-${ty}-480215`,`Tax year: ${ty}`,'We received your return.']},
    {id:'AS-480215',kind:'notice',title:`Assessment notice, tax year ${ty}`,t:now-5*DAY,lines:[`Tax year: ${ty}`,'Tax: $3,000.00','Tax already paid: $3,430.00','Refund: $430.00','Add bank details in your profile to receive it.']}]}
 },
 fails:{}
}};
let D=load(KEY,seed);
let P=load(PKEY,()=>({bug:false,scen:{},found:{},guide:true,tab:'screen',net:'normal'}));
const B=()=>P.bug;
const U=()=>D.users[D.user];
const late=()=>Date.now()>D.deadline&&!B(); // BUG 5: no late fee after the deadline
// BUG 4: with Bug hunt on, deductions are not restored from a saved draft
if(B())Object.values(D.users).forEach(u=>{if(u.ret.status==='draft')Object.assign(u.ret.data,{ded:'standard',pension:'',donations:'',health:''})});

/* ---------- calculation ---------- */
function calc(d,lateFee){
 const salary=amt(d.salary),interest=amt(d.interest),free=d.free.reduce((s,r)=>s+amt(r.amt),0),income=salary+free+interest;
 const pension=amt(d.pension),cap=Math.round(income*PENSION_PCT/100),pensionUsed=B()?pension:Math.min(pension,cap); // BUG 2: pension cap not applied
 const healthUsed=Math.min(amt(d.health),HEALTH_CAP),itemised=pensionUsed+amt(d.donations)+healthUsed;
 const deduction=d.ded==='standard'?STD[d.filing]:itemised,taxable=Math.max(0,income-deduction);
 const key=d.filing==='joint'&&!B()?'joint':'single'; // BUG 1: joint filers get single thresholds
 const bands=SLABS[key].map(([lo,hi,rate])=>{const a=Math.max(0,Math.min(taxable,hi)-lo);return {lo,hi,rate,a,tax:Math.round(a*rate/100)}});
 const tax=bands.reduce((s,b)=>s+b.tax,0),credits=(parseInt(d.deps,10)||0)*CREDIT,after=Math.max(0,tax-credits);
 const fee=lateFee?LATE_FEE:0,withheld=amt(d.withheld),balance=after+fee-withheld;
 return {salary,free,interest,income,pensionUsed,cap,healthUsed,itemised,deduction,taxable,bands,tax,credits,after,fee,withheld,balance};
}

/* ---------- PDF (a tiny one-page PDF, built by hand) ---------- */
function pdfBlob(title,lines){
 const e=s=>String(s).replace(/[^\x20-\x7E]/g,'-').replace(/([\\()])/g,'\\$1');
 const body=['LabTax · Tax Service of Labland'.replace('·','-'),'',...lines,'',`Generated ${new Date(Date.now()).toISOString().slice(0,10)}. This is a demo document.`];
 const content=`BT /F2 18 Tf 50 790 Td (${e(title)}) Tj ET\nBT /F1 11 Tf 15 TL 50 760 Td ${body.map(l=>`(${e(l)}) Tj T*`).join(' ')} ET`;
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',`<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
 let out='%PDF-1.4\n';const offs=[];objs.forEach((o,i)=>{offs.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
 const x=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n${offs.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
 return new Blob([out],{type:'application/pdf'});
}
function download(doc){const u=U(),a=document.createElement('a');a.href=URL.createObjectURL(pdfBlob(doc.title,[`Taxpayer: ${u.name} (TIN ${u.tin})`,...doc.lines]));a.download=`LabTax-${doc.id}.pdf`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Downloading '+a.download)}

/* ---------- fake network ---------- */
const NET={normal:400,slow:2500,fail:600};
function call(btn,errEl,fn,onFail){
 const b=typeof btn==='string'?$(btn):btn;if(b){b.disabled=true;b.setAttribute('aria-busy','true');b.dataset.label=b.textContent;b.textContent='Please wait…'}
 if(errEl)show(errEl,'');
 setTimeout(()=>{
  if(b&&document.body.contains(b)){b.disabled=false;b.removeAttribute('aria-busy');b.textContent=b.dataset.label}
  if(P.net==='fail'){const m='The service is unavailable (500). Your data is safe. Please try again.';if(errEl)show(errEl,m);else toast(m);if(onFail)onFail();return}
  fn();save();
 },NET[P.net]);
}

/* ---------- routing ---------- */
const NAV=[['dashboard','Dashboard'],['return','Tax return'],['payments','Payments'],['documents','Documents'],['profile','Profile']];
let route='login';
const go=r=>{location.hash=r};
function resolve(){
 let r=(location.hash||'#login').slice(1);
 if(![...NAV.map(n=>n[0]),'login','register'].includes(r))r='login';
 if(!D.user){if(r!=='register')r='login'}else if(r==='login'||r==='register')r='dashboard';
 route=r;render();
}

/* ---------- views ---------- */
const V={};
const fill=`<div class="labfill" aria-label="Lab: fill a test account">Lab: fill
 <button type="button" data-fill="amina" data-testid="fill-amina">Amina · not started</button>
 <button type="button" data-fill="daniel" data-testid="fill-daniel">Daniel · draft</button>
 <button type="button" data-fill="grace" data-testid="fill-grace">Grace · filed</button></div>`;
V.login=()=>`<div class="auth gut"><div class="logo"><i></i><span>LabTax<small>Tax Service of Labland</small></span></div>
 <div class="card"><h1 class="h1">Sign in</h1><p class="sub">File your tax return for ${D.ty} and pay what you owe.</p>
 <form id="loginForm" class="stack" novalidate>
  <div><label class="l" for="lTin">Taxpayer ID (TIN)</label><input class="inp mono" id="lTin" data-testid="login-tin" inputmode="numeric" placeholder="123-456-789" autocomplete="username"></div>
  <div><label class="l" for="lPw">Password</label><input class="inp" id="lPw" type="password" data-testid="login-password" autocomplete="current-password"></div>
  <div class="alert e" id="lErr" role="alert" data-testid="login-error" hidden></div>
  <button class="btn pri wide" id="lGo" data-testid="login-submit">Sign in</button>
 </form><p class="hint" style="text-align:center;margin-top:14px">New taxpayer? <a href="#register" data-testid="register-link" style="color:var(--brand);font-weight:600">Register</a></p></div>
 ${fill}<p class="hint" style="text-align:center;margin-top:10px">All test passwords are <code>Tax@123</code>.</p></div>`;

const PWRULES=[['len','8 or more characters',p=>p.length>=8],['up','An uppercase letter',p=>/[A-Z]/.test(p)],['num','A number',p=>/\d/.test(p)],['sym','A symbol, like @ or #',p=>/[^A-Za-z0-9]/.test(p)]];
V.register=()=>`<div class="auth gut"><div class="logo"><i></i><span>LabTax<small>Tax Service of Labland</small></span></div>
 <div class="card"><h1 class="h1">Register</h1><p class="sub">Create an account with the Taxpayer ID on your tax card.</p>
 <form id="regForm" class="stack" novalidate>
  <div><label class="l" for="rName">Full name</label><input class="inp" id="rName" data-testid="reg-name" autocomplete="name"></div>
  <div><label class="l" for="rTin">Taxpayer ID (TIN)</label><input class="inp mono" id="rTin" data-testid="reg-tin" inputmode="numeric" placeholder="000-000-000"><p class="hint">9 digits. Dashes are optional.</p></div>
  <div><label class="l" for="rDob">Date of birth</label><input class="inp" id="rDob" type="date" data-testid="reg-dob"></div>
  <div><label class="l" for="rEmail">Email</label><input class="inp" id="rEmail" type="email" data-testid="reg-email" autocomplete="email"></div>
  <div><label class="l" for="rPw">Password</label><input class="inp" id="rPw" type="password" data-testid="reg-password" autocomplete="new-password">
   <ul class="pwcheck" data-testid="pw-rules">${PWRULES.map(([k,l])=>`<li data-rule="${k}" data-testid="pw-rule-${k}">${l}</li>`).join('')}</ul></div>
  <div><label class="l" for="rPw2">Confirm password</label><input class="inp" id="rPw2" type="password" data-testid="reg-confirm" autocomplete="new-password"></div>
  <div class="alert e" id="rErr" role="alert" data-testid="reg-error" hidden></div>
  <button class="btn pri wide" id="rGo" data-testid="reg-submit">Create account</button>
 </form><p class="hint" style="text-align:center;margin-top:14px">Already registered? <a href="#login" style="color:var(--brand);font-weight:600">Sign in</a></p></div></div>`;

const RSTATUS={none:['Not started',''],draft:['Draft','w'],submitted:['Submitted','b'],assessed:['Assessed','g']};
const owed=u=>u.items.reduce((s,i)=>s+Math.max(0,i.amt-i.paid),0);
const daysLeft=()=>Math.ceil((D.deadline-Date.now())/DAY);
const REFUND={hold:['On hold: add bank details','w'],processing:['Processing','b'],paid:['Paid','g']};
V.dashboard=()=>{const u=U(),r=u.ret,[sl,sc]=RSTATUS[r.status],o=owed(u),dl=daysLeft();
 const cta=r.status==='none'?'<a class="btn pri sm" href="#return" data-testid="dash-start">Start return</a>':r.status==='draft'?'<a class="btn pri sm" href="#return" data-testid="dash-continue">Continue</a>':'<a class="btn sm" href="#return" data-testid="dash-view">View</a>';
 return `<h1 class="h1">Hello, ${esc(u.name.split(' ')[0])}</h1><p class="sub">Tax year ${D.ty} · TIN <span class="mono">${u.tin}</span></p>
 ${dl<=0?`<div class="alert e banner" data-testid="deadline-banner" data-state="late"><div><b>The filing deadline has passed</b>Returns filed now get a ${money(LATE_FEE)} late fee.</div></div>`:r.status==='none'||r.status==='draft'?`<div class="alert w banner" data-testid="deadline-banner" data-state="open"><div><b>File by ${fmtDate(D.deadline)}</b>You have ${dl} day${dl===1?'':'s'} left. Late returns get a ${money(LATE_FEE)} fee.</div></div>`:''}
 <div class="g3 mt">
  <div class="card stat"><span>Tax return ${D.ty}</span><div style="margin:8px 0 10px"><span class="tag ${sc}" data-testid="dash-return-status" style="font-size:14px">${sl}</span></div><p class="hint" style="margin:0 0 10px">${r.status==='draft'?'Step '+r.step+' of 5 · saved '+fmtTime(r.saved):r.status==='none'?'Takes about 10 minutes.':'Acknowledgement '+r.ack}</p>${cta}</div>
  <div class="card stat"><span>You owe</span><b data-testid="dash-owed">${money(o)}</b>${o>0?'<a class="btn pri sm" href="#payments" data-testid="dash-pay">Pay now</a>':'<p class="hint" style="margin:0">Nothing to pay.</p>'}</div>
  <div class="card stat"><span>Refund</span><b data-testid="dash-refund">${u.refund?money(u.refund.amt):money(0)}</b>${u.refund?`<span class="tag ${REFUND[u.refund.status][1]}" data-testid="dash-refund-status">${REFUND[u.refund.status][0]}</span>${u.refund.status==='hold'?' <a class="btn link" href="#profile" data-testid="dash-add-bank">Add bank</a>':''}`:'<p class="hint" style="margin:0">No refund yet.</p>'}</div>
 </div>
 <div class="g2 mt"><div class="card"><h2>Deadline</h2><div class="deadline"><span class="num" data-testid="days-left">${Math.max(0,dl)}</span><div><b>days left</b><p class="hint" style="margin:0">Deadline ${fmtDate(D.deadline)}</p></div></div></div>
 <div class="card"><div class="between" style="margin-bottom:4px"><h2 style="margin:0">Latest documents</h2><a class="btn link" href="#documents">See all</a></div>
 ${u.docs.length?`<div class="list">${u.docs.slice().sort((a,b)=>b.t-a.t).slice(0,3).map(d=>`<div class="li"><div><b>${esc(d.title)}</b><small>${fmtDate(d.t)}</small></div><div class="r"><button class="btn sm" data-dl="${d.id}">PDF</button></div></div>`).join('')}</div>`:'<p class="empty">No documents yet.</p>'}</div></div>`};

/* Tax return wizard */
const STEPS=['About you','Income','Deductions','Review','Declare'];
V.return=()=>{const u=U(),r=u.ret;
 if(r.status==='none')return `<h1 class="h1">Tax return ${D.ty}</h1><p class="sub">For income from 1 January to 31 December ${D.ty}.</p>
  <div class="card"><h2>Before you start</h2><ul style="margin:0 0 16px;padding-left:18px;line-height:1.9"><li>Your employer's certificate (salary and tax already taken)</li><li>Invoices or records of freelance income</li><li>Bank interest statements</li><li>Receipts for pension, donations and health insurance, if you itemise</li></ul>
  <p class="hint" style="margin-bottom:14px">Your answers save as you type. You can stop and come back any time before ${fmtDate(D.deadline)}.</p><button class="btn pri" id="rtStart" data-testid="return-start">Start return</button></div>`;
 if(r.status!=='draft'){const c=r.calc||calc(r.data,false),as=r.status==='assessed';
  return `<h1 class="h1">Tax return ${D.ty}</h1><p class="sub">Acknowledgement <span class="mono" data-testid="ack-number">${r.ack}</span></p>
  <div class="card"><div class="between"><h2 style="margin:0">Status</h2><span class="tag ${as?'g':'b'}" data-testid="return-status">${as?'Assessed':'Submitted'}</span></div>
  <ul class="timeline mt" data-testid="return-timeline"><li class="on">Submitted<small>${fmtTime(r.submittedAt)}</small></li><li class="${as?'on':''}">Processing<small>${as?'Done':'Usually a few days. 10 seconds in this lab.'}</small></li><li class="${as?'on':''}">Assessed<small>${as?fmtTime(r.assessedAt):'Waiting'}</small></li></ul>
  <div class="result ${c.balance>0?'owe':'ref'} mt" data-testid="return-result" data-kind="${c.balance>0?'owe':'refund'}"><span>${c.balance>0?'You owe':'Refund'}</span><b data-testid="return-balance">${money(Math.abs(c.balance))}</b></div>
  <div class="row mt"><button class="btn" data-dl="${r.ack}" data-testid="ack-download">Download acknowledgement (PDF)</button>${as&&c.balance>0?'<a class="btn pri" href="#payments">Pay now</a>':''}</div></div>`}
 const d=r.data,s=r.step;let body='';
 if(s===1)body=`<div><span class="l">Filing status</span><div class="choice" role="radiogroup">${[['single','Single','Filing for yourself only.'],['joint','Married, filing jointly','One return for you and your spouse. Bands and the standard deduction are doubled.']].map(([k,l,h])=>`<label><input type="radio" name="filing" value="${k}" data-f="filing" data-testid="filing-${k}" ${d.filing===k?'checked':''}><span><b>${l}</b><small>${h}</small></span></label>`).join('')}</div></div>
  <div style="max-width:220px"><label class="l" for="fDeps">Dependants</label><input class="inp" id="fDeps" data-f="deps" data-testid="deps" inputmode="numeric" value="${esc(d.deps)}"><p class="hint">Children or relatives you support. ${money(CREDIT)} credit each.</p></div>`;
 if(s===2)body=`<p class="sect">Employment</p>
  <div><label class="l" for="fEmp">Employer name</label><input class="inp" id="fEmp" data-f="employer" data-testid="employer" value="${esc(d.employer)}"></div>
  <div class="g2k"><div><label class="l" for="fSal">Salary</label><div class="pfx"><span>$</span><input class="inp" id="fSal" data-f="salary" data-testid="salary" inputmode="decimal" value="${esc(d.salary)}" placeholder="0.00"></div></div>
  <div><label class="l" for="fWh">Tax already taken</label><div class="pfx"><span>$</span><input class="inp" id="fWh" data-f="withheld" data-testid="withheld" inputmode="decimal" value="${esc(d.withheld)}" placeholder="0.00"></div></div></div>
  <p class="sect">Freelance income</p><div id="freeRows" data-testid="free-rows">${d.free.length?d.free.map((f,i)=>`<div class="frow" data-testid="free-row" data-id="${f.id}"><div><label class="l" for="fc${f.id}">Client</label><input class="inp" id="fc${f.id}" data-row="${f.id}" data-k="client" data-testid="free-client" value="${esc(f.client)}"></div><div><label class="l" for="fa${f.id}">Amount</label><div class="pfx"><span>$</span><input class="inp" id="fa${f.id}" data-row="${f.id}" data-k="amt" data-testid="free-amount" inputmode="decimal" value="${esc(f.amt)}"></div></div><button type="button" class="btn sm" data-del="${f.id}" data-testid="free-remove" aria-label="Remove row ${i+1}">Remove</button></div>`).join(''):'<p class="hint" style="margin:0">No freelance income added.</p>'}</div>
  <div><button type="button" class="btn sm" id="fAdd" data-testid="free-add">+ Add freelance income</button></div>
  <p class="sect">Other</p><div style="max-width:320px"><label class="l" for="fInt">Bank interest</label><div class="pfx"><span>$</span><input class="inp" id="fInt" data-f="interest" data-testid="interest" inputmode="decimal" value="${esc(d.interest)}" placeholder="0.00"></div></div>`;
 if(s===3){const c=calc(d,false);body=`<div class="choice" role="radiogroup">${[['standard','Standard deduction',`${money(STD[d.filing])} for ${d.filing==='joint'?'joint filers':'single filers'}. No receipts needed.`],['itemised','Itemise','Add up pension, donations and health insurance. Worth it if the total is more than the standard deduction.']].map(([k,l,h])=>`<label><input type="radio" name="ded" value="${k}" data-f="ded" data-testid="ded-${k}" ${d.ded===k?'checked':''}><span><b>${l}</b><small>${h}</small></span></label>`).join('')}</div>
  ${d.ded==='itemised'?`<div class="g2k"><div><label class="l" for="fPen">Pension contributions</label><div class="pfx"><span>$</span><input class="inp" id="fPen" data-f="pension" data-testid="pension" inputmode="decimal" value="${esc(d.pension)}" placeholder="0.00"></div><p class="hint">Up to ${PENSION_PCT}% of income (${money(c.cap)}).</p></div>
   <div><label class="l" for="fDon">Charity donations</label><div class="pfx"><span>$</span><input class="inp" id="fDon" data-f="donations" data-testid="donations" inputmode="decimal" value="${esc(d.donations)}" placeholder="0.00"></div></div>
   <div><label class="l" for="fHea">Health insurance</label><div class="pfx"><span>$</span><input class="inp" id="fHea" data-f="health" data-testid="health" inputmode="decimal" value="${esc(d.health)}" placeholder="0.00"></div><p class="hint">Up to ${money(HEALTH_CAP)}.</p></div></div>`:''}`}
 if(s===4){const c=calc(d,late());body=`<div class="scroll"><table data-testid="calc-table"><tbody>
  <tr><td>Salary</td><td class="n">${money(c.salary)}</td></tr><tr><td>Freelance income</td><td class="n">${money(c.free)}</td></tr><tr><td>Bank interest</td><td class="n">${money(c.interest)}</td></tr>
  <tr><td><b>Total income</b></td><td class="n"><b data-testid="calc-income">${money(c.income)}</b></td></tr>
  <tr><td>${d.ded==='standard'?'Standard deduction':`Itemised deductions${c.pensionUsed<amt(d.pension)?' (pension capped at '+money(c.cap)+')':''}`}</td><td class="n" data-testid="calc-deduction">−${money(c.deduction)}</td></tr>
  <tr><td><b>Taxable income</b></td><td class="n"><b data-testid="calc-taxable">${money(c.taxable)}</b></td></tr></tbody></table></div>
  <p class="sect">How your tax is worked out</p>
  <div class="scroll"><table data-testid="slab-table"><thead><tr><th>Band</th><th class="n">Rate</th><th class="n">Income in band</th><th class="n">Tax</th></tr></thead><tbody>
  ${c.bands.map(b=>`<tr data-testid="slab-row" data-rate="${b.rate}"><td>${whole(b.lo)} – ${b.hi===Infinity?'over':whole(b.hi)}</td><td class="n">${b.rate}%</td><td class="n" data-testid="slab-amount">${money(b.a)}</td><td class="n" data-testid="slab-tax">${money(b.tax)}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td colspan="3">Tax</td><td class="n" data-testid="calc-tax">${money(c.tax)}</td></tr></tfoot></table></div>
  <dl class="kv"><dt>Dependant credit (${parseInt(d.deps,10)||0} × ${money(CREDIT)})</dt><dd data-testid="calc-credits">−${money(Math.min(c.credits,c.tax))}</dd>${c.fee?`<dt>Late filing fee</dt><dd data-testid="calc-late-fee">${money(c.fee)}</dd>`:''}<dt>Tax already taken by employer</dt><dd data-testid="calc-withheld">−${money(c.withheld)}</dd></dl>
  <div class="result ${c.balance>0?'owe':'ref'}" data-testid="calc-result" data-kind="${c.balance>0?'owe':'refund'}"><span>${c.balance>0?'You owe':c.balance<0?'You get a refund':'Nothing to pay'}</span><b data-testid="calc-balance">${money(Math.abs(c.balance))}</b></div>`}
 if(s===5)body=`<p>By submitting, you declare that the information in this return is correct and complete. Giving false information is an offence.</p>
  <label class="consent"><input type="checkbox" id="fDecl" data-testid="declare"><span>I declare this return is true and complete.</span></label>
  <div style="max-width:360px"><label class="l" for="fSig">Type your full name to sign</label><input class="inp" id="fSig" data-testid="signature" autocomplete="off" placeholder="${esc(u.name)}"></div>`;
 return `<div class="between"><div><h1 class="h1">Tax return ${D.ty}</h1><p class="sub" style="margin:0">Step ${s} of 5</p></div><span class="saved" id="draftStatus" data-testid="draft-status">Draft saved ${fmtTime(r.saved)}</span></div>
 <div class="wiz mt"><ol class="stepper" aria-label="Steps">${STEPS.map((x,i)=>`<li><button type="button" data-step="${i+1}" data-testid="step-${i+1}" class="${i+1<s?'done':''}" ${i+1===s?'aria-current="step"':''} ${i+1>r.max?'disabled':''}><i>${i+1<s?'✓':i+1}</i><span class="lbl">${x}</span></button></li>`).join('')}</ol>
 <form class="card stack" id="rtForm" novalidate><h2 style="margin:0" data-testid="step-title">${STEPS[s-1]}</h2>${body}
 <div class="alert e" id="rtErr" role="alert" data-testid="return-error" hidden></div>
 <div class="between">${s>1?'<button type="button" class="btn" id="rtBack" data-testid="return-back">Back</button>':'<a class="btn" href="#dashboard" data-testid="return-exit">Save and exit</a>'}${s<5?'<button class="btn pri" id="rtNext" data-testid="return-next">Save and continue</button>':'<button class="btn pri" id="rtSubmit" data-testid="return-submit">Submit return</button>'}</div></form></div>`};

/* Payments */
V.payments=()=>{const u=U(),open=u.items.filter(i=>i.amt-i.paid>0);
 return `<h1 class="h1">Payments</h1><p class="sub">Pay what you owe by card or bank transfer. You can pay in parts.</p>
 <div class="card"><h2>To pay</h2>${open.length?`<div class="list">${open.map(i=>`<div class="li" data-testid="due-item" data-id="${i.id}"><div><b>${esc(i.title)}</b><small>Due ${fmtDate(i.due)}${i.paid?` · ${money(i.paid)} paid so far`:''}</small></div><div class="r"><b data-testid="due-remaining">${money(i.amt-i.paid)}</b><button class="btn pri sm" data-pay="${i.id}" data-testid="pay-open">Pay</button></div></div>`).join('')}</div>`:'<p class="empty" data-testid="nothing-due">You have nothing to pay.</p>'}</div>
 <div class="card mt"><h2>History</h2>${u.pays.length?`<div class="scroll"><table data-testid="pay-history"><thead><tr><th>Date</th><th>Receipt</th><th>Method</th><th class="n">Amount</th><th>Status</th><th></th></tr></thead><tbody>${u.pays.slice().sort((a,b)=>b.t-a.t).map(p=>`<tr data-testid="pay-row" data-status="${p.status}"><td>${fmtDate(p.t)}</td><td class="mono">${p.id}</td><td>${esc(p.method)}</td><td class="n">${money(p.amt)}</td><td><span class="tag ${p.status==='completed'?'g':'w'}">${p.status==='completed'?'Paid':'Waiting for transfer'}</span></td><td>${p.status==='completed'?`<button class="btn sm" data-dl="${p.id}" data-testid="receipt-download">Receipt</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">No payments yet.</p>'}</div>`};

/* Documents */
let docF='all';
V.documents=()=>{const u=U(),list=u.docs.filter(d=>docF==='all'||d.kind===docF).sort((a,b)=>b.t-a.t);
 return `<h1 class="h1">Documents</h1><p class="sub">Notices, acknowledgements and receipts. Download any of them as a PDF.</p>
 <div class="seg" role="group" aria-label="Filter">${[['all','All'],['notice','Notices'],['ack','Acknowledgements'],['receipt','Receipts']].map(([k,l])=>`<button data-docf="${k}" data-testid="doc-filter-${k}" aria-pressed="${docF===k}">${l}</button>`).join('')}</div>
 <div class="card mt">${list.length?`<div class="list">${list.map(d=>`<div class="li" data-testid="doc-row" data-kind="${d.kind}"><div><b>${esc(d.title)}</b><small>${fmtDate(d.t)} · <span class="mono">${d.id}</span></small></div><div class="r"><button class="btn sm" data-dl="${d.id}" data-testid="doc-download">Download PDF</button></div></div>`).join('')}</div>`:'<p class="empty" data-testid="doc-empty">No documents here yet.</p>'}</div>`};

/* Profile */
const routingOk=r=>/^\d{9}$/.test(r)&&(3*(+r[0]+ +r[3]+ +r[6])+7*(+r[1]+ +r[4]+ +r[7])+(+r[2]+ +r[5]+ +r[8]))%10===0;
V.profile=()=>{const u=U(),b=u.bank||{};
 return `<h1 class="h1">Profile</h1><p class="sub">Your details and where we send refunds.</p>
 <div class="g2"><div class="card"><h2>Your details</h2><dl class="kv"><dt>Name</dt><dd data-testid="profile-name">${esc(u.name)}</dd><dt>Taxpayer ID</dt><dd class="mono">${u.tin}</dd><dt>Email</dt><dd>${esc(u.email)}</dd></dl></div>
 <form class="card stack" id="bankForm" novalidate><h2 style="margin:0">Bank account for refunds</h2>
  ${u.bank?`<p class="alert ok" data-testid="bank-saved">Refunds go to the account ending ${esc(b.acct.slice(-4))}.</p>`:''}
  <div><label class="l" for="bHolder">Account holder</label><input class="inp" id="bHolder" data-testid="bank-holder" value="${esc(b.holder||u.name)}"></div>
  <div class="g2k"><div><label class="l" for="bRouting">Routing number</label><input class="inp mono" id="bRouting" data-testid="bank-routing" inputmode="numeric" maxlength="9" value="${esc(b.routing||'')}"><p class="hint">9 digits</p></div>
  <div><label class="l" for="bAcct">Account number</label><input class="inp mono" id="bAcct" data-testid="bank-account" inputmode="numeric" value="${esc(b.acct||'')}"></div></div>
  <div class="labfill l">Lab: routing <button type="button" data-routing="011000015" data-testid="lab-routing-ok">011000015 · valid</button><button type="button" data-routing="011000016" data-testid="lab-routing-bad">011000016 · bad checksum</button></div>
  <div class="alert e" id="bErr" role="alert" data-testid="bank-error" hidden></div>
  <button class="btn pri" id="bSave" data-testid="bank-save">Save bank account</button></form></div>`};

/* ---------- render ---------- */
function render(){
 const root=$('#root');
 if(route==='login'||route==='register')root.innerHTML=V[route]();
 else{const u=U();
  root.innerHTML=`<header class="apph gut"><div class="in"><div class="logo"><i></i><span>LabTax<small>Tax Service of Labland</small></span></div>
   <nav class="topnav" aria-label="Main">${NAV.map(([k,l])=>`<a href="#${k}" data-testid="nav-${k}" ${route===k?'aria-current="page"':''}>${l}</a>`).join('')}</nav>
   <div class="who"><span class="av" aria-hidden="true">${initials(u.name)}</span><span><span class="nm" data-testid="header-user">${esc(u.name)}</span><span class="tin">${u.tin}</span></span><button class="btn link" id="logout" data-testid="logout">Sign out</button></div></div></header>
   <main class="col gut" id="view">${V[route]()}</main>
   <nav class="tabbar" aria-label="Main (mobile)">${NAV.map(([k,l])=>`<a href="#${k}" data-testid="tab-${k}" ${route===k?'aria-current="page"':''}>${svg(k)}${l==='Tax return'?'Return':l}</a>`).join('')}</nav>`}
 bind();renderGuide();save();
}
const show=(sel,msg)=>{const e=typeof sel==='string'?$(sel):sel;if(!e)return;e.textContent=msg;e.hidden=!msg};
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600)};
function modal(html,onBind){const v=$('#veil');v.innerHTML=`<div class="modal" role="dialog" aria-modal="true">${html}</div>`;v.hidden=false;onBind(v);const f=v.querySelector('input,select,button');if(f)f.focus()}
function closeModal(){const v=$('#veil');v.hidden=true;v.innerHTML=''}
function signOut(){D.user=null;closeModal();save();go('login')}
const findDoc=id=>U().docs.find(d=>d.id===id);

/* ---------- bind per screen ---------- */
function bind(){
 const lo=$('#logout');if(lo)lo.onclick=signOut;
 document.querySelectorAll('[data-dl]').forEach(b=>b.onclick=()=>{const d=findDoc(b.dataset.dl);if(d)download(d)});
 const f={login:bLogin,register:bReg,return:bReturn,payments:bPay,documents:bDocs,profile:bProfile}[route];if(f)f();
}
const normTin=v=>{const d=String(v).replace(/\D/g,'');return d.length===9?d.slice(0,3)+'-'+d.slice(3,6)+'-'+d.slice(6):null};
function bLogin(){
 document.querySelectorAll('[data-fill]').forEach(b=>b.onclick=()=>{const u=D.users[b.dataset.fill];$('#lTin').value=u.tin;$('#lPw').value=u.pw});
 $('#loginForm').onsubmit=e=>{e.preventDefault();const tin=normTin($('#lTin').value),pw=$('#lPw').value;
  if(!tin)return show('#lErr','Enter your 9-digit Taxpayer ID.');if(!pw)return show('#lErr','Enter your password.');
  call('#lGo','#lErr',()=>{const id=Object.keys(D.users).find(k=>D.users[k].tin===tin);if(!id||D.users[id].pw!==pw)return show('#lErr','That Taxpayer ID and password don\'t match.');D.user=id;go('dashboard')})}}
function bReg(){
 const pw=$('#rPw');pw.oninput=()=>PWRULES.forEach(([k,,t])=>document.querySelector(`[data-rule=${k}]`).classList.toggle('ok',t(pw.value)));
 $('#regForm').onsubmit=e=>{e.preventDefault();const err=$('#rErr'),name=$('#rName').value.trim(),tin=normTin($('#rTin').value),dob=$('#rDob').value,email=$('#rEmail').value.trim(),p=pw.value,p2=$('#rPw2').value;
  if(name.split(/\s+/).length<2)return show(err,'Enter your full name.');
  if(!tin)return show(err,'A Taxpayer ID has 9 digits, like 123-456-789.');
  if(Object.values(D.users).some(u=>u.tin===tin))return show(err,'This Taxpayer ID is already registered. Sign in instead.');
  if(!dob||new Date(dob)>new Date(Date.now()))return show(err,'Enter a valid date of birth.');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return show(err,'Enter a valid email address.');
  const bad=PWRULES.find(([,,t])=>!t(p));if(bad)return show(err,'Password needs: '+bad[1].toLowerCase()+'.');
  if(p!==p2)return show(err,'The passwords don\'t match.');
  call('#rGo',err,()=>{const id='u'+Date.now();D.users[id]={name,tin,pw:p,email,bank:null,ret:{status:'none'},items:[],pays:[],docs:[],refund:null};D.user=id;toast('Account created');go('dashboard')})}}

let saveT;
function touch(){const r=U().ret;clearTimeout(saveT);saveT=setTimeout(()=>{r.saved=Date.now();save();const s=$('#draftStatus');if(s)s.textContent='Draft saved '+fmtTime(r.saved)},500);const s=$('#draftStatus');if(s)s.textContent='Saving…'}
function bReturn(){const u=U(),r=u.ret;
 const st=$('#rtStart');if(st)st.onclick=()=>{u.ret={status:'draft',step:1,max:1,saved:Date.now(),data:emptyReturn()};render()};
 if(r.status!=='draft')return;const d=r.data,err=$('#rtErr');
 document.querySelectorAll('[data-f]').forEach(el=>{const ev=el.type==='radio'?'change':'input';el.addEventListener(ev,()=>{d[el.dataset.f]=el.value;touch();if(el.type==='radio')render()})});
 document.querySelectorAll('[data-row]').forEach(el=>el.oninput=()=>{const row=d.free.find(f=>f.id===el.dataset.row);row[el.dataset.k]=el.value;touch()});
 const add=$('#fAdd');if(add)add.onclick=()=>{d.free.push({id:'f'+Date.now().toString(36),client:'',amt:''});touch();render();const c=document.querySelectorAll('[data-testid=free-client]');c[c.length-1].focus()};
 document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const i=B()?d.free.length-1:d.free.findIndex(f=>f.id===b.dataset.del);d.free.splice(i,1);touch();render()}); // BUG 3: removes the last row, not the one clicked
 document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{r.step=+b.dataset.step;save();render()});
 const bk=$('#rtBack');if(bk)bk.onclick=()=>{r.step--;save();render()};
 $('#rtForm').onsubmit=e=>{e.preventDefault();const s=r.step;
  if(s===1){if(!/^\d+$/.test(String(d.deps).trim())||+d.deps>10)return show(err,'Dependants must be a whole number from 0 to 10.')}
  if(s===2){for(const [k,l] of [['salary','Salary'],['withheld','Tax already taken'],['interest','Bank interest']])if(isNaN(toCents(d[k])))return show(err,`${l} must be an amount, like 1,250.00.`);
   if(amt(d.salary)>0&&!d.employer.trim())return show(err,'Enter your employer\'s name.');
   if(amt(d.withheld)>amt(d.salary))return show(err,'Tax already taken can\'t be more than your salary.');
   for(const f of d.free){if(!f.client.trim()||!(toCents(f.amt)>0))return show(err,'Each freelance row needs a client and an amount. Remove empty rows.')}
   if(calc(d,false).income<=0)return show(err,'Enter at least one kind of income.')}
  if(s===3&&d.ded==='itemised'){for(const [k,l] of [['pension','Pension'],['donations','Donations'],['health','Health insurance']])if(isNaN(toCents(d[k])))return show(err,`${l} must be an amount, like 500.00.`)}
  call('#rtNext',err,()=>{r.step=s+1;r.max=Math.max(r.max,r.step);r.saved=Date.now();render();scrollTo(0,0)})};
 const sb=$('#rtSubmit');if(sb)sb.onclick=e=>{e.preventDefault();
  if(!$('#fDecl').checked)return show(err,'Tick the declaration to submit.');
  if($('#fSig').value.trim().toLowerCase()!==u.name.toLowerCase())return show(err,`Type your name exactly as registered: ${u.name}.`);
  call(sb,err,()=>{const c=calc(d,late()),t=Date.now(),ack=rid(`ACK-${D.ty}-`);Object.assign(r,{status:'submitted',submittedAt:t,ack,calc:c});
   u.docs.push({id:ack,kind:'ack',title:`Return received, tax year ${D.ty}`,t,lines:[`Acknowledgement: ${ack}`,`Tax year: ${D.ty}`,`Submitted: ${fmtTime(t)}`,`Taxable income: ${money(c.taxable)}`,`Tax: ${money(c.after)}`,...(c.fee?[`Late filing fee: ${money(c.fee)}`]:[]),`Tax already paid: ${money(c.withheld)}`,c.balance>0?`Amount due: ${money(c.balance)}`:`Refund: ${money(-c.balance)}`]});
   toast('Return submitted');render();scrollTo(0,0)})}}

function bPay(){const u=U();document.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>payModal(u.items.find(i=>i.id===b.dataset.pay)))}
const luhn=n=>{let s=0,alt=false;for(let i=n.length-1;i>=0;i--){let d=+n[i];if(alt){d*=2;if(d>9)d-=9}s+=d;alt=!alt}return s%10===0};
function payModal(item){const u=U(),left=item.amt-item.paid;let method='card';
 const draw=()=>modal(`<h2>Pay ${esc(item.title.toLowerCase())}</h2><p class="hint" style="margin-bottom:14px">Left to pay: <b data-testid="pay-left">${money(left)}</b></p>
  <div class="stack"><div><label class="l" for="pAmt">Amount</label><div class="pfx"><span>$</span><input class="inp" id="pAmt" data-testid="pay-amount" inputmode="decimal" value="${(left/100).toFixed(2)}"></div><p class="hint">Pay all or part. At least $1.00.</p></div>
  <div class="seg" role="group" aria-label="Method"><button type="button" data-m="card" data-testid="pay-method-card" aria-pressed="${method==='card'}">Card</button><button type="button" data-m="bank" data-testid="pay-method-bank" aria-pressed="${method==='bank'}">Bank transfer</button></div>
  ${method==='card'?`<div><label class="l" for="pCard">Card number</label><input class="inp mono" id="pCard" data-testid="card-number" inputmode="numeric" placeholder="4242 4242 4242 4242"></div>
   <div class="g2k"><div><label class="l" for="pExp">Expiry (MM/YY)</label><input class="inp mono" id="pExp" data-testid="card-exp" placeholder="12/30"></div><div><label class="l" for="pCvc">CVC</label><input class="inp mono" id="pCvc" data-testid="card-cvc" maxlength="4" placeholder="123"></div></div>
   <div class="labfill l">Lab: card <button type="button" data-card="4242424242424242" data-testid="lab-card-ok">4242 · works</button><button type="button" data-card="4000000000000002" data-testid="lab-card-declined">0002 · declined</button></div>`
  :`<div class="alert i">Send the money from your bank to <b>Labland Revenue</b>, account <span class="mono">0099 1234 5678</span>, with this reference: <b class="mono" data-testid="bank-reference">${'LT'+u.tin.replace(/-/g,'')+'-'+item.id}</b><br>It takes 1 to 3 days to arrive (20 seconds in this lab).</div>`}
  <div class="alert e" id="pErr" role="alert" data-testid="pay-error" hidden></div>
  <div class="row" style="justify-content:flex-end"><button class="btn" id="pNo" data-testid="pay-cancel">Cancel</button><button class="btn pri" id="pGo" data-testid="pay-submit">${method==='card'?'Pay now':'I\'ve sent the transfer'}</button></div></div>`,
 v=>{v.querySelector('#pNo').onclick=closeModal;
  v.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{method=b.dataset.m;draw()});
  v.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{v.querySelector('#pCard').value=b.dataset.card.replace(/(\d{4})(?=\d)/g,'$1 ');v.querySelector('#pExp').value='12/30';v.querySelector('#pCvc').value='123'});
  const btn=v.querySelector('#pGo'),err=v.querySelector('#pErr');
  btn.onclick=()=>{const a=toCents(v.querySelector('#pAmt').value);
   if(!(a>=100))return show(err,'Enter at least $1.00.');if(a>left)return show(err,`That's more than you owe (${money(left)}).`);
   if(method==='card'){const n=v.querySelector('#pCard').value.replace(/\s/g,''),ex=v.querySelector('#pExp').value.trim(),cvc=v.querySelector('#pCvc').value.trim();
    if(!/^\d{13,19}$/.test(n)||!luhn(n))return show(err,'That card number isn\'t valid.');if(!/^(0[1-9]|1[0-2])\/\d{2}$/.test(ex))return show(err,'Enter the expiry as MM/YY.');if(!/^\d{3,4}$/.test(cvc))return show(err,'Enter the CVC.');
    return call(btn,err,()=>{if(n==='4000000000000002')return show(err,'Your card was declined. Nothing was charged.');pay(item,a,'Card ending '+n.slice(-4),'completed');closeModal();toast('Payment received');render()})}
   call(btn,err,()=>{pay(item,a,'Bank transfer','pending');closeModal();toast('Thanks. We\'ll mark it paid when it arrives.');render()})}})
 ;draw()}
function pay(item,a,method,status){const u=U(),p={id:rid('RCPT-'),item:item.id,amt:a,method,t:Date.now(),status};u.pays.push(p);if(status==='completed')settle(u,p);return p}
function settle(u,p){const item=u.items.find(i=>i.id===p.item);item.paid+=p.amt;p.status='completed';
 u.docs.push({id:p.id,kind:'receipt',title:'Payment receipt',t:Date.now(),lines:[`Receipt number: ${p.id}`,`Paid for: ${item.title}`,`Amount: ${money(p.amt)}`,`Method: ${p.method}`,`Date: ${fmtTime(Date.now())}`,`Still to pay: ${money(Math.max(0,item.amt-item.paid))}`,'Keep this receipt for your records.']})}

function bDocs(){document.querySelectorAll('[data-docf]').forEach(b=>b.onclick=()=>{docF=b.dataset.docf;render()})}
function bProfile(){const u=U();
 document.querySelectorAll('[data-routing]').forEach(b=>b.onclick=()=>{$('#bRouting').value=b.dataset.routing;if(!$('#bAcct').value)$('#bAcct').value='000123456789'});
 $('#bankForm').onsubmit=e=>{e.preventDefault();const err=$('#bErr'),holder=$('#bHolder').value.trim(),routing=$('#bRouting').value.trim(),acct=$('#bAcct').value.trim();
  if(!holder)return show(err,'Enter the account holder\'s name.');
  if(!/^\d{9}$/.test(routing))return show(err,'A routing number has 9 digits.');
  if(!routingOk(routing))return show(err,'That routing number isn\'t valid. Check the digits.');
  if(!/^\d{4,17}$/.test(acct))return show(err,'An account number has 4 to 17 digits.');
  call('#bSave',err,()=>{u.bank={holder,routing,acct};if(u.refund&&u.refund.status==='hold'){u.refund.status='processing';u.refund.at=Date.now()}toast('Bank account saved');render()})}}

/* ---------- clock: everything reads Date.now(), so page.clock can fast-forward it ---------- */
setInterval(()=>{if(!D.user)return;const u=U(),now=Date.now();let ch=false;
 const r=u.ret;if(r.status==='submitted'&&now-r.submittedAt>=10000){r.status='assessed';r.assessedAt=now;const c=r.calc,id=rid('AS-');
  if(c.balance>0)u.items.push({id,title:`Tax due for ${D.ty}`,amt:c.balance,paid:0,due:now+30*DAY});
  else if(c.balance<0)u.refund={amt:-c.balance,status:u.bank?'processing':'hold',at:now};
  u.docs.push({id,kind:'notice',title:`Assessment notice, tax year ${D.ty}`,t:now,lines:[`Tax year: ${D.ty}`,`Tax: ${money(c.after)}`,...(c.fee?[`Late filing fee: ${money(c.fee)}`]:[]),`Tax already paid: ${money(c.withheld)}`,c.balance>0?`Amount due: ${money(c.balance)} by ${fmtDate(now+30*DAY)}`:`Refund: ${money(-c.balance)}`]});
  toast('Your return has been assessed');ch=true}
 if(u.refund&&u.refund.status==='processing'&&now-u.refund.at>=10000){u.refund.status='paid';u.docs.push({id:rid('RF-'),kind:'notice',title:'Refund paid',t:now,lines:[`Refund: ${money(u.refund.amt)}`,`Paid to account ending ${u.bank.acct.slice(-4)}`]});toast('Refund paid');ch=true}
 u.pays.forEach(p=>{if(p.status==='pending'&&now-p.t>=20000){settle(u,p);toast('Bank transfer received');ch=true}});
 if(ch){save();if(['dashboard','return','payments','documents','profile'].includes(route)&&$('#veil').hidden)render()}
},250);

/* ---------- guide ---------- */
const G={
 login:{t:'Sign in',terms:[['Taxpayer ID (TIN)','A number that identifies you to the tax office. Real ones have a fixed format, so check the format before the password.'],['Tax year','The year your income was earned. You file for it the following year.']],
  tips:['Use the one-tap buttons. Each account starts in a different state: not started, draft and filed.','The TIN works with or without dashes. Test both.','Put sign-in in a helper so every test can pick an account.'],
  loc:[['login-tin','Taxpayer ID'],['login-password','Password'],['login-submit','Sign in'],['login-error','Error'],['register-link','Register']],
  code:`async function signIn(page, tin) {
  await page.getByTestId('login-tin').fill(tin);
  await page.getByTestId('login-password').fill('Tax@123');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/#dashboard/);
}`},
 register:{t:'Register',terms:[['Password policy','Rules a password must meet. The checklist ticks each rule as you type.'],['Duplicate check','Each TIN can have only one account. A second registration is refused.']],
  tips:['Check each password rule turns green on its own: type "a", then "aA", then "aA1", then "aA1@aaaa".','Register with 123-456-789: it is already taken.','After registering you are signed in with an empty account.'],
  loc:[['reg-name','Full name'],['reg-tin','TIN'],['reg-dob','Date of birth'],['reg-email','Email'],['reg-password','Password'],['pw-rule-len','Rule (class ok when met)'],['reg-confirm','Confirm'],['reg-submit','Create account'],['reg-error','Error']],
  code:`await page.getByTestId('reg-password').fill('abc');
await expect(page.getByTestId('pw-rule-len')).not.toHaveClass(/ok/);
await page.getByTestId('reg-password').fill('Abcdef1@');
for (const r of ['len', 'up', 'num', 'sym'])
  await expect(page.getByTestId('pw-rule-' + r)).toHaveClass(/ok/);`},
 dashboard:{t:'Dashboard',terms:[['Filing deadline','The last day to file without a penalty. Here it is 45 days after you reset the lab data.'],['Assessment','The tax office checks your return and confirms what you owe or get back.'],['Refund','When more tax was taken from your salary than you owe, the difference comes back to you.']],
  tips:['Check each account shows the right return status: Not started, Draft, Assessed.','Use page.clock.setSystemTime to jump past the deadline and check the red banner appears.','Amounts are text. Strip $ and commas and compare in cents.'],
  loc:[['dash-return-status','Return status'],['dash-owed','You owe'],['dash-refund-status','Refund status'],['days-left','Days left'],['deadline-banner','Deadline banner (data-state)']],
  code:`await page.clock.install();
await page.goto('/apps/tax/index.html');
await signIn(page, '123-456-789');
// Jump 46 days ahead (setSystemTime moves the date)
await page.clock.setSystemTime(Date.now() + 46 * 24 * 60 * 60 * 1000);
await page.reload();
await expect(page.getByTestId('deadline-banner'))
  .toHaveAttribute('data-state', 'late');`},
 return:{t:'Tax return',terms:[['Progressive slabs','Income is split into bands. Each rate applies only to the part inside its band, so earning more never lowers your take-home pay.'],['Deduction vs credit','A deduction lowers taxable income. A credit lowers the tax itself. Here a dependant credit is $500.'],['Standard or itemised','Take a fixed deduction, or add up real costs. Pension is capped at 10% of income, health insurance at $2,000.'],['Autosave draft','Long forms save as you type, so you can leave and come back.']],
  tips:['Work out the expected tax in your test from the slabs, then compare it to the review page.','Add three freelance rows, remove the middle one and check the right one went.','Reload in the middle of the wizard. You should land on the same step with the same answers.','Test joint filing separately: bands and the standard deduction are doubled.'],
  loc:[['return-start','Start'],['filing-joint','Filing status'],['deps','Dependants'],['salary','Salary'],['withheld','Tax already taken'],['free-add','Add freelance row'],['free-row','Freelance row'],['free-remove','Remove row'],['ded-itemised','Itemise'],['pension','Pension'],['slab-row','Band row (data-rate)'],['calc-tax','Tax'],['calc-balance','Owe / refund'],['calc-result','Result (data-kind)'],['draft-status','Draft saved'],['return-next','Save and continue'],['declare','Declaration'],['signature','Signature'],['return-submit','Submit']],
  code:`// Amina: $68,000 salary + $400 interest − $12,000 standard
// taxable $56,400 → 0% of 10k + 10% of 30k + 20% of 16.4k
await expect(page.getByTestId('calc-taxable')).toHaveText('$56,400.00');
await expect(page.getByTestId('calc-tax')).toHaveText('$6,280.00');
await expect(page.getByTestId('calc-result'))
  .toHaveAttribute('data-kind', 'owe');
await expect(page.getByTestId('calc-balance')).toHaveText('$1,080.00');`},
 payments:{t:'Payments',terms:[['Partial payment','You can pay part of what you owe now and the rest later. The balance must go down by exactly what you paid.'],['Payment reference','A code that links a bank transfer to your account. Without it the money can\'t be matched.'],['Receipt','Proof of payment, with a unique number.']],
  tips:['Pay $100 of a $350 balance and check $250.00 is left.','Bank transfers stay Waiting for 20 seconds. Wait with expect.poll or page.clock, not a fixed sleep.','Download the receipt and check its file name and content.'],
  loc:[['due-item','Item to pay'],['due-remaining','Left to pay'],['pay-open','Pay'],['pay-amount','Amount'],['pay-method-bank','Bank transfer'],['card-number','Card'],['pay-submit','Pay now'],['pay-error','Error'],['bank-reference','Reference'],['pay-row','History row (data-status)'],['receipt-download','Receipt']],
  code:`const download = page.waitForEvent('download');
await page.getByTestId('receipt-download').first().click();
const file = await download;
expect(file.suggestedFilename()).toMatch(/^LabTax-RCPT-\\d+\\.pdf$/);
const text = require('fs').readFileSync(await file.path(), 'latin1');
expect(text).toContain('Amount: $100.00');`},
 documents:{t:'Documents',terms:[['Acknowledgement','Proof the tax office received your return, with its number.'],['Notice','An official letter, like an assessment or a balance due.']],
  tips:['Filter by kind and check every row shown has that data-kind.','The PDFs are simple text, so you can read them in a test and check the numbers.','Submit a return and check a new acknowledgement appears here.'],
  loc:[['doc-filter-receipt','Filter'],['doc-row','Row (data-kind)'],['doc-download','Download PDF'],['doc-empty','Empty message']],
  code:`await page.getByTestId('doc-filter-notice').click();
for (const row of await page.getByTestId('doc-row').all())
  await expect(row).toHaveAttribute('data-kind', 'notice');`},
 profile:{t:'Profile',terms:[['Routing number','A 9-digit bank code. The last digit is a checksum, so many typos are caught before saving.'],['Refund on hold','A refund can\'t be paid until the tax office knows where to send it.']],
  tips:['Try 011000015 (valid) and 011000016 (bad checksum).','Sign in as Grace, add bank details, then wait for the refund to change to Paid.','Check the error messages for 8 digits, letters and a bad checksum are different.'],
  loc:[['bank-holder','Account holder'],['bank-routing','Routing number'],['bank-account','Account number'],['bank-save','Save'],['bank-error','Error'],['bank-saved','Saved message']],
  code:`await page.getByTestId('bank-routing').fill('011000016');
await page.getByTestId('bank-account').fill('000123456789');
await page.getByTestId('bank-save').click();
await expect(page.getByTestId('bank-error')).toContainText('isn\\'t valid');`}
};
const SCEN=[
 ['e','Sign in as Amina, Daniel and Grace; the dashboard shows Not started, Draft and Assessed.'],['e','Register: each password rule ticks as you type; TIN 123-456-789 is refused as taken.'],['e','Profile: routing 011000015 is saved, 011000016 is refused.'],
 ['m','File Amina\'s return ($68,000 salary, $5,200 taken, $400 interest): tax $6,280, she owes $1,080.'],['m','Add 3 freelance rows, remove the middle one: the right row goes.'],['m','Reload in the middle of the return: same step, same answers.'],['m','Itemise with a pension above 10% of income: only 10% is deducted.'],['m','Pay $100 of Daniel\'s $350 balance by card: $250.00 is left.'],
 ['h','Data-driven slab test: each band\'s tax = income in band × rate, for single and joint (Daniel owes $1,550).'],['h','Download a receipt PDF and check its name and the amount inside.'],['h','With page.clock past the deadline, the review adds a $100 late fee.'],['h','Submit, wait for Assessed; then as Grace add bank details and wait for the refund to be Paid.']
];
const BUGS=[
 ['Tax return','Joint filers get the single bands.','Daniel\'s tax is too high: $2,600 instead of $1,550. Test: for joint filers each band limit is doubled.'],
 ['Tax return','The pension cap is not applied.','Itemise a pension above 10% of income: the whole amount is deducted. Test: deduction ≤ 10% of income.'],
 ['Tax return','Remove deletes the wrong freelance row.','Remove the first row: the last one disappears. Test: remove by row, then check which clients are left.'],
 ['Tax return','Deductions are lost when you come back to a draft.','Itemise, reload: it says Draft saved but the deductions are back to standard. Test: reload and check the values.'],
 ['Tax return','No late fee after the deadline.','Move the clock past the deadline: the review has no $100 fee. Test with page.clock.setSystemTime.']
];
const ACCTS=[['123-456-789','Amina Rahman','Single, salary. Return not started. Will owe $1,080.'],['234-567-890','Daniel Okafor','Joint, freelancer, 1 dependant. Draft on step 2. Owes $350 from last year.'],['345-678-901','Grace Liu','Filed and assessed. $430 refund on hold until bank details are added.']];

function renderGuide(){
 const g=$('#guide');g.hidden=!P.guide;document.body.classList.toggle('gopen',P.guide);$('#guideBtn').classList.toggle('on',P.guide);$('#guideBtn').setAttribute('aria-expanded',P.guide);
 const tabs=[['screen','This screen'],['scen','Scenarios'],['accts','Test data'],['bugs','Bug hunt']];
 $('#gtabs').innerHTML=tabs.map(([k,l])=>`<button role="tab" data-tab="${k}" data-testid="guide-tab-${k}" aria-selected="${P.tab===k}">${l}</button>`).join('');
 const s=G[route];let h='';
 if(P.tab==='screen'){$('#gTitle').textContent='Guide · '+s.t;
  h=`<h3>Tax basics</h3>${s.terms.map(([a,b])=>`<div class="term"><b>${a}</b>${esc(b)}</div>`).join('')}<h3>Testing tips</h3><ul>${s.tips.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h3>Locators (data-testid)</h3>${s.loc.map(([a,b])=>`<div class="loc"><code>${a}</code><span>${b}</span></div>`).join('')}<h3>Playwright example</h3><pre>${esc(s.code)}</pre>`}
 if(P.tab==='scen'){$('#gTitle').textContent='Guide · Scenarios';const n=SCEN.filter((x,i)=>P.scen[i]).length;
  h=`<p class="prog" data-testid="scen-progress">${n} of ${SCEN.length} automated. Tick one when your test passes.</p>${SCEN.map(([l,t],i)=>`<label class="sc"><input type="checkbox" data-scen="${i}" ${P.scen[i]?'checked':''}><span>${t}<span class="lv ${l}">${{e:'Easy',m:'Medium',h:'Hard'}[l]}</span></span></label>`).join('')}`}
 if(P.tab==='accts'){$('#gTitle').textContent='Guide · Test data';
  h=`<h3>Accounts (password Tax@123)</h3><div class="scroll"><table><thead><tr><th>TIN</th><th>Who</th></tr></thead><tbody>${ACCTS.map(r=>`<tr><td><code>${r[0]}</code></td><td>${r[1]}<br><span class="hint" style="margin:0">${r[2]}</span></td></tr>`).join('')}</tbody></table></div>
  <h3>Tax bands for ${D.ty}</h3><div class="scroll"><table><thead><tr><th>Rate</th><th>Single</th><th>Joint</th></tr></thead><tbody>${SLABS.single.map((b,i)=>`<tr><td>${b[2]}%</td><td>${money(b[0])}–${b[1]===Infinity?'':money(b[1])}</td><td>${money(SLABS.joint[i][0])}–${SLABS.joint[i][1]===Infinity?'':money(SLABS.joint[i][1])}</td></tr>`).join('')}</tbody></table></div>
  <ul class="mt"><li>Standard deduction: $12,000 single, $24,000 joint.</li><li>Dependant credit: $500 each. It can lower tax to $0, not below.</li><li>Pension capped at 10% of income; health insurance at $2,000.</li><li>Deadline: ${fmtDate(D.deadline)} (45 days after Reset). Late fee $100.</li><li>Assessment takes 10 s, refunds 10 s, bank transfers 20 s.</li></ul>
  <h3>Cards and banks</h3><ul><li>Card <code>4242 4242 4242 4242</code> works, <code>4000 0000 0000 0002</code> is declined.</li><li>Routing <code>011000015</code> is valid, <code>011000016</code> is not.</li></ul>
  <h3>Network</h3><div class="netsel" role="radiogroup" aria-label="Network">${[['normal','Normal','Requests take 0.4 s.'],['slow','Slow','Requests take 2.5 s. Practise waiting for results.'],['fail','Errors','Every request fails with a 500 error.']].map(([k,l,d])=>`<label><input type="radio" name="net" value="${k}" data-testid="lab-net-${k}" ${P.net===k?'checked':''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
  <p class="hint">Reset data puts everything back. Ticked scenarios are kept.</p>`}
 if(P.tab==='bugs'){$('#gTitle').textContent='Guide · Bug hunt';const n=BUGS.filter((x,i)=>P.found[i]).length;
  h=`<p class="prog">${P.bug?'<b style="color:var(--danger)">Bug hunt is on.</b> 5 bugs are planted.':'Bug hunt is off, so the app works correctly. Turn it on in the toolbar to plant 5 bugs.'} Found ${n} of 5.</p>${BUGS.map(([w,t,x],i)=>`<div class="bug"><div class="where">Bug ${i+1} · ${w}</div><label class="sc" style="border:0;padding:4px 0"><input type="checkbox" data-found="${i}" ${P.found[i]?'checked':''}><span>I found it</span></label><details><summary>Reveal</summary><p style="margin-top:6px"><b>${esc(t)}</b></p><p class="hint">${esc(x)}</p></details></div>`).join('')}`}
 $('#gbody').innerHTML=h;
 const np=$('#netPill');np.hidden=P.net==='normal';np.textContent=P.net==='slow'?'Slow network':'Errors on';np.className='netpill'+(P.net==='slow'?' slow':'');
}

/* ---------- lab controls ---------- */
$('#guideBtn').onclick=()=>{P.guide=!P.guide;renderGuide();save()};
$('#guideClose').onclick=()=>{P.guide=false;renderGuide();save()};
$('#bugHuntBtn').onclick=()=>{P.bug=!P.bug;$('#bugHuntBtn').setAttribute('aria-checked',P.bug);toast(P.bug?'Bug hunt on: 5 bugs planted':'Bug hunt off');render()};
$('#resetBtn').onclick=()=>{D=seed();docF='all';closeModal();toast('Data reset. Sign in again.');save();history.replaceState(null,'','#login');resolve()};
$('#gtabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){P.tab=b.dataset.tab;renderGuide();save()}};
$('#gbody').onchange=e=>{const t=e.target;if(t.dataset.scen!=null)P.scen[t.dataset.scen]=t.checked;if(t.dataset.found!=null)P.found[t.dataset.found]=t.checked;if(t.name==='net'){P.net=t.value;toast('Network: '+t.parentElement.querySelector('b').textContent)}renderGuide();save()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#veil').hidden)closeModal()});
$('#veil').onclick=e=>{if(e.target.id==='veil')closeModal()};

$('#bugHuntBtn').setAttribute('aria-checked',P.bug);
if(matchMedia('(max-width:1099px)').matches)P.guide=false;
addEventListener('hashchange',resolve);
resolve();
})();
