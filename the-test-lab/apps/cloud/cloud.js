/* LabCloud app logic. Permissions live in one table (CAN) so tests can be data-driven.
   Planted bugs are marked "BUG n" and only run when Bug hunt is on. */
{
/* ---------- helpers ---------- */
const KEY='labcloud-data-v1',PKEY='labcloud-progress';
const load=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v||f()}catch(e){return f()}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));localStorage.setItem(PKEY,JSON.stringify(P))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const usd=c=>'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ymd(new Date());
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
const initials=n=>n.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();
const COLORS=['#2F6FED','#0E8F6E','#B7791F','#7A3FD8','#D23B3B','#0E7490','#9D174D','#4D7C0F'];
const avatar=(n,i)=>`<span class="av" style="background:${COLORS[i%COLORS.length]}" aria-hidden="true">${esc(initials(n))}</span>`;

/* ---------- seed ---------- */
const PW='Cloud@123';
const ROLES=['Owner','Admin','Member','Viewer'];
const PLANS={Free:{seat:0,max:3},Team:{seat:1200,max:50},Business:{seat:2400,max:500}};
const seed=()=>{const now=Date.now(),H=3600000;return {
 user:null,
 ws:{name:'Acme Inc',slug:'acme'},
 plan:{name:'Team',seats:10,period:'Monthly'},
 flags:{compact:false,reminders:true},
 members:[
  {id:'m1',name:'Olivia Chen',email:'olivia@acme.test',role:'Owner',seen:now-0.2*H},
  {id:'m2',name:'Aaron Patel',email:'aaron@acme.test',role:'Admin',seen:now-3*H},
  {id:'m3',name:'Emma Rossi',email:'emma@acme.test',role:'Admin',seen:now-26*H},
  {id:'m4',name:'Mia Torres',email:'mia@acme.test',role:'Member',seen:now-1*H},
  {id:'m5',name:'Liam Brooks',email:'liam@acme.test',role:'Member',seen:now-50*H},
  {id:'m6',name:'Sara Ali',email:'sara@acme.test',role:'Member',seen:now-8*H},
  {id:'m7',name:'Victor Ng',email:'victor@acme.test',role:'Viewer',seen:now-5*H},
  {id:'m8',name:'Noah Kim',email:'noah@acme.test',role:'Viewer',seen:now-200*H}],
 invites:[{id:'i1',email:'dev@contractor.test',role:'Member',sent:now-48*H}],
 tasks:[
  {id:'t1',title:'Write launch announcement',col:'todo',who:'m6',pri:'Medium',due:addDays(5),tag:'Marketing'},
  {id:'t2',title:'Set up error monitoring',col:'todo',who:'m5',pri:'High',due:addDays(2),tag:'Engineering'},
  {id:'t3',title:'Pricing page copy review',col:'todo',who:'m4',pri:'Low',due:addDays(9),tag:'Marketing'},
  {id:'t4',title:'Migrate billing webhooks',col:'doing',who:'m2',pri:'High',due:addDays(-1),tag:'Engineering'},
  {id:'t5',title:'Onboarding email sequence',col:'doing',who:'m4',pri:'Medium',due:addDays(3),tag:'Growth'},
  {id:'t6',title:'SSO settings screen',col:'doing',who:'m5',pri:'Medium',due:addDays(6),tag:'Engineering'},
  {id:'t7',title:'Accessibility audit fixes',col:'review',who:'m3',pri:'High',due:addDays(1),tag:'Design'},
  {id:'t8',title:'New logo in app header',col:'done',who:'m6',pri:'Low',due:addDays(-4),tag:'Design'},
  {id:'t9',title:'Cookie consent banner',col:'done',who:'m4',pri:'Medium',due:addDays(-6),tag:'Legal'}],
 audit:[
  {t:now-50*H,actor:'Olivia Chen',act:'plan.changed',target:'Team plan, 10 seats'},
  {t:now-48*H,actor:'Aaron Patel',act:'member.invited',target:'dev@contractor.test as Member'},
  {t:now-30*H,actor:'Emma Rossi',act:'task.moved',target:'New logo in app header → Done'},
  {t:now-26*H,actor:'Olivia Chen',act:'role.changed',target:'Emma Rossi: Member → Admin'},
  {t:now-6*H,actor:'Mia Torres',act:'task.created',target:'Onboarding email sequence'},
  {t:now-2*H,actor:'Aaron Patel',act:'flag.changed',target:'Due date reminders: on'}],
 steps:{invite:false,task:false,done:false,flag:false},
 fails:{}
}};
let D=load(KEY,seed);
let P=load(PKEY,()=>({bug:false,scen:{},found:{},guide:true,tab:'screen',net:'normal'}));
const B=()=>P.bug;

/* ---------- permissions (one table, so tests can be data-driven) ---------- */
const me=()=>D.members.find(m=>m.id===D.user);
const role=()=>me()?me().role:null;
const CAN={
 billing:r=>r==='Owner'||r==='Admin', billingEdit:r=>r==='Owner',
 audit:r=>r==='Owner'||r==='Admin', settingsEdit:r=>r==='Owner'||r==='Admin', deleteWs:r=>r==='Owner',
 invite:r=>r==='Owner'||r==='Admin', editTasks:r=>r!=='Viewer',
 inviteRoles:r=>r==='Owner'?['Admin','Member','Viewer']:r==='Admin'?['Member','Viewer']:[]
};
// Can the signed-in user change or remove this member?
const canManage=m=>{const r=role();if(m.id===D.user)return false;if(r==='Owner')return true;if(r==='Admin'){if(B()&&m.role==='Owner')return true; /* BUG 1 */ return m.role==='Member'||m.role==='Viewer'}return false};
const seatsUsed=()=>D.members.length+(B()?0:D.invites.length); // BUG 2: pending invites not counted
const log=(act,target)=>{D.audit.push({t:Date.now(),actor:me().name,act,target})};

/* ---------- fake network ---------- */
const NET={normal:300,slow:2500,fail:600};
function call(btn,errEl,fn,onFail){
 const b=typeof btn==='string'?$(btn):btn;if(b){b.disabled=true;b.setAttribute('aria-busy','true');b.dataset.label=b.textContent;b.textContent='Saving…'}
 if(errEl)show(errEl,'');
 setTimeout(()=>{
  if(b&&document.body.contains(b)){b.disabled=false;b.removeAttribute('aria-busy');b.textContent=b.dataset.label}
  if(P.net==='fail'){if(errEl)show(errEl,'Something went wrong (500). Please try again.');else toast('Something went wrong (500). Please try again.');if(onFail)onFail();return}
  fn();save();
 },NET[P.net]);
}

/* ---------- routing ---------- */
const NAV=[['home','Home'],['projects','Projects'],['members','Members'],['billing','Billing'],['settings','Settings'],['audit','Audit log']];
let route='login';
const go=r=>{location.hash=r};
function resolve(){
 let r=(location.hash||'#login').slice(1);
 if(![...NAV.map(n=>n[0]),'login'].includes(r))r='login';
 if(!D.user)r='login';else if(r==='login')r='home';
 route=r;render();
}

/* ---------- views ---------- */
const V={};
V.login=()=>`<div class="auth gut"><div class="logo"><i></i>LabCloud</div>
 <div class="card"><h1 class="h1">Sign in to your workspace</h1><p class="sub">Plan projects and run your team in one place.</p>
 <form id="loginForm" class="stack" novalidate data-testid="login-form">
  <div><label class="l" for="email">Work email</label><input class="inp" id="email" type="email" data-testid="login-email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></div>
  <div><label class="l" for="password">Password</label><input class="inp" id="password" type="password" data-testid="login-password" autocomplete="current-password"></div>
  <div id="loginError" class="alert e" role="alert" data-testid="login-error" hidden></div>
  <button class="btn pri" data-testid="login-submit">Sign in</button>
 </form></div>
 <div class="labfill" data-testid="lab-fill"><span>Lab: sign in as</span>${['Owner','Admin','Member','Viewer'].map(r=>`<button type="button" data-fill="${r}" data-testid="lab-fill-${r.toLowerCase()}">${r}</button>`).join('')}</div>
 <p class="demo">Demo app. Password for every test account: <code>${PW}</code></p></div>`;

V.home=()=>{const open=D.tasks.filter(t=>t.col!=='done').length,used=seatsUsed(),st=D.steps,n=Object.values(st).filter(Boolean).length;
 return `<div class="top"><div><h1 class="h1">Welcome back, ${esc(me().name.split(' ')[0])}</h1><p class="sub">${esc(D.ws.name)} workspace · you are ${/^[AEIOU]/.test(role())?'an':'a'} <b data-testid="home-role">${role()}</b></p></div></div>
 <div class="g3 stats" style="margin-bottom:16px">
  <section class="card stat" data-testid="stat-seats"><span>Seats used</span><b data-testid="seats-used">${used} / ${D.plan.seats}</b><div class="meter ${used>=D.plan.seats?'full':''}"><i style="width:${Math.min(100,used/D.plan.seats*100)}%"></i></div><span>${D.invites.length} pending invite${D.invites.length===1?'':'s'}</span></section>
  <section class="card stat"><span>Open tasks</span><b data-testid="open-tasks">${open}</b><span>${D.tasks.filter(t=>t.col!=='done'&&t.due<today()).length} overdue</span></section>
  <section class="card stat"><span>Plan</span><b data-testid="plan-name">${D.plan.name}</b><span>Billed ${D.plan.period.toLowerCase()} · renews ${renewDate()}</span></section></div>
 <div class="g21"><section class="card"><h2>Recent activity</h2>${[...D.audit].reverse().slice(0,6).map(a=>`<div class="feed" data-testid="feed-row">${avatar(a.actor,a.actor.length)}<div><b>${esc(a.actor)}</b> ${esc(ACT[a.act]||a.act)} <span>${esc(a.target)}</span><small>${ago(a.t)}</small></div></div>`).join('')}</section>
 <section class="card"><h2>Getting started <span class="tag b" data-testid="onboarding-progress">${n}/4</span></h2><div class="meter"><i style="width:${n*25}%"></i></div>
  ${[['invite','Invite a teammate'],['task','Create a task'],['done','Move a task to Done'],['flag','Turn on a feature flag']].map(([k,l])=>`<div class="check ${st[k]?'done':''}" data-testid="onboarding-${k}"><i></i><span>${l}</span></div>`).join('')}</section></div>`};
const ACT={'plan.changed':'changed the plan to','member.invited':'invited','task.moved':'moved','role.changed':'changed a role:','task.created':'created','flag.changed':'switched','member.removed':'removed','invite.revoked':'revoked the invite for','settings.saved':'renamed the workspace to'};

const COLS=[['todo','To do'],['doing','In progress'],['review','In review'],['done','Done']];
let boardFilter='all';
V.projects=()=>{const edit=CAN.editTasks(role())||(B()&&role()==='Viewer'),list=D.tasks.filter(t=>boardFilter==='all'||t.who===D.user);
 return `<div class="top"><div><h1 class="h1">Website relaunch</h1><p class="sub">Drag tasks between columns${CAN.editTasks(role())?'':' · <span class="tag" data-testid="viewer-note">View only</span>'}</p></div>
 <div class="row"><div class="seg" role="group" aria-label="Filter tasks"><button aria-pressed="${boardFilter==='all'}" data-filter="all" data-testid="filter-all">Everyone</button><button aria-pressed="${boardFilter==='mine'}" data-filter="mine" data-testid="filter-mine">My tasks</button></div>
 ${CAN.editTasks(role())?'<button class="btn pri" id="addTask" data-testid="add-task">Add task</button>':''}</div></div>
 <div class="board" data-testid="board">${COLS.map(([k,l])=>{const ts=list.filter(t=>t.col===k),wip=k==='doing'&&D.tasks.filter(t=>t.col==='doing').length>3;
  return `<section class="col ${wip?'wip':''}" data-col="${k}" data-testid="col-${k}" aria-label="${l}"><div class="colh"><span>${l}</span><span class="cnt" data-testid="count-${k}">${ts.length}${k==='doing'?' / 3':''}</span></div>
  ${ts.map(t=>{const m=D.members.find(x=>x.id===t.who),over=D.flags.reminders&&t.col!=='done'&&t.due<today();
   return `<button class="task ${D.flags.compact?'compact':''}" draggable="${edit}" data-task="${t.id}" data-testid="task-${t.id}"><b>${esc(t.title)}</b><span class="tags"><span class="tag">${esc(t.tag)}</span></span><span class="meta"><span class="prio ${t.pri}">${t.pri}</span><span class="due ${over?'over':''}" data-testid="due-${t.id}">${over?'Overdue · ':''}${t.due.slice(5)}</span>${m?avatar(m.name,D.members.indexOf(m)):''}</span></button>`}).join('')||'<p class="hint" style="padding:8px">No tasks</p>'}</section>`}).join('')}</div>
 <p class="hint">Keyboard: open a task and change its Status. In progress has a work-in-progress limit of 3.</p>`};

let mq='',mrole='all';
V.members=()=>{const r=role(),q=mq,used=seatsUsed();
 const list=D.members.filter(m=>(mrole==='all'||m.role===mrole)&&(m.name+m.email).toLowerCase().includes(q.toLowerCase()));
 return `<div class="top"><div><h1 class="h1">Members</h1><p class="sub" data-testid="seat-summary">${used} of ${D.plan.seats} seats used · ${D.invites.length} pending</p></div>${CAN.invite(r)?'<button class="btn pri" id="inviteBtn" data-testid="invite-open">Invite member</button>':''}</div>
 <section class="card" style="margin-bottom:16px"><div class="filters"><input class="inp q" id="mq" data-testid="member-search" placeholder="Search name or email" value="${esc(mq)}"><select class="inp" id="mrole" data-testid="member-role-filter"><option value="all">All roles</option>${ROLES.map(x=>`<option ${mrole===x?'selected':''}>${x}</option>`).join('')}</select></div>
 <div class="scroll"><table class="stackt" data-testid="member-table"><thead><tr><th>Name</th><th>Role</th><th class="hm">Last active</th><th></th></tr></thead><tbody>
 ${list.map(m=>`<tr data-testid="member-row" data-email="${esc(m.email)}"><td class="full"><div class="who">${avatar(m.name,D.members.indexOf(m))}<div><b>${esc(m.name)}${m.id===D.user?' <span class="tag">You</span>':''}</b><small>${esc(m.email)}</small></div></div></td>
  <td>${canManage(m)?`<select class="inp sm" data-role-of="${m.id}" data-testid="role-select" aria-label="Role for ${esc(m.name)}">${ROLES.filter(x=>x!=='Owner'||m.role==='Owner').map(x=>`<option ${m.role===x?'selected':''}>${x}</option>`).join('')}</select>`:`<span class="tag ${m.role==='Owner'?'b':''}" data-testid="role-badge">${m.role}</span>`}</td>
  <td class="hm" style="white-space:nowrap">${ago(m.seen)}</td><td style="text-align:right">${canManage(m)?`<button class="btn link" data-remove="${m.id}" data-testid="remove-member">Remove</button>`:''}</td></tr>`).join('')||'<tr><td colspan="4" data-testid="member-empty">No members match.</td></tr>'}
 </tbody></table></div></section>
 <section class="card"><h2>Pending invites</h2>${D.invites.length?`<div class="scroll"><table class="stackt" data-testid="invite-table"><tbody>${D.invites.map(i=>`<tr data-testid="invite-row"><td class="full"><b>${esc(i.email)}</b><small style="display:block;color:var(--muted);font-size:12px">${i.role} · sent ${ago(i.sent)} · expires in ${Math.max(0,7-Math.floor((Date.now()-i.sent)/86400000))} days</small></td><td><span class="tag w">Pending</span></td><td style="text-align:right">${CAN.invite(role())?`<button class="btn link" data-revoke="${i.id}" data-testid="revoke-invite">Revoke</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="hint" data-testid="invite-empty">No pending invites.</p>'}</section>`};

let bill=null;
const renewDate=()=>{const d=new Date();return ymd(new Date(d.getFullYear(),d.getMonth()+1,1))};
const daysLeft=()=>{const d=new Date(),end=new Date(d.getFullYear(),d.getMonth()+1,1),start=new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.round((end-start)/86400000)};
const daysInMonth=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth()+1,0).getDate()};
function quote(b){const per=PLANS[b.name].seat*b.seats,annual=b.period==='Annual',sub=annual?per*12:per,disc=annual?Math.round(sub*0.2):0,total=B()&&annual?sub:sub-disc; // BUG 4
 const curMonthly=PLANS[D.plan.name].seat*D.plan.seats,newMonthly=PLANS[b.name].seat*b.seats,pr=Math.max(0,Math.round((newMonthly-curMonthly)*daysLeft()/daysInMonth()));
 return {per,sub,disc,total,pr}}
V.billing=()=>{const r=role();if(!CAN.billing(r))return denied('Billing','Only the workspace Owner and Admins can see billing.');
 const ed=CAN.billingEdit(r);bill=bill||{...D.plan};const q=quote(bill),used=seatsUsed(),changed=bill.name!==D.plan.name||bill.seats!==D.plan.seats||bill.period!==D.plan.period;
 return `<div class="top"><div><h1 class="h1">Billing</h1><p class="sub">Current plan: <b data-testid="current-plan">${D.plan.name} · ${D.plan.seats} seats · ${D.plan.period}</b></p></div></div>
 ${ed?'':'<div class="alert i" style="margin-bottom:16px" data-testid="billing-readonly">Admins can view billing. Only the Owner can change the plan.</div>'}
 <div class="g21"><section class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Change plan</h2><div class="seg" role="group" aria-label="Billing period"><button data-period="Monthly" aria-pressed="${bill.period==='Monthly'}" data-testid="period-monthly" ${ed?'':'disabled'}>Monthly</button><button data-period="Annual" aria-pressed="${bill.period==='Annual'}" data-testid="period-annual" ${ed?'':'disabled'}>Annual · save 20%</button></div></div>
  <div class="plans">${Object.entries(PLANS).map(([k,v])=>`<button class="plan" data-plan="${k}" aria-pressed="${bill.name===k}" data-testid="plan-${k.toLowerCase()}" ${ed?'':'disabled'}><b>${k}</b><div class="price">${v.seat?usd(v.seat):'$0'}</div><small>per seat / month</small><small>${k==='Free'?'Up to 3 seats':k==='Team'?'Roles, audit log':'SSO, priority support'}</small></button>`).join('')}</div>
  <label class="l" for="seats">Seats</label><div class="row"><div class="stepper"><button type="button" data-step="-1" aria-label="Fewer seats" data-testid="seats-minus" ${ed?'':'disabled'}>−</button><input id="seats" inputmode="numeric" value="${bill.seats}" data-testid="seats-input" aria-label="Seats" ${ed?'':'disabled'}><button type="button" data-step="1" aria-label="More seats" data-testid="seats-plus" ${ed?'':'disabled'}>+</button></div><span class="hint" style="margin:0">${used} in use (members + pending invites)</span></div>
  <div id="billError" class="alert e" role="alert" data-testid="billing-error" hidden style="margin-top:12px"></div></section>
 <section class="card"><h2>Summary</h2><dl class="rv" data-testid="billing-summary"><dt>${bill.name} × ${bill.seats} seats</dt><dd data-testid="sum-per-month">${usd(q.per)}/mo</dd>
  ${bill.period==='Annual'?`<dt>12 months</dt><dd data-testid="sum-subtotal">${usd(q.sub)}</dd><dt>Annual discount (20%)</dt><dd data-testid="sum-discount">−${usd(q.disc)}</dd>`:''}
  <dt class="tot">Total per ${bill.period==='Annual'?'year':'month'}</dt><dd class="tot" data-testid="sum-total">${usd(q.total)}</dd>
  ${changed&&q.pr?`<dt>Due today (prorated, ${daysLeft()} of ${daysInMonth()} days)</dt><dd data-testid="sum-prorated">${usd(q.pr)}</dd>`:''}</dl>
  ${ed?`<button class="btn pri" id="planSave" data-testid="plan-save" style="width:100%;margin-top:16px" ${changed?'':'disabled'}>Update plan</button>`:''}</section></div>
 <section class="card" style="margin-top:16px"><h2>Invoices</h2><div class="scroll"><table class="stackt" data-testid="invoice-table"><thead><tr><th>Invoice</th><th>Date</th><th class="hm">Plan</th><th style="text-align:right">Amount</th></tr></thead><tbody>
 ${[1,2,3].map(i=>{const d=new Date();d.setMonth(d.getMonth()-i+1,1);return `<tr data-testid="invoice-row"><td class="mono">INV-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}-0${4-i}</td><td>${ymd(d)}</td><td class="hm">Team · 10 seats</td><td class="n inv">${usd(12000)} <span class="tag g">Paid</span></td></tr>`}).join('')}</tbody></table></div></section>`};

V.settings=()=>{const r=role(),ed=CAN.settingsEdit(r);
 return `<h1 class="h1">Settings</h1><p class="sub">Workspace details and features.</p>
 <div class="g2"><section class="card"><h2>Workspace</h2><form id="wsForm" class="stack" novalidate><div><label class="l" for="wsName">Workspace name</label><input class="inp" id="wsName" data-testid="ws-name" value="${esc(D.ws.name)}" maxlength="40" ${ed?'':'disabled'}><p class="hint">Your URL: <span class="mono" id="wsUrl" data-testid="ws-url">labcloud.app/${esc(D.ws.slug)}</span></p></div>
  <div id="wsError" class="alert e" role="alert" data-testid="ws-error" hidden></div>${ed?'<button class="btn pri" id="wsSave" data-testid="ws-save">Save changes</button>':'<p class="hint" data-testid="settings-readonly">Only Owners and Admins can change settings.</p>'}</form></section>
 <section class="card"><h2>Feature flags</h2>
  <div class="tg"><div><b>Compact board <span class="tag b">Beta</span></b><small>Smaller task cards on the board.</small></div><input type="checkbox" class="toggle" role="switch" data-flag="compact" data-testid="flag-compact" aria-label="Compact board" ${D.flags.compact?'checked':''} ${ed?'':'disabled'}></div>
  <div class="tg"><div><b>Due date reminders</b><small>Mark overdue tasks in red on the board.</small></div><input type="checkbox" class="toggle" role="switch" data-flag="reminders" data-testid="flag-reminders" aria-label="Due date reminders" ${D.flags.reminders?'checked':''} ${ed?'':'disabled'}></div></section></div>
 ${CAN.deleteWs(r)?`<section class="card danger" style="margin-top:16px"><h2 style="color:var(--danger)">Delete workspace</h2><p class="hint" style="margin:0 0 12px">This removes all projects, members and invoices. It cannot be undone.</p><button class="btn dan" id="delWs" data-testid="delete-workspace">Delete workspace</button></section>`:''}`};

let aq='',aact='all';
V.audit=()=>{if(!CAN.audit(role()))return denied('Audit log','Only Owners and Admins can see the audit log.');
 const rows=[...D.audit].reverse().filter(a=>(aact==='all'||a.act===aact)&&a.actor.toLowerCase().includes(aq.toLowerCase()));
 return `<h1 class="h1">Audit log</h1><p class="sub">Who did what in this workspace. Entries can't be edited or deleted.</p>
 <section class="card"><div class="filters"><input class="inp q" id="aq" data-testid="audit-search" placeholder="Filter by person" value="${esc(aq)}"><select class="inp" id="aact" data-testid="audit-action-filter"><option value="all">All actions</option>${Object.keys(ACT).map(k=>`<option value="${k}" ${aact===k?'selected':''}>${k}</option>`).join('')}</select></div>
 <div class="scroll"><table class="stackt" data-testid="audit-table"><thead><tr><th>When</th><th>Person</th><th>Action</th><th>Details</th></tr></thead><tbody>
 ${rows.map(a=>`<tr data-testid="audit-row"><td style="white-space:nowrap">${ago(a.t)}</td><td>${esc(a.actor)}</td><td><code data-testid="audit-action">${a.act}</code></td><td class="full">${esc(a.target)}</td></tr>`).join('')||'<tr><td colspan="4" data-testid="audit-empty">No entries match.</td></tr>'}
 </tbody></table></div><p class="hint" data-testid="audit-count">${rows.length} entr${rows.length===1?'y':'ies'}</p></section>`};
function denied(t,msg){return `<section class="card empty" data-testid="access-denied"><div class="big">403</div><h1 class="h1" style="margin-top:6px">You don't have access to ${t}</h1><p class="sub" style="margin:6px auto 16px;max-width:40ch">${msg} Ask an Owner if you need it.</p><a class="btn" href="#home">Back to Home</a></section>`}

/* ---------- guide ---------- */
const G={
 login:{t:'Sign in',terms:[['Workspace (tenant)','One company\'s private space. Data from one workspace must never show up in another. That separation is called multi-tenancy.'],['Roles','Owner, Admin, Member and Viewer. Each sees and can do different things. This is role-based access control (RBAC).']],
  tips:['Use the one-tap buttons to sign in as each role. Most SaaS bugs are permission bugs.','Put sign-in in a helper or fixture so each test can pick a role.','Save a signed-in state per role (storageState in Playwright) to skip the login screen in later tests.'],
  loc:[['login-email','Email'],['login-password','Password'],['login-submit','Sign in'],['login-error','Error message']],
  code:`async function signInAs(page, email) {
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('Cloud@123');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/#home/);
}`},
 home:{t:'Home',terms:[['Seats','A plan pays for a number of seats. Members and pending invites both use one.'],['Onboarding checklist','Steps that guide a new workspace to its first value. Product teams track how many people finish it (activation).']],
  tips:['Check the role shown on Home matches the account you signed in with.','The checklist ticks itself as you do things in other screens. Test that each action ticks the right step.','Read numbers like "9 / 10" with a regular expression, not by position.'],
  loc:[['home-role','Your role'],['seats-used','Seats used'],['open-tasks','Open tasks'],['onboarding-progress','Checklist progress'],['feed-row','Activity row']],
  code:`const text = await page.getByTestId('seats-used').innerText();
const [used, total] = text.match(/\\d+/g).map(Number);
expect(used).toBeLessThanOrEqual(total);`},
 projects:{t:'Projects',terms:[['Kanban board','Columns show the stage of each task. Moving a card changes its status.'],['WIP limit','A cap on work in progress (3 here). Teams use it to finish work before starting more.'],['Viewer','A read-only role. Viewers can open tasks but not move or edit them.']],
  tips:['Playwright: await task.dragTo(column). The card and the column must both be on screen. If the board scrolls sideways, close this guide or use a wider window.','Always test the keyboard path too: open the task and change Status.','Assert the column counts, not just that the card moved.'],
  loc:[['task-t1','A task card (id in the name)'],['col-done','Done column'],['count-doing','In progress count'],['add-task','Add task'],['task-status','Status in task dialog']],
  code:`const task = page.getByTestId('task-t1');
await task.dragTo(page.getByTestId('col-done'));
await expect(page.getByTestId('col-done')).toContainText('Write launch announcement');
await expect(page.getByTestId('count-done')).toHaveText('3');`},
 members:{t:'Members',terms:[['Invitation lifecycle','Pending → accepted, revoked or expired (after 7 days here).'],['Least privilege','Give people the lowest role they need. Admins can manage Members and Viewers, but only the Owner can manage Admins.'],['Seat limit','When every seat is used, new invites are blocked until you add seats.']],
  tips:['Run the same test for each role with a loop or test.describe per role. Assert what is visible and what is not.','Check the seat count after invite, revoke and remove.','Use the Network switch in Test data to make saving slow, then wait for the result, not a fixed time.'],
  loc:[['invite-open','Invite member'],['invite-email','Invite email'],['invite-role','Invite role'],['invite-send','Send invite'],['member-row','Member row (has data-email)'],['role-select','Role dropdown'],['remove-member','Remove']],
  code:`for (const [role, canInvite] of [['Owner',true],['Admin',true],['Member',false],['Viewer',false]]) {
  await signInAs(page, accounts[role]);
  await page.goto('#members');
  await expect(page.getByTestId('invite-open')).toHaveCount(canInvite ? 1 : 0);
}`},
 billing:{t:'Billing',terms:[['Per-seat pricing','Price = seats × price per seat.'],['Proration','When you upgrade mid-month you pay only for the days left: (new − old monthly price) × days left ÷ days in month.'],['Annual discount','Paying for a year up front costs 20% less here.']],
  tips:['Work out the expected price in the test from the inputs, then compare it to the screen.','Members and Viewers should get a 403 page; Admins see billing read-only.','You can\'t drop below the seats in use. Test that boundary.'],
  loc:[['plan-team','Team plan'],['period-annual','Annual'],['seats-input','Seats'],['sum-total','Total'],['sum-prorated','Due today'],['plan-save','Update plan'],['access-denied','403 page']],
  code:`await page.getByTestId('period-annual').click();
await page.getByTestId('seats-input').fill('12');
// 12 seats × $12 × 12 months − 20%
await expect(page.getByTestId('sum-total')).toHaveText('$1,382.40');`},
 settings:{t:'Settings',terms:[['Feature flag','A switch that turns a feature on or off without a new release. Used for betas and gradual rollouts.'],['Slug','The short name in the workspace URL, made from the workspace name.'],['Danger zone','Actions that can\'t be undone ask you to type the name to confirm.']],
  tips:['Test the feature with the flag on and off. Here, Compact board changes the cards on Projects.','Check the URL preview updates as you type the name.','The Delete button stays disabled until the typed name matches exactly, including capitals.'],
  loc:[['ws-name','Workspace name'],['ws-url','URL preview'],['ws-save','Save'],['flag-compact','Compact board flag'],['flag-reminders','Reminders flag'],['delete-workspace','Delete workspace']],
  code:`await page.getByTestId('flag-compact').check();
await page.goto('#projects');
await expect(page.getByTestId('task-t1')).toHaveClass(/compact/);`},
 audit:{t:'Audit log',terms:[['Audit trail','A permanent record of who did what and when. Companies need it for security reviews and compliance (like SOC 2).'],['Event names','Actions are logged with stable names like member.invited, which is what you should assert on.']],
  tips:['After any change in the app, check a new row appears with the right action and person.','Assert on the action code, not the sentence shown on Home.','Filter by action and check every row shown matches.'],
  loc:[['audit-row','Row'],['audit-action','Action code'],['audit-search','Filter by person'],['audit-action-filter','Filter by action']],
  code:`await page.goto('#audit');
const first = page.getByTestId('audit-row').first();
await expect(first.getByTestId('audit-action')).toHaveText('member.invited');`}
};
const SCEN=[
 ['e','Sign in as each of the 4 roles; Home shows the right role.'],['e','Viewer sees no Add task button and the board says View only.'],['e','Inviting an invalid email shows an error and sends nothing.'],
 ['m','Invite a member: pending invites and seats used both go up by 1.'],['m','When all seats are used, Invite is blocked with a message to add seats.'],['m','Drag a task to Done: column counts change and the audit log records task.moved.'],['m','A Member opening Billing sees the 403 page.'],['m','Annual billing shows 20% off and the right yearly total.'],
 ['h','One data-driven test checks what each role can see on every screen.'],['h','With Network set to Slow, Save shows Saving… and the test waits without fixed sleeps.'],['h','With Network set to Errors, saving shows an error; switching back and retrying works.'],['h','Delete workspace stays disabled until the exact name is typed.']
];
const BUGS=[
 ['Members','An Admin can change the Owner\'s role.','Sign in as Admin: the Owner row has a role dropdown. Test: as Admin, the Owner row shows a badge, not a select.'],
 ['Members','Pending invites don\'t use a seat.','Seats show 8 / 10 with one invite pending, so you can invite past the limit. Test: seats used = members + pending invites.'],
 ['Projects','A Viewer can drag tasks.','Sign in as Viewer and drag a card. Test: as Viewer, cards are not draggable and nothing moves.'],
 ['Billing','The annual total ignores the 20% discount.','Annual shows the discount line but the total is the full price. Test: total = subtotal − discount.'],
 ['Audit log','Removing a member is not logged.','Remove Liam Brooks, then open the audit log. Test: a member.removed row appears.']
];
const ACCTS=[['olivia@acme.test','Owner','Everything'],['aaron@acme.test','Admin','No plan changes, can\'t manage Owner or Admins'],['mia@acme.test','Member','Board only, no billing or audit'],['victor@acme.test','Viewer','Read only']];
const EMAIL={Owner:'olivia@acme.test',Admin:'aaron@acme.test',Member:'mia@acme.test',Viewer:'victor@acme.test'};

function renderGuide(){
 const g=$('#guide');g.hidden=!P.guide;document.body.classList.toggle('gopen',P.guide);$('#guideBtn').classList.toggle('on',P.guide);$('#guideBtn').setAttribute('aria-expanded',P.guide);
 const tabs=[['screen','This screen'],['scen','Scenarios'],['accts','Test data'],['bugs','Bug hunt']];
 $('#gtabs').innerHTML=tabs.map(([k,l])=>`<button role="tab" data-tab="${k}" data-testid="guide-tab-${k}" aria-selected="${P.tab===k}">${l}</button>`).join('');
 const s=G[route];let h='';
 if(P.tab==='screen'){$('#gTitle').textContent='Guide · '+s.t;
  h=`<h3>SaaS basics</h3>${s.terms.map(([a,b])=>`<div class="term"><b>${a}</b>${esc(b)}</div>`).join('')}<h3>Testing tips</h3><ul>${s.tips.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h3>Locators (data-testid)</h3>${s.loc.map(([a,b])=>`<div class="loc"><code>${a}</code><span>${b}</span></div>`).join('')}<h3>Playwright example</h3><pre>${esc(s.code)}</pre>`}
 if(P.tab==='scen'){$('#gTitle').textContent='Guide · Scenarios';const n=SCEN.filter((x,i)=>P.scen[i]).length;
  h=`<p class="prog" data-testid="scen-progress">${n} of ${SCEN.length} automated. Tick one when your test passes.</p>${SCEN.map(([l,t],i)=>`<label class="sc"><input type="checkbox" data-scen="${i}" ${P.scen[i]?'checked':''}><span>${t}<span class="lv ${l}">${{e:'Easy',m:'Medium',h:'Hard'}[l]}</span></span></label>`).join('')}`}
 if(P.tab==='accts'){$('#gTitle').textContent='Guide · Test data';
  h=`<h3>Accounts (password ${PW})</h3><div class="scroll"><table><thead><tr><th>Email</th><th>Role</th><th>Can</th></tr></thead><tbody>${ACCTS.map(r=>`<tr><td><code>${r[0]}</code></td><td>${r[1]}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>
  <h3>Network</h3><div class="netsel" role="radiogroup" aria-label="Network">${[['normal','Normal','Saves take 0.3 s.'],['slow','Slow','Saves take 2.5 s. Practise waiting for results.'],['fail','Errors','Every save fails with a 500 error.']].map(([k,l,d])=>`<label><input type="radio" name="net" value="${k}" data-testid="lab-net-${k}" ${P.net===k?'checked':''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
  <h3>Rules in this lab</h3><ul><li>Team plan: 10 seats, $12 per seat per month.</li><li>Seats used = members + pending invites.</li><li>In progress WIP limit: 3 (a warning, not a block).</li><li>Invites expire after 7 days.</li><li>Reset data puts everything back. Ticked scenarios are kept.</li></ul>`}
 if(P.tab==='bugs'){$('#gTitle').textContent='Guide · Bug hunt';const n=BUGS.filter((x,i)=>P.found[i]).length;
  h=`<p class="prog">${P.bug?'<b style="color:var(--danger)">Bug hunt is on.</b> 5 bugs are planted.':'Bug hunt is off, so the app works correctly. Turn it on in the toolbar to plant 5 bugs.'} Found ${n} of 5.</p>${BUGS.map(([w,t,x],i)=>`<div class="bug"><div class="where">Bug ${i+1} · ${w}</div><label class="sc" style="border:0;padding:4px 0"><input type="checkbox" data-found="${i}" ${P.found[i]?'checked':''}><span>I found it</span></label><details><summary>Reveal</summary><p style="margin-top:6px"><b>${esc(t)}</b></p><p class="hint">${esc(x)}</p></details></div>`).join('')}`}
 $('#gbody').innerHTML=h;
 const np=$('#netPill');np.hidden=P.net==='normal';np.textContent=P.net==='slow'?'Slow network':'Errors on';np.className='netpill'+(P.net==='slow'?' slow':'');
}

/* ---------- render ---------- */
function render(){
 const root=$('#root');
 if(route==='login'){root.innerHTML=V.login()}
 else{const r=role();
  root.innerHTML=`<div class="shell"><aside class="side"><div class="logo"><i></i>LabCloud<span class="rolechip tag b" data-testid="header-role" style="margin-left:auto">${r}</span></div>
   <div class="ws"><span class="av sq">${esc(initials(D.ws.name))}</span><div><b data-testid="ws-label">${esc(D.ws.name)}</b><span>${D.plan.name} plan</span></div></div>
   <nav aria-label="Workspace">${NAV.map(([k,l])=>{const locked=(k==='billing'&&!CAN.billing(r))||(k==='audit'&&!CAN.audit(r));return `<a href="#${k}" data-testid="nav-${k}" ${route===k?'aria-current="page"':''}>${l}${locked?'<span class="lock">No access</span>':''}</a>`}).join('')}</nav>
   <div class="me">${avatar(me().name,D.members.indexOf(me()))}<div style="flex:1"><b data-testid="header-user">${esc(me().name)}</b><span style="color:var(--muted)">${r}</span></div><button class="btn link" id="logout" data-testid="logout">Sign out</button></div></aside>
   <main class="gut" id="view">${V[route]()}</main></div>`;
  if(matchMedia('(max-width:860px)').matches){const nav=root.querySelector('.side nav'),so=document.createElement('button');so.className='btn link';so.textContent='Sign out';so.dataset.testid='logout-mobile';so.onclick=signOut;nav.appendChild(so)}}
 bind();renderGuide();save();
}
const show=(sel,msg)=>{const e=typeof sel==='string'?$(sel):sel;if(!e)return;e.textContent=msg;e.hidden=!msg};
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600)};
function modal(html,onBind){const v=$('#veil');v.innerHTML=`<div class="modal" role="dialog" aria-modal="true">${html}</div>`;v.hidden=false;onBind(v);const f=v.querySelector('input,select,button');if(f)f.focus()}
function closeModal(){const v=$('#veil');v.hidden=true;v.innerHTML=''}
function signOut(){D.user=null;closeModal();bill=null;save();go('login')}
const slugify=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'workspace';

function bind(){
 const f=id=>document.getElementById(id);
 if(route==='login'){
  document.querySelectorAll('[data-fill]').forEach(b=>b.onclick=()=>{f('email').value=EMAIL[b.dataset.fill];f('password').value=PW});
  f('loginForm').onsubmit=e=>{e.preventDefault();const em=f('email').value.trim().toLowerCase(),pw=f('password').value.trim();
   if(!em||!pw)return show('#loginError','Enter your email and password.');
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return show('#loginError','Enter a valid email address.');
   const m=D.members.find(x=>x.email===em);if(!m||pw!==PW)return show('#loginError','Email or password is wrong.');
   D.user=m.id;m.seen=Date.now();go('home')};return}
 f('logout').onclick=signOut;
 if(route==='projects'){
  document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{boardFilter=b.dataset.filter;render()});
  if(f('addTask'))f('addTask').onclick=()=>taskModal();
  let dragId=null;
  document.querySelectorAll('.task').forEach(el=>{el.onclick=()=>taskModal(D.tasks.find(t=>t.id===el.dataset.task));
   el.ondragstart=e=>{if(el.getAttribute('draggable')!=='true'){e.preventDefault();return}dragId=el.dataset.task;el.classList.add('dragging');e.dataTransfer.setData('text/plain',dragId);e.dataTransfer.effectAllowed='move'};
   el.ondragend=()=>el.classList.remove('dragging')});
  document.querySelectorAll('.col').forEach(c=>{c.ondragover=e=>{e.preventDefault();c.classList.add('over')};c.ondragleave=()=>c.classList.remove('over');
   c.ondrop=e=>{e.preventDefault();c.classList.remove('over');const id=dragId||e.dataTransfer.getData('text/plain');moveTask(id,c.dataset.col)}})}
 if(route==='members'){
  const upd=()=>{mq=f('mq').value;mrole=f('mrole').value;const pos=f('mq').selectionStart,foc=document.activeElement.id;render();if(foc==='mq'){f('mq').focus();f('mq').setSelectionRange(pos,pos)}};
  f('mq').oninput=upd;f('mrole').onchange=upd;
  if(f('inviteBtn'))f('inviteBtn').onclick=inviteModal;
  document.querySelectorAll('[data-role-of]').forEach(s=>s.onchange=()=>{const m=D.members.find(x=>x.id===s.dataset.roleOf),old=m.role,nr=s.value;s.disabled=true;
   call(null,null,()=>{m.role=nr;log('role.changed',`${m.name}: ${old} → ${nr}`);toast(`${m.name} is now ${nr}`);render()},render)});
  document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const m=D.members.find(x=>x.id===b.dataset.remove);
   modal(`<h2>Remove ${esc(m.name)}?</h2><p class="hint" style="margin-bottom:16px">They lose access straight away. Their tasks stay on the board.</p><div id="rmErr" class="alert e" role="alert" hidden data-testid="remove-error"></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" id="rmNo" data-testid="remove-cancel">Cancel</button><button class="btn dan" id="rmYes" data-testid="remove-confirm">Remove</button></div>`,
   v=>{v.querySelector('#rmNo').onclick=closeModal;v.querySelector('#rmYes').onclick=e=>call(e.target,v.querySelector('#rmErr'),()=>{D.members=D.members.filter(x=>x.id!==m.id);D.tasks.forEach(t=>{if(t.who===m.id)t.who=null});if(!B())log('member.removed',m.name); /* BUG 5 */ closeModal();toast(m.name+' removed');render()})})});
  document.querySelectorAll('[data-revoke]').forEach(b=>b.onclick=()=>{const i=D.invites.find(x=>x.id===b.dataset.revoke);call(b,null,()=>{D.invites=D.invites.filter(x=>x!==i);log('invite.revoked',i.email);toast('Invite revoked');render()})})}
 if(route==='billing'&&CAN.billing(role())&&CAN.billingEdit(role())){
  document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{bill.period=b.dataset.period;render()});
  document.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>{bill.name=b.dataset.plan;if(bill.name==='Free')bill.seats=Math.min(bill.seats,3);render()});
  document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{bill.seats=Math.max(1,bill.seats+ +b.dataset.step);render()});
  f('seats').onchange=()=>{const n=parseInt(f('seats').value,10);bill.seats=Number.isFinite(n)&&n>0?n:bill.seats;render()};
  if(f('planSave'))f('planSave').onclick=e=>{const used=seatsUsed(),max=PLANS[bill.name].max;
   if(bill.seats<used)return show('#billError',`You have ${used} seats in use. Remove members or invites before going below ${used}.`);
   if(bill.seats>max)return show('#billError',`The ${bill.name} plan allows up to ${max} seats.`);
   call(e.target,'#billError',()=>{D.plan={...bill};log('plan.changed',`${bill.name} plan, ${bill.seats} seats, ${bill.period.toLowerCase()}`);toast('Plan updated');bill=null;render()})}}
 if(route==='settings'){
  if(f('wsName'))f('wsName').oninput=()=>{f('wsUrl').textContent='labcloud.app/'+slugify(f('wsName').value)};
  if(f('wsForm'))f('wsForm').onsubmit=e=>{e.preventDefault();const n=f('wsName').value.trim();if(n.length<2)return show('#wsError','Workspace name needs at least 2 characters.');
   call('#wsSave','#wsError',()=>{D.ws={name:n,slug:slugify(n)};log('settings.saved',n);toast('Settings saved');render()})};
  document.querySelectorAll('[data-flag]').forEach(t=>t.onchange=()=>{const k=t.dataset.flag;t.disabled=true;call(null,null,()=>{D.flags[k]=t.checked;if(t.checked)D.steps.flag=true;log('flag.changed',`${k==='compact'?'Compact board':'Due date reminders'}: ${t.checked?'on':'off'}`);toast('Feature flag updated');render()},render)});
  if(f('delWs'))f('delWs').onclick=()=>modal(`<h2>Delete ${esc(D.ws.name)}?</h2><p class="hint" style="margin-bottom:14px">Type <b>${esc(D.ws.name)}</b> to confirm.</p><input class="inp" id="delName" data-testid="delete-confirm-name" autocomplete="off"><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" id="delNo" data-testid="delete-cancel">Cancel</button><button class="btn dan" id="delYes" data-testid="delete-confirm" disabled>Delete forever</button></div>`,
   v=>{const inp=v.querySelector('#delName'),yes=v.querySelector('#delYes');inp.oninput=()=>yes.disabled=inp.value!==D.ws.name;v.querySelector('#delNo').onclick=closeModal;
    yes.onclick=()=>{D=seed();closeModal();save();toast('Workspace deleted (lab: data reset)');go('login')}})}
 if(route==='audit'&&CAN.audit(role())){const upd=()=>{aq=f('aq').value;aact=f('aact').value;const pos=f('aq').selectionStart,foc=document.activeElement.id;render();if(foc==='aq'){f('aq').focus();f('aq').setSelectionRange(pos,pos)}};f('aq').oninput=upd;f('aact').onchange=upd}
}
function moveTask(id,col){const t=D.tasks.find(x=>x.id===id);if(!t||t.col===col)return;
 const canDrag=CAN.editTasks(role())||(B()&&role()==='Viewer'); // BUG 3
 if(!canDrag)return toast('Viewers can\'t move tasks');
 const from=COLS.find(c=>c[0]===t.col)[1],to=COLS.find(c=>c[0]===col)[1];t.col=col;if(col==='done')D.steps.done=true;
 log('task.moved',`${t.title} → ${to}`);
 if(col==='doing'&&D.tasks.filter(x=>x.col==='doing').length>3)toast('In progress is over its limit of 3');else toast(`Moved to ${to}`);render()}
function taskModal(t){const ed=CAN.editTasks(role()),isNew=!t;t=t||{title:'',col:'todo',who:D.user,pri:'Medium',due:addDays(7),tag:'General'};
 modal(`<h2>${isNew?'New task':esc(t.title)}</h2><p class="hint" style="margin-bottom:14px">${isNew?'Add a task to Website relaunch.':ed?'Change the details and save.':'View only.'}</p>
 <form id="tForm" class="stack" novalidate data-testid="task-form">
  <div><label class="l" for="tTitle">Title</label><input class="inp" id="tTitle" data-testid="task-title" maxlength="80" value="${esc(t.title)}" ${ed?'':'disabled'}></div>
  <div class="g2" style="gap:12px"><div><label class="l" for="tStatus">Status</label><select class="inp" id="tStatus" data-testid="task-status" ${ed?'':'disabled'}>${COLS.map(([k,l])=>`<option value="${k}" ${t.col===k?'selected':''}>${l}</option>`).join('')}</select></div>
  <div><label class="l" for="tPri">Priority</label><select class="inp" id="tPri" data-testid="task-priority" ${ed?'':'disabled'}>${['High','Medium','Low'].map(p=>`<option ${t.pri===p?'selected':''}>${p}</option>`).join('')}</select></div>
  <div><label class="l" for="tWho">Assignee</label><select class="inp" id="tWho" data-testid="task-assignee" ${ed?'':'disabled'}><option value="">Unassigned</option>${D.members.filter(m=>m.role!=='Viewer').map(m=>`<option value="${m.id}" ${t.who===m.id?'selected':''}>${esc(m.name)}</option>`).join('')}</select></div>
  <div><label class="l" for="tDue">Due date</label><input class="inp" type="date" id="tDue" data-testid="task-due" value="${t.due}" ${ed?'':'disabled'}></div></div>
  <div id="tErr" class="alert e" role="alert" data-testid="task-error" hidden></div>
  <div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="tClose" data-testid="task-cancel">${ed?'Cancel':'Close'}</button>${ed?`<button class="btn pri" id="tSave" data-testid="task-save">${isNew?'Add task':'Save'}</button>`:''}</div></form>`,
 v=>{v.querySelector('#tClose').onclick=closeModal;v.querySelector('#tForm').onsubmit=e=>{e.preventDefault();if(!ed)return;const title=v.querySelector('#tTitle').value.trim();
  if(title.length<3)return show(v.querySelector('#tErr'),'Give the task a title of at least 3 characters.');
  call(v.querySelector('#tSave'),v.querySelector('#tErr'),()=>{const vals={title,col:v.querySelector('#tStatus').value,pri:v.querySelector('#tPri').value,who:v.querySelector('#tWho').value||null,due:v.querySelector('#tDue').value||addDays(7)};
   if(isNew){D.tasks.push({id:'t'+Date.now(),tag:'General',...vals});D.steps.task=true;log('task.created',title)}else{const old=t.col;Object.assign(t,vals);if(old!==vals.col){log('task.moved',`${title} → ${COLS.find(c=>c[0]===vals.col)[1]}`);if(vals.col==='done')D.steps.done=true}}
   closeModal();toast(isNew?'Task added':'Task saved');render()})}})}
function inviteModal(){const roles=CAN.inviteRoles(role());
 modal(`<h2>Invite a member</h2><p class="hint" style="margin-bottom:14px">${seatsUsed()} of ${D.plan.seats} seats used. Invites expire after 7 days.</p>
 <form id="iForm" class="stack" novalidate data-testid="invite-form"><div><label class="l" for="iEmail">Email</label><input class="inp" id="iEmail" type="email" data-testid="invite-email" autocapitalize="none" spellcheck="false" placeholder="name@company.com"></div>
 <div><label class="l" for="iRole">Role</label><select class="inp" id="iRole" data-testid="invite-role">${roles.map(r=>`<option ${r==='Member'?'selected':''}>${r}</option>`).join('')}</select></div>
 <div id="iErr" class="alert e" role="alert" data-testid="invite-error" hidden></div>
 <div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="iClose" data-testid="invite-cancel">Cancel</button><button class="btn pri" id="iSend" data-testid="invite-send">Send invite</button></div></form>`,
 v=>{v.querySelector('#iClose').onclick=closeModal;v.querySelector('#iForm').onsubmit=e=>{e.preventDefault();const em=v.querySelector('#iEmail').value.trim().toLowerCase(),r=v.querySelector('#iRole').value,err=v.querySelector('#iErr');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return show(err,'Enter a valid email address.');
  if(D.members.some(m=>m.email===em))return show(err,'This person is already a member.');
  if(D.invites.some(i=>i.email===em))return show(err,'An invite is already pending for this email.');
  if(seatsUsed()>=D.plan.seats)return show(err,`All ${D.plan.seats} seats are in use. Add seats in Billing to invite more people.`);
  call(v.querySelector('#iSend'),err,()=>{D.invites.push({id:'i'+Date.now(),email:em,role:r,sent:Date.now()});D.steps.invite=true;log('member.invited',`${em} as ${r}`);closeModal();toast('Invite sent to '+em);render()})}})}

/* ---------- lab controls ---------- */
$('#guideBtn').onclick=()=>{P.guide=!P.guide;renderGuide();save()};
$('#guideClose').onclick=()=>{P.guide=false;renderGuide();save()};
$('#bugHuntBtn').onclick=()=>{P.bug=!P.bug;$('#bugHuntBtn').setAttribute('aria-checked',P.bug);toast(P.bug?'Bug hunt on: 5 bugs planted':'Bug hunt off');render()};
$('#resetBtn').onclick=()=>{D=seed();bill=null;mq='';mrole='all';aq='';aact='all';boardFilter='all';closeModal();toast('Data reset. Sign in again.');save();history.replaceState(null,'','#login');resolve()};
$('#gtabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){P.tab=b.dataset.tab;renderGuide();save()}};
$('#gbody').onchange=e=>{const t=e.target;if(t.dataset.scen!=null)P.scen[t.dataset.scen]=t.checked;if(t.dataset.found!=null)P.found[t.dataset.found]=t.checked;if(t.name==='net'){P.net=t.value;toast('Network: '+t.parentElement.querySelector('b').textContent)}renderGuide();save()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#veil').hidden)closeModal()});
$('#veil').onclick=e=>{if(e.target.id==='veil')closeModal()};

$('#bugHuntBtn').setAttribute('aria-checked',P.bug);
if(matchMedia('(max-width:1099px)').matches)P.guide=false;
addEventListener('hashchange',resolve);
resolve();
}
